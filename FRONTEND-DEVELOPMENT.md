# Noah 前端開發規則

適用於所有 Noah 前端 AP、Shell 和前端共用套件。開工前先讀這份規則，再看各 AP 的業務規則和技術限制。

## 本機 API 與資料庫

前端本機開發只啟動 Angular remote／Shell，不啟動 `noah-core`，也不連本機 PostgreSQL。前端的 `/api`、登入與資料透過 dev proxy 連到 `noah-core` develop，使用 develop DB。前端專案不建立或依賴 `.env.local`；後端環境變數只在 `noah-core` 的部署環境維護。

## 先判斷能不能共用

- 開工和交付前都要檢查共用機會。先找 `noah-ui` 和 `noah-common` 已有的能力，再決定要沿用、擴充，還是新增。這次改動碰到可共用的程式時，連共用實作和呼叫端一起整理。
- 可以合理預期每個 AP 或多個頁面都需要的能力，第一次做就放進共用套件。表格操作、對話框、附件、載入、錯誤狀態和登入檢查都是例子。
- **`noah-ui`** 負責跨 AP 的元件、互動、樣式、色票和版面規則。表格展開按鈕、附件清單、預覽視窗、remote 外框和共用路由註冊放這裡。
- **`noah-common`** 負責通用前端邏輯。登入檢查與跳轉、操作載入、確認流程和分頁常數放這裡。
- **`noah-shell`** 負責全站導航、Shell 版面、remote 程式載入和對應的載入失敗畫面。
- **各 AP** 負責子路由、業務資料、權限判斷、文案和重試目標。共用元件透過輸入、事件或明確的介面接收 AP 的資料與操作。

### 共用套件開始變重時

- 若某項功能帶入大型解析套件、worker 或資源，或會讓一般頁面的建置與載入成本增加，先提出拆分方案。說清楚拆在哪裡、哪些頁面需要、依賴怎麼載入，以及現有呼叫端如何遷移。
- 只有部分頁面需要的功能，優先考慮獨立入口和按需載入。像文件渲染用 `@dandy1103/ui/document-preview`，解析依賴和 worker 由該入口管理，worker 隨對應版本一起打包。通用的清單、工具列和視窗留在主套件。
- 元件變體以能說清楚的共用用途命名。若為了支援少數畫面而一直加特殊參數，重新檢查責任是否適合拆開。

## 檔案架構

- 一個元件一個資料夾。同一層只放該元件的 `.component.ts`、`.component.html`、需要的 `.component.scss` 和直接相關的測試或範例。像 `notice-detail/` 下面還有另一個獨立元件時，先判斷能否收進 `noah-ui`。確實屬於該 AP 時，放自己的子資料夾。
- 一個資料夾只能有一個 component。若頁面需要子 component，子 component 必須建立自己的資料夾，不得和父 component 的檔案平放在同一層。
- 子元件只剩單一頁面的接線時，合回原頁。公告附件清單和預覽由共用 UI 提供，公告的格式判斷和開啟狀態放在 `notice-detail`。
- Angular 元件用 `templateUrl` 引用獨立 HTML，有元件樣式時用 `styleUrl` 引用 SCSS。Storybook 自訂模板也放在獨立 HTML。
- 檔名、資料夾和 selector 用英文 kebab-case。TypeScript 名稱依用途採 PascalCase 或 camelCase。
- 名稱優先表達業務對象、動作和責任，不要為了短而省略關鍵字。`loadNoticeSnapshot`、`approveNotice` 比 `load`、`approve` 更容易判斷用途。

### 檔案職責與拆分

