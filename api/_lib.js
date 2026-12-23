// 共用：驗證、讀寫雲端題庫（Turso 資料庫，見 _db.js）
import crypto from 'node:crypto';
import { query, dbConfigured } from './_db.js';

export { dbConfigured };
export const PREFIX = 'words/';
export const KEEP = 100; // 最多保留幾個版本（每次儲存都是一個備份）
const ID_RE = /^words\/v-\d{15}-\d+\.json$/;

const secret = () => crypto.createHash('sha256').update('taigi-admin:' + (process.env.ADMIN_PASSWORD || '')).digest();
const sign = (exp) => crypto.createHmac('sha256', secret()).update(String(exp)).digest('base64url');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export function checkPassword(pw) {
  const real = process.env.ADMIN_PASSWORD || '';
  return real.length > 0 && safeEq(pw || '', real);
}
export function makeToken(hours = 12) { const exp = Date.now() + hours * 3600e3; return `${exp}.${sign(exp)}`; }
export function authed(req) {
  const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const [exp, sig] = t.split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Date.now() > Number(exp)) return false;
  return safeEq(sig, sign(exp));
}

export function send(res, code, obj, cache = 'no-store') {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.end(JSON.stringify(obj));
}
export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}

export function isId(id) { return typeof id === 'string' && ID_RE.test(id); }
export function parseId(id) { const m = id.match(/v-(\d{15})-(\d+)\.json$/); return m ? { time: Number(m[1]), count: Number(m[2]) } : null; }

// 版本代號沿用舊格式 words/v-<時間>-<詞數>.json，後台畫面不必改
const rowToData = r => ({ updatedAt: new Date(r.created_at).toISOString(), note: r.note || '', count: r.count, words: JSON.parse(r.data) });

export async function listVersions() {
  const [rows] = await query([{ sql: 'SELECT id, length(data) AS size FROM word_versions ORDER BY id DESC' }]);
  return rows.filter(r => isId(r.id)).map(r => ({ pathname: r.id, size: r.size }));
}
export async function readVersion(id) {
  const [rows] = await query([{ sql: 'SELECT * FROM word_versions WHERE id = ?', args: [id] }]);
  return rows[0] ? rowToData(rows[0]) : null;
}
export async function readCurrent() {
  const [rows] = await query([{ sql: 'SELECT * FROM word_versions ORDER BY id DESC LIMIT 1' }]);
  return rows[0] ? { id: rows[0].id, ...rowToData(rows[0]) } : null;
}

export function cleanWords(words) {
  if (!Array.isArray(words)) throw new Error('資料格式錯誤');
  if (words.length > 3000) throw new Error('詞數太多（上限 3000）');
  const out = [];
  for (const w of words) {
    const hj = String(w?.hj ?? '').trim().slice(0, 40);
    const tl = String(w?.tl ?? '').trim().slice(0, 80);
    const zh = String(w?.zh ?? '').trim().slice(0, 40);
    const lv = Math.min(3, Math.max(1, parseInt(w?.lv, 10) || 1));
    if (hj && zh) out.push({ hj, tl, zh, lv });
  }
  if (out.length < 8) throw new Error('至少需要 8 個詞');
  if (new Set(out.map(w => w.zh)).size < 4) throw new Error('至少需要 4 種不同的華語意思');
  return out;
}

export async function saveVersion(words, note = '') {
  const ts = Date.now();
  const id = `${PREFIX}v-${String(ts).padStart(15, '0')}-${words.length}.json`;
  const data = { updatedAt: new Date(ts).toISOString(), note: String(note).slice(0, 200), count: words.length, words };
  await query([
    { sql: 'INSERT INTO word_versions (id, created_at, note, count, data) VALUES (?, ?, ?, ?, ?)', args: [id, ts, data.note, words.length, JSON.stringify(words)] },
    // 只保留最新 KEEP 個版本
    { sql: 'DELETE FROM word_versions WHERE id NOT IN (SELECT id FROM word_versions ORDER BY id DESC LIMIT ?)', args: [KEEP] }
  ]);
  return { id, ...data, words: undefined };
}
