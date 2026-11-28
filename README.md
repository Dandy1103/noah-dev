# noah-dev

微前端 workspace 的共用開發啟動器。

## 分支慣例

- `master`：穩定版本
- `develop`：日常開發與整合

## 啟動 remote

在 `noah-dev` 目錄執行：

```bash
npm start -- notice
npm start -- hrm
npm start -- portal --no-open
npm start -- hrm --package --no-open
```

啟動器會依 `remotes.json` 找到相鄰的 remote 專案，檢查 Shell 與 remote 是否已在執行，必要時才啟動，並等待 `remoteEntry.json` 可用後才開啟瀏覽器。

啟動器會先完成 remote，再啟動 Shell，避免 Shell 在 remote 尚未提供 `remoteEntry.json` 時發出 proxy 錯誤。多個 app 同時啟動時會共用 Shell lock，不會重複啟動 4200。

## 驗證設定

```bash
npm run verify
```

這會比對所有 remote 的專案目錄、port、Shell proxy、federation manifest 與各 app 的 `start` 指令。