- 一個檔案只負責一種事情。型別、常數、顯示文案、格式化、查詢條件和排序規則不要因為同一個功能就全部放在同一個檔案。
- 可讀性優先於少寫幾行、減少重複或追求抽象。程式碼要讓明天的自己能從上到下直接讀懂，必要的明確重複比隱藏流程的通用封裝更好。
- Domain model 只放該功能的型別、enum、明確屬於 domain 的常數和型別相關的 type guard。`notice.ts`、`notices.ts` 這種無法看出責任的檔名不要使用。
- 顯示文案、格式化和查詢／排序函式分開命名，例如 `notice-labels.ts`、`notice-formatters.ts`、`notice-query.util.ts`。只有同一責任且檔案很小時才可以合併。
- API 呼叫集中在 API service，例如 `notice-api.service.ts`。元件和 store 不直接組 endpoint、headers 或處理 response 格式。
- Store 只負責狀態、狀態轉換和對外提供的操作；登入、載入、Toast、API transport、畫面專用篩選狀態不要全部塞進同一個 store。能獨立測試的 API、查詢和轉換邏輯要拆出去。
- Store 管理多個畫面資料時，要明確命名每個 state 的用途；不要用兩組平行陣列加布林值表示未定義的狀態。載入狀態、資料來源和目前 view 應有可讀的型別。
- 分頁狀態和分頁計算要有清楚的責任邊界。帶 signal、目前頁碼和換頁操作的狀態工具命名為 `pagination-state.ts` 或 `pagination.store.ts`。不要用 `pagination.ts` 當萬用檔案。
- 型別優先使用直白、具體的定義。除非泛型能解決明確且必要的問題，否則不要為了抽象而使用泛型。
- AP 目錄預設用 `pages/` 與單一 `src/app/core/`。不要使用 `features/`，也不要每個 page 各自再開一個 `core/`。
- 只服務單一頁面的 API service、Store、domain model 與頁面邏輯，直接放在該 page 資料夾（與 page component 同層）。例如 `pages/systems/systems.store.ts`、`pages/employees/employee.store.ts`。
- 被兩個以上 page 共用的 API、Store、model、session／access 才放進 `src/app/core/`。例如 Notice 的 `notice.store.ts` 跨 list／manage／publish／review，應留在 core。
- 頁面資料夾不要再多包一層同名子資料夾（避免 `pages/employees/employees/...`）；子 component 才各自開資料夾。
- 只服務單一頁面、且不宜獨立成檔的畫面狀態，留在該 page component。多個 AP 需要且不含業務判斷的能力才放共用套件；AP 內不要為了「看起來分層」再長出平行的 feature 樹。
- 檔名使用 kebab-case 加責任後綴，例如 `notice.model.ts`、`notice.constants.ts`、`notice-api.service.ts`、`notice.store.ts`。避免 `data.ts`、`utils.ts`、`helpers.ts`、`store.ts` 等沒有責任範圍的名稱。
- AP 根目錄只保留實際被 build、serve 或 test 使用的設定；不要複製編輯器設定或留下沒有入口的本地模式。測試 runner、`tsconfig.spec.json` 和測試 script 只有在該 AP 確實有測試時才保留，新增本地設定時必須同時有啟動入口和用途說明。

### 新 AP 的最小檔案清單

建立新的 Angular remote AP 時，先沿用 Notice 的最小結構：

- 根目錄：`package.json`、`package-lock.json`、`angular.json`、`federation.config.js`、`tsconfig.json`、`tsconfig.app.json`、`.gitignore`、`.npmrc`、`AGENTS.md`、`README.md`。
- 開發入口：`proxy.conf.mjs`、`src/index.html`、`src/main.ts`、`src/bootstrap.ts`、`src/styles.scss`。
- Angular app 入口：`src/app/app.config.ts`、`src/app/app.routes.ts`、`src/app/app.component.ts`、`src/app/app.component.html`。
- Federation：`federation.config.js` 的 `./routes` 直接暴露 `src/app/app.routes.ts`；不要新增 `remote.routes.ts` 或 `tsconfig.federation.json`。
- 只有確實有測試時才新增 `test` script、Angular test target、`tsconfig.spec.json` 和測試依賴；只有確實需要本地 library 替換時才新增 `ui-local` 設定。
- `.vscode`、`.editorconfig`、額外的 tsconfig 和本地 build 設定不是必要檔，除非有實際使用者、啟動入口和文件說明。

### 可讀性與模組設計判斷

#### 由上往下閱讀

- 檔案內容要讓讀者由上往下看，就能知道這個檔案負責什麼、對外提供什麼、內部如何完成。不要要求讀者在多個檔案之間跳轉，才能理解一個簡單流程。
- class 先放公開的輸入、狀態和操作，再放私有的輔助方法。公開方法名稱要說明業務對象和動作，私有方法名稱要說明它協助哪個流程。
- template 一個事件只呼叫一個 component method。不要在 template 裡用分號串多個操作，例如 `(pageChange)="pagination.goToPage($event); closeDetail()"`；把流程放進 `handlePageChange()`。
- 不為了少寫幾行而把不同意圖合併成一個模糊方法。`approveNotice()`、`deleteNotice()` 比 `mutate()`、`handle()` 更容易讀懂。
- 必要的重複可以保留。只有在抽出來後責任更清楚、呼叫端更容易讀時，才建立共用方法或共用檔案。

#### class、service 和純 function

