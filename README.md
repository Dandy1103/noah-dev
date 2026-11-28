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
```

啟動器會依 `remotes.json` 找到相鄰的 remote 專案，檢查 Shell 與 remote 是否已在執行，必要時才啟動，並等待 `remoteEntry.json` 可用後才開啟瀏覽器。
