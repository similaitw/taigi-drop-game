# 台語關卡大挑戰

給現場閩南語互動擺攤用的網頁細遊戲合集，部署在 Vercel。

| 網址 | 內容 |
|---|---|
| `/` | 遊戲選單：六關入口與玩法說明 |
| `/drop` | 台語接接樂：接住掉落的台語詞 |
| `/duel` | 搶答對決：雙人對戰，平板平放可面對面 |
| `/memory` | 掀牌記憶：台語與華語配對 |
| `/proverb` | 俗語接龍：選出俗語下半句（題目在 `proverbs.json`） |
| `/whack` | 台語拍地鼠：拍攑正確語詞的地鼠 |
| `/quiz` | 著毋著緊問緊回答：判斷台語＝華語對不對 |
| `/sport` | 台語運動名大拚場（獨立一關，不在選單）：關主原始版為底，第二關改成挑戰者用手機仔錄音、關主查看參考答案（原始檔保留在 `materials/運動名稱大挑戰/`）。修改版（台語文畫面、卡通插圖）在 `sport-taigi` 分支 |
| `/sport-original` | 台語運動名大拚場原版（簡單版）：未加罰時、未限時、5 張選項，供需要時切回使用 |
| `/admin` | 題庫管理（密碼登入，雲端儲存、版本備份） |

訪客到攤位找關主闖關，過關時畫面會出現大大的「🎉 過關！」給關主確認。
題庫存在 Vercel Blob，透過 `/api/words` 讀取；管理密碼設在環境變數 `ADMIN_PASSWORD`。

## 備用站（分流）

| 站 | 網址 |
|---|---|
| 主站（Vercel） | https://taigi-drop-game.vercel.app/ |
| 備用站（GitHub Pages） | https://similaitw.github.io/taigi-drop-game/ |

- `main` 一有更新，`.github/workflows/backup-pages.yml` 會自動部署備用站。
- 備用站會向主站的 `/api/words` 讀題庫；主站連不上時改用手機快取或 `words-default.json`，遊戲照常可以耍。
- 題庫管理（`/admin`）只能在主站操作。
- 頁面內連結攏用相對路徑，才會使佇 `/taigi-drop-game/` 子目錄下正常運作。