- 業務邏輯、顯示文案、格式化、查詢和狀態轉換優先封進 class：Angular component、API service、Store。不要為了「純函式比較乾淨」就到處 `export function`。
- 只有同時滿足「無狀態、無 DI、可獨立單測、且被多處重複使用」的極少數工具，才允許獨立 function 檔；預設仍優先放進既有 class 的 private／公開方法。
- 不要為了包一兩個方法而新增只有 static method、沒有狀態的 service。該進 Store 或 component 的就放進去。
- 一個資料夾只能有一個 component。子 component 必須建立自己的資料夾，該資料夾可以放它直接相關的 template、style、測試和少量設定。
- 不要只為了縮短父 component 檔案而新增子 component。只被單一頁面使用、和父 component 共用大量狀態與操作流程的畫面，留在父 component；只有可重用、具獨立生命週期或有清楚 input／output 邊界時才拆成子 component。

#### Service 層

- API service 只負責 API 邊界：組 endpoint、送 request、處理 HTTP response，並回傳呼叫端看得懂的結果。不要在 API service 裡放 signal、Toast、路由或畫面狀態。
- API service 的公開方法要使用完整業務名稱，例如 `loadNoticeSnapshot()`、`approveNotice()`、`deleteNotice()`。避免 `load()`、`save()`、`mutate()` 這種需要讀實作才知道用途的名稱。
- API service 可以有私有 request helper，但不要用一個泛型方法假裝所有 API response 都相同。不同 response 用明確的結果型別。
- 預期的 HTTP 失敗應回傳明確結果，例如 `{ ok: false, status }`；不要為了傳遞 `401`、`403` 等正常錯誤流程而建立難以追蹤的自訂 Error、`throw` 和 `catch`。
- 不要使用沒有必要的泛型、`as T` 或模糊的 `string` 參數來掩蓋不同 API 操作。除非泛型解決明確且必要的問題，否則使用具體型別。

#### Store 層

- Store 只負責 feature state、狀態轉換、資料快取和對外提供的 feature 操作。Store 可以呼叫 API service，但不能直接組 endpoint 或直接使用 `fetch`。
- Store 不負責 Toast、dialog、template 事件或畫面文案。操作結果回傳明確成功／失敗資料，由 component 決定畫面提示。
- 多個操作若有不同業務意圖，公開方法要分開命名，例如 `saveNotice()`、`changeNoticeStatus()`、`deleteNoticeApplication()`。內部可以共用執行流程，但不要讓呼叫端傳 `method`、`action`、`payload` 的任意組合。
- Store 管理的 state 要有清楚名稱和型別。避免用平行陣列、布林值和模糊的 `state` 拼出讀者無法直接理解的狀態。

#### Component 層

- Component 負責 template 綁定、畫面 state、使用者互動、dialog／Toast 和組合 feature 操作；不直接組 API endpoint。
- 父 component 只管理自己的畫面責任。子 component 透過明確的 input／output 傳遞資料和事件，不直接修改父 component 的私有 state。
- 表單 component 負責表單輸入和驗證；列表 component 負責列表、分頁、展開和列表操作。若同一 component 同時包含兩種完整畫面，先拆成各自資料夾的子 component。
- Component 方法和 template 綁定名稱要說明用途，例如 `readInputValue()`、`toggleNoticeDetail()`、`handleApplicationPageChange()`；避免 `value()`、`go()`、`search()`、`clear()` 這類離開上下文就不明確的名稱。

## AP 樣式禁則

**AP 一律使用 `noah-ui` 的元件、`u-*` functional CSS 和設計變數。元件外觀有問題，回 `noah-ui` 修。**

- AP 禁止自行新增用於排版或外觀的 class 和 CSS 規則，也禁止 `style="…"` 和 `[style.*]`。AP 的 `src/styles.scss` 以載入共用樣式為主。
- 缺樣式時，優先擴充 `u-*` utilities 或既有元件的公開變體，讓使用端組合。不要把單一頁面的 BEM／區塊 class 叢集整包搬進 `noah-ui`。
- 只有跨 AP、可清楚命名用途、且無法用 utilities 合理組成的互動外殼，才新增 `noah-*` 元件或少量結構 class（例如 dialog、table、floating actions）。
- 調整共用元件時，改套件裡的樣式、共用變體或 utility。禁止在 AP 端用自訂 selector、`::ng-deep` 或 `!important` 覆蓋元件。
- 即時縮放等必須在執行時取得的值，由負責該行為的共用元件管理。新增樣式需求也一起驗證其他使用同一元件的頁面。

## 共用設計規範

### 色彩

