// GET：遊戲讀取目前題庫（公開）  POST：管理員儲存新版本（需登入）
import { authed, send, body, readCurrent, cleanWords, saveVersion, dbConfigured } from './_lib.js';

const NO_DB = '伺服器尚未接上題庫資料庫（請設定 TURSO_DATABASE_URL、TURSO_AUTH_TOKEN）';

export default async function handler(req, res) {
  try {
    // 讓備用站（GitHub Pages）也能讀公開題庫
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.setHeader('Access-Control-Allow-Methods', 'GET'); return res.end(); }
    if (req.method === 'GET') {
      // 沒有雲端題庫（尚未設定或還沒存過）：回 words:null，遊戲自動改用手機快取或內建詞庫
      if (!dbConfigured()) return send(res, 200, { words: null, db: 'none' }, 'no-store');
      const cur = await readCurrent();
      if (!cur) return send(res, 200, { words: null, db: 'empty' }, 'no-store');
      return send(res, 200, { ...cur, db: 'ok' }, 'public, s-maxage=60, stale-while-revalidate=300');
    }
    if (req.method === 'POST') {
      if (!authed(req)) return send(res, 401, { error: '請重新登入' });
      if (!dbConfigured()) return send(res, 503, { error: NO_DB });
      const { words, note } = await body(req);
      let clean; try { clean = cleanWords(words); } catch (e) { return send(res, 400, { error: e.message }); }
      const saved = await saveVersion(clean, note);
      return send(res, 200, { ok: true, ...saved });
    }
    return send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    console.error(e);
    // 資料庫暫時連不上：遊戲端會改用快取或內建詞庫
    return send(res, 503, { error: '雲端資料庫錯誤：' + (e.message || e) });
  }
}
