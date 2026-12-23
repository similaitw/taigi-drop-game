// Turso（libSQL）資料庫：用 HTTP API 直接連，不需要額外套件
// 環境變數：TURSO_DATABASE_URL（libsql://xxx.turso.io）、TURSO_AUTH_TOKEN
let ready = false;

export function dbConfigured() {
  return !!process.env.TURSO_DATABASE_URL;
}

function endpoint() {
  const raw = String(process.env.TURSO_DATABASE_URL || '').trim();
  const base = raw.replace(/^libsql:\/\//i, 'https://').replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) throw new Error('TURSO_DATABASE_URL 格式不對（應該是 libsql://… 開頭）');
  return base + '/v2/pipeline';
}

function toArg(v) {
  if (v === null || v === undefined) return { type: 'null' };
  if (typeof v === 'number' && Number.isInteger(v)) return { type: 'integer', value: String(v) };
  if (typeof v === 'number') return { type: 'float', value: v };
  return { type: 'text', value: String(v) };
}
function fromVal(v) {
  if (!v || v.type === 'null') return null;
  if (v.type === 'integer') return Number(v.value);
  return v.value;
}

// 依序執行多個 SQL，回傳每一個的結果列（物件陣列）
export async function run(stmts) {
  const requests = stmts.map(s => ({ type: 'execute', stmt: { sql: s.sql, args: (s.args || []).map(toArg) } }));
  requests.push({ type: 'close' });
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.TURSO_AUTH_TOKEN) headers.Authorization = 'Bearer ' + process.env.TURSO_AUTH_TOKEN;
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 8000);
  let r;
  try { r = await fetch(endpoint(), { method: 'POST', headers, body: JSON.stringify({ requests }), signal: ac.signal }); }
  finally { clearTimeout(tm); }
  if (!r.ok) throw new Error(`資料庫連線失敗（HTTP ${r.status}）`);
  const j = await r.json();
  return stmts.map((_, i) => {
    const res = j.results?.[i];
    if (!res || res.type !== 'ok') throw new Error('資料庫錯誤：' + (res?.error?.message || '沒有回應'));
    const { cols = [], rows = [] } = res.response?.result || {};
    return rows.map(row => Object.fromEntries(cols.map((c, k) => [c.name, fromVal(row[k])])));
  });
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS word_versions (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  count INTEGER NOT NULL,
  data TEXT NOT NULL
)`;

// 第一次使用時自動建表（之後同一個執行環境不再重做）
export async function query(stmts) {
  if (!ready) { stmts = [{ sql: SCHEMA }, ...stmts]; const out = await run(stmts); ready = true; return out.slice(1); }
  return run(stmts);
}
