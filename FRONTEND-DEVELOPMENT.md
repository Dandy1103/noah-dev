# Noah 前端開發規則

適用於所有 Noah 前端 AP、Shell 和前端共用套件。開工前先讀這份規則，再看各 AP 的業務規則和技術限制。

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
- 子元件只剩單一頁面的接線時，合回原頁。公告附件清單和預覽由共用 UI 提供，公告的格式判斷和開啟狀態放在 `notice-detail`。
- Angular 元件用 `templateUrl` 引用獨立 HTML，有元件樣式時用 `styleUrl` 引用 SCSS。Storybook 自訂模板也放在獨立 HTML。
- 檔名、資料夾和 selector 用英文 kebab-case。TypeScript 名稱依用途採 PascalCase 或 camelCase。

## AP 樣式禁則

**AP 一律使用 `noah-ui` 的元件、公開的 class、`u-*` utilities 和設計變數。元件外觀有問題，回 `noah-ui` 修。**

- AP 禁止自行新增用於排版或外觀的 class 和 CSS 規則，也禁止 `style="…"` 和 `[style.*]`。AP 的 `src/styles.scss` 以載入共用樣式為主。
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

- 需要共用外框的 AP 在 `app.routes.ts` 用 `createNoahRemoteRoutes()`，同一份 `remoteRoutes` 供獨立啟動與 Shell 使用。Federation 維持公開 `./routes`。
- 使用 `createSessionCheck()` 時保留原有快取範圍及網路錯誤處理。登入跳轉保留原路徑和查詢參數。業務 API 載入失敗時交由外框顯示狀態，重試使用原頁的 API、參數和權限。
- 圖片縮圖先預留空間，窄畫面按比例縮小。成功或失敗都保持版面穩定，失敗時顯示提示並保留下載入口。
- 互動使用按鈕或連結，支援鍵盤和焦點狀態。展開鈕同步更新 `aria-expanded`。預覽關閉後，焦點回到原附件。

## 怎麼維護全 AP 共用的規則

- **規則只在 `noah-dev/FRONTEND-DEVELOPMENT.md` 維護一份。** 工作區與各 AP 的 `AGENTS.md` 都指到這份文件，`noah-dev` README 也提供同一入口。個別 AP 的補充內容只寫自己的業務或技術限制。
- 元件、色票、utilities 和通用邏輯修在各自的共用套件，由套件更新帶到使用端。單獨 checkout 的 AP 也以 `noah-dev` 版本庫中的這份文件為準。
- 各 repo 的 `.github/workflows/publish-platform.yml` 負責安裝依賴、建置並上傳成品。
- Shell 和各 AP 的 PR 呼叫 `noah-dev/.github/workflows/frontend-ci.yml`。共同流程檢查已安裝套件是否含共用佈景、AP 的主題引用與重複色票，再對新增和修改的程式檢查內嵌模板、行內樣式、AP 的自訂 class 和樣式覆蓋，最後建置 AP。

## 交付前確認

- 確認已把本次可共用的程式和樣式移到正確套件。檢查 AP 的 class、行內樣式、元件覆蓋和色票是否符合本規則。
- 建置變更的套件與 AP。確認使用端實際載入新版，發版時更新到包含變更的共用套件版本。
- 外框、路由或登入有改動時，驗證 Shell 和獨立啟動。依改動測首次直達、頁面切換、401、403、網路失敗和原頁重試。
- 預覽有改動時實際開附件，確認渲染、縮放、下載入口和焦點。版面跳動要在桌面與窄畫面測成功、慢速與失敗的情境。
