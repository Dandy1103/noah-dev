# Noah 開發啟動器

`noah-dev` 是 Noah 微前端 workspace 的共用開發啟動器。

平常開發時，你只需要在任一個 remote 專案執行 `npm start`。啟動器會找到對應的 remote，確認它已經可以提供 `remoteEntry.json`，再啟動共用的 Shell。這樣每個 app 不必各自維護一份啟動 Shell 的腳本，也不會因為多個 app 同時啟動而重複佔用 4200 port。

所有 Noah 前端 AP、Shell 和共用套件共用同一份[前端開發規則](FRONTEND-DEVELOPMENT.md)。 各專案根目錄的 `AGENTS.md` 會引導 Codex 先讀這份規則，從總工作區或各個 AP 開啟新作業時都能找到。

## 前端規則檢查

在本機從 `noah-dev` 執行下列指令，檢查目標 AP 相對於目前提交的變更。

```bash
npm run check:frontend -- ../noah-notice
```

可加 `--base <commit>` 檢查相對於指定提交的變更，或用 `--theme-only` 盤點共用佈景引用。

共用佈景的版本先由 `noah-ui` 發布，再從 `noah-dev` 執行 `npm run update:ui -- <已發布版本>`。這個指令會確認該版本含共用佈景，並更新 Shell 和所有 AP 的 `package.json` 與鎖檔。執行後確認各專案的依賴變更與建置結果，再提交變更。

## 先了解目前的架構

Noah 由一個 Shell 和多個 remote 組成：

- Shell：`noah-shell`，開發 port 是 `4200`
- Remote：各個功能專案，開發 port 是 `4300` 到 `4315`
- `noah-dev`：負責依序啟動 remote 和 Shell，不是產品 runtime，也不會部署到 Railway

Shell 只會在使用者進入某個 app 時載入該 app 的 `remoteEntry.json`。因此啟動 notice 時，不需要先啟動其他 15 個 remote。

## 開始使用

請先確認各專案位於同一層目錄，例如：

```text
Side Project/
├── noah-dev/
├── noah-shell/
├── noah-notice/
├── noah-hrm/
└── ...
```

第一次安裝 AP 的依賴前，先登入 GitHub Packages。輸入 GitHub 帳號，密碼欄填有 `read:packages` 權限的 personal access token（classic）。登入憑證存在自己的 `~/.npmrc`，所有 AP 可以共用。

```bash
npm login --scope=@dandy1103 --auth-type=legacy --registry=https://npm.pkg.github.com
```

接著安裝啟動器的依賴：

```bash
cd noah-dev
npm install
```

第一次開發某個 AP 時，先在該 repo 執行 `npm ci`，再啟動：

```bash
cd ../noah-notice
npm ci
npm start
```

也可以直接從 `noah-dev` 啟動指定 app：

```bash
npm start -- notice
```

啟動成功後，瀏覽器會開啟：

```text
http://localhost:4200/notice
```

如果不希望自動開瀏覽器：

```bash
npm start -- notice --no-open
```

## 常用指令

### 啟動其他 remote

```bash
npm start -- portal
npm start -- hrm
npm start -- docs
npm start -- approval
```

可用的 route、專案和 port 都集中在 [`remotes.json`](./remotes.json)。目前設定如下：

| Route | 專案 | Port |
| --- | --- | ---: |
| `portal` | `noah-portal` | 4300 |
| `hrm` | `noah-hrm` | 4301 |
| `notice` | `noah-notice` | 4302 |
| `notify` | `noah-notify` | 4303 |
| `docs` | `noah-docs` | 4304 |
| `calendar` | `noah-calendar` | 4305 |
| `account` | `noah-account` | 4306 |
| `apps` | `noah-apps` | 4307 |
| `crm` | `noah-crm` | 4308 |
| `erp` | `noah-erp` | 4309 |
| `itsm` | `noah-itsm` | 4310 |
| `lms` | `noah-lms` | 4311 |
| `approval` | `noah-approval` | 4312 |
| `affairs` | `noah-affairs` | 4313 |
| `payroll` | `noah-payroll` | 4314 |
| `project` | `noah-project` | 4315 |