- **品牌與主要操作**用 `--color-primary`，互動狀態沿用元件提供的 hover、focus 和 disabled 樣式。
- **文字與圖示**用 `--color-text-primary` 顯示主內容。說明文字和次要圖示用 `--color-text-secondary`。更弱的輔助資訊才用 `--color-text-muted`。可辨識的超連結用 `--color-link`。
- **底色與邊框**用 `--color-surface` 做一般底色，`--color-surface-raised` 做對話框、卡片等表面，`--color-surface-muted` 做次要區塊與工具列。邊框用 `--color-border` 或 `--color-border-strong`，選取效果用 `--color-surface-selected`。
- **狀態**使用共用的 info、success、warning 和 danger 色組，搭配文字或圖示表示狀態。圖片或文件需要專用預覽底色時，由共用預覽元件定義。
- AP 使用色票的用途名稱。全站要換色時改共用定義，逐步移除各頁重複的色值和覆蓋規則。

### 按鈕

- **`primary`** 用於這個區塊最主要的下一步，例如儲存、送審、核准或執行搜尋。每個表單、對話框或操作區原則上只放一個主要動作。
- **`secondary`** 用於取消、返回、清除、修改或其他輔助操作。縮放和下載等工具列操作使用共用的次要圖示樣式。
- **`danger`** 用於刪除、下架等具明確破壞性的操作，確認視窗沿用同一變體。按鈕文案直接寫動作。只有圖示的按鈕提供可辨識的名稱。

### 文字、間距與圓角

- **文字**沿用共用字體、字級和字重。頁面標題用 `noah-page-heading`，內文與輔助文字依層級選擇 `--font-size-*` 或 `u-text-*`。文案使用台灣繁體中文，沿用產品既有用詞。
- **間距**使用 `--spacing-xs` 到 `--spacing-xl` 及對應的 `u-gap-*`、`u-p-*`、`u-m-*`。同類表單、區塊和對話框沿用同一套尺度。
- **圓角**使用 `--radius-*` 或 `u-rounded-*`。小控制項用小圓角，卡片和對話框依共用元件的層級，標籤或膠囊造型才用全圓角。
- 色彩、字體、間距和圓角統一定義在 `noah-ui` 的 `styles/theme.scss`。Shell 與各 AP 的 Sass 入口透過 `styles/reset` 或 `styles/controls` 等共用入口載入同一份佈景。

## 路由和互動

- 本機開發和部署都從 Shell 的路由進入 AP。開發時由 `noah-dev` 啟動對應的 remote 和 Shell，從 Shell 網址開啟頁面。
- Shell 統一提供全站的 favicon 和品牌 logo。AP 的建置只收錄自己使用的資源。
- 需要共用外框的 AP 在 `app.routes.ts` 用 `createNoahRemoteRoutes()`。Federation 維持公開 `./routes`，供 Shell 載入 `remoteRoutes`。
- 使用 `createSessionCheck()` 時保留原有快取範圍及網路錯誤處理。登入跳轉保留原路徑和查詢參數。業務 API 載入失敗時交由外框顯示狀態，重試使用原頁的 API、參數和權限。
- 圖片縮圖先預留空間，窄畫面按比例縮小。成功或失敗都保持版面穩定，失敗時顯示提示並保留下載入口。
- 互動使用按鈕或連結，支援鍵盤和焦點狀態。展開鈕同步更新 `aria-expanded`。預覽關閉後，焦點回到原附件。

## 怎麼維護全 AP 共用的規則

- **規則只在 `noah-dev/FRONTEND-DEVELOPMENT.md` 維護一份。** 工作區與各 AP 的 `AGENTS.md` 都指到這份文件，`noah-dev` README 也提供同一入口。個別 AP 的補充內容只寫自己的業務或技術限制。
- 元件、色票、utilities 和通用邏輯修在各自的共用套件，由套件更新帶到使用端。單獨 checkout 的 AP 也以 `noah-dev` 版本庫中的這份文件為準。
- Shell 和各 AP 的前端規則可在 `noah-dev` 用 `npm run check:frontend -- ../<repo>` 檢查。各 repo 的 `.github/workflows/publish-platform.yml` 負責安裝依賴、建置並上傳成品。
- Shell 和各 AP 的 PR 呼叫 `noah-dev/.github/workflows/frontend-ci.yml`。共同流程檢查已安裝套件是否含共用佈景、AP 的主題引用與重複色票，再對新增和修改的程式檢查內嵌模板、行內樣式、AP 的自訂 class 和樣式覆蓋，最後建置 AP。

## 交付前確認

- 確認已把本次可共用的程式和樣式移到正確套件。檢查 AP 的 class、行內樣式、元件覆蓋和色票是否符合本規則。
- 建置變更的套件與 AP。確認使用端實際載入新版，發版時更新到包含變更的共用套件版本。
- 外框、路由或登入有改動時，從 Shell 驗證 AP。依改動測首次直達、頁面切換、401、403、網路失敗和原頁重試。
- 預覽有改動時實際開附件，確認渲染、縮放、下載入口和焦點。版面跳動要在桌面與窄畫面測成功、慢速與失敗的情境。