HRM 和其他 remote 使用相同的本地啟動方式：

```bash
npm start -- hrm
```

### 驗證 workspace 設定

```bash
npm run verify
```

這會檢查：

- `remotes.json` 裡的專案目錄是否存在
- 每個 remote 是否有對應的 Shell proxy 和 port
- Shell route 是否有設定 remote entry
- 各 remote 的 `npm start` 是否指向共用啟動器

修改 remote 名稱、port 或新增 app 後，請先跑這個指令再提交變更。

## 啟動時會發生什麼事

執行 `npm start -- notice` 時，流程如下：

1. 讀取 `remotes.json`，找到 `noah-notice` 和 port `4302`。
2. 如果 4302 已經有服務，就沿用現有服務；否則啟動 notice。
3. 等待 notice 的 `remoteEntry.json` 可讀取，且內容包含 exposes。
4. 確認 Shell 的 4200 是否已經啟動；沒有才啟動 Shell。
5. Shell ready 後輸出入口網址，並依設定開啟瀏覽器。

終端機中看到以下訊息，代表啟動順序已完成：

```text
Remote notice 已就緒（4302）
Shell 已就緒（4200）
開 http://localhost:4200/notice
```

按 `Ctrl+C` 會停止這次由啟動器建立的 child process。若 Shell 原本已經在執行，啟動器不會把它關掉。

## 常見問題

### 只看到網址，程式是不是停止了？

不是。這是一個 watch mode 的開發伺服器，啟動完成後會持續佔用終端機等待檔案變更。只要 4200 和對應 remote port 還在監聽，就代表服務仍在執行。

### 顯示 port 已被使用

通常是另一個 terminal 已經啟動相同的 app，或前一次程序沒有正常結束。先確認目前是否能直接開啟：

```bash
curl -I http://localhost:4200/notice
curl -I http://localhost:4302/remoteEntry.json
```

如果服務是正常的，可以直接沿用，不需要再開第二次。

### Shell 有 remote 載入錯誤

先確認對應 remote 的 `remoteEntry.json`：

```bash
curl -I http://localhost:4302/remoteEntry.json
```

如果沒有回應，先在該 remote 的 terminal 看編譯錯誤。Shell 只會載入目前使用的 app，不需要為了開 notice 把所有 remote 都啟動。

### 如何停止服務

在啟動器所在的 terminal 按：

```text
Ctrl+C
```

如果需要確認 port 是否已釋放：

```bash
lsof -nP -iTCP:4200 -sTCP:LISTEN
lsof -nP -iTCP:4302 -sTCP:LISTEN
```

## 新增或調整 remote

新增 remote 時，請同步完成以下項目：

1. 在 [`remotes.json`](./remotes.json) 加入 route、專案名稱和 port。
2. 在 Shell 的 `proxy.conf.mjs` 加入 `/remotes/<route>` 對應。
3. 在 Shell 的 `src/app/app.routes.ts` 加入 route。
4. 在 Shell 的 `src/app/core/app-manifest.ts` 加入導覽與版面設定。
5. 把 remote 的 `package.json` `start` 改成：

   ```json
   "start": "node ../noah-dev/scripts/dev.mjs <route>"
   ```

6. 執行：

   ```bash
   npm run verify
   ```

不要在各 remote 內複製一份 Shell 啟動腳本。所有共用的啟動、等待、lock 和清理邏輯都應該留在這個專案。

## 分支慣例

- `master`：可視為穩定版本，不直接放日常試驗性修改。
- `develop`：日常開發與整合分支。

目前 `noah-dev` 的開發工作以 `develop` 為主；確認啟動流程和所有 remote 都通過 `npm run verify` 後，再合併到 `master`。

## 這個專案不負責什麼

`noah-dev` 只負責本機開發啟動，不負責：

- 建置或部署正式版
- 管理 Railway、Bucket 或其他雲端資源
- 修改 remote 的業務邏輯
- 取代 Shell 的 federation route 設定

正式部署時，請依 Shell 和各 remote 專案既有的 build、publish 流程處理。
