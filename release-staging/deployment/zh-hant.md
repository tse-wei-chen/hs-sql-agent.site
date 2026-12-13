# 設定與部署指南

> 尚未發布的開發版文件。請使用包含新版部署範本的原始碼並建置對應映像，不可直接套用於目前已發布的舊映像。既有管理資料庫不得重新執行初始化。

## 全新安裝

單機模式使用 SQLite 與程序內的協調服務。初始化會建立 appsettings.json 及僅包含五組獨立簽署／加密金鑰的 .env（權限 600）。啟動前先編輯 JSON，開啟 http://localhost:8080 完成首次設定。預設主機連接埠僅綁定本機回送介面。

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

分散式模式使用 PostgreSQL 與單一 Redis 主節點，產生 appsettings.distributed.json 與 .env.distributed（六組機密，包含 PostgreSQL 密碼）。六種 Redis 能力均明確選用，包含 DmlApprovalStore。PostgreSQL、Redis 資料皆持久化，且不對主機公開連接埠。預設 Redis 僅位於隔離網路，未設密碼；外部或共享網路須另設驗證與 TLS。這是單主機部署範本，不代表高可用或多副本支援；勿同時執行兩種模式。

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

展示環境使用 8081、獨立管理資料庫及唯讀範例資料庫，不會自動核發 MCP 金鑰。

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

對外開放前設定 AllowedHosts、包含 /mcp 的 Mcp.PublicEndpoint、PasswordReset.BaseUrl、TLS 與可信代理／連接埠路由，避免直接暴露首次註冊。目標資料庫使用最小權限帳號。使用相容正式映像時設定 HSSQLAGENT_IMAGE 並省略建置覆寫檔。

## 設定與機密資料

一般設定放在 JSON、基礎設施放在 Compose、機密透過受保護的設定來源注入。產生的 $schema 指向 deploy/appsettings.schema.json，可協助編輯器自動完成與型別檢查，但不能驗證合併後的設定、連線參照或實際存取權。

在 Connections 定義一次連線，各能力以名稱參照。具名參照不可與同一能力的舊 Provider／ConnectionString 混用。PostgreSQL／Redis 可獨立注入密碼，或注入完整原生連線字串，不能同時提供兩個密碼來源。SQLite 不支援獨立密碼欄位。共用 Redis 設定不會自動啟用其他能力，也不保證共用連線池。

```json
{
  "Connections": {
    "admin": {
      "Provider": "Postgres",
      "ConnectionString": "Host=postgres;Port=5432;Database=hsqlagent;Username=agent;SSL Mode=Require"
    },
    "redis-main": {
      "Provider": "Redis",
      "ConnectionString": "redis:6379"
    }
  },
  "AdminDatabase": {
    "Connection": "admin"
  },
  "CacheConfig": {
    "Connection": "redis-main"
  },
  "RateLimiter": {
    "Connection": "redis-main",
    "FailureMode": "FailClosed"
  },
  "SecurityPolicySync": {
    "Connection": "redis-main"
  },
  "OutboundDeliverySync": {
    "Connection": "redis-main"
  },
  "SqlConcurrency": {
    "Connection": "redis-main",
    "FailureMode": "FailClosed"
  },
  "DmlApprovalStore": {
    "Connection": "redis-main"
  }
}
```

下列空值為欄位示意，不能當作可用金鑰。全新安裝的 JSON 金鑰環 ID 分別為 db-1、dml-1。

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

獨立服務設定優先順序由低至高為：基本 JSON、環境專用 JSON、開發用 User Secrets、/run/secrets 掛載檔、環境變數、命令列參數。機密檔名及環境變數使用雙底線路徑。標準或模組化嵌入式宿主自行管理設定來源，不會自動取得獨立服務的機密掛載或生命週期端點。修改後須重新啟動。

## 具名 Bootstrap 資源

名稱即原有持久化 BootstrapId，不是顯示名稱。須以 ASCII 小寫字母開頭，使用小寫字母、數字與單一連字號或底線，最長 100 字元。MCP 金鑰識別碼須全域唯一。不可重新命名既有 ID 或移動金鑰至其他資料庫。具名與索引格式混用會失敗；不符合命名規則的舊 ID 保留索引格式。移除宣告不會刪除既有資源。新金鑰須明確提供機密，未指定權限預設四個唯讀工具；既有金鑰則保留原授權（包含歷史萬用權限）。DML 必須明確授權。

```json
{
  "Bootstrap": {
    "Enabled": true,
    "Databases": {
      "sales": {
        "Name": "Sales",
        "Provider": "Postgres",
        "Host": "postgres",
        "Port": "5432",
        "Database": "sales",
        "Username": "readonly",
        "McpKeys": {
          "sales-reader": {
            "Name": "Analytics",
            "AllowedTools": [
              "get_schemas",
              "get_tables",
              "get_columns",
              "execute_query_sql"
            ]
          }
        }
      }
    }
  }
}
```

```dotenv
Bootstrap__Databases__sales__Password=
Bootstrap__Databases__sales__McpKeys__sales-reader__Key=
```

## 金鑰保護

資料庫密碼加密金鑰環、DML 負載加密金鑰環及指紋金鑰須分別產生獨立的 32 位元組 Base64 隨機金鑰。HMAC 與 JWT 簽署金鑰亦各自獨立，至少 32 UTF-8 位元組。設定格式切換時保留每個舊金鑰 ID、金鑰環項目及簽署金鑰，不可在既有資料上重新產生。只有另行執行不相容的歷史加密升級才需要重新輸入資料庫密碼。

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## 設定驗證與診斷

建置或取得相容映像後，啟動前執行 config validate：沿用正式 Hosting 註冊，檢查選用設定、Webhook 與連線語法，不開啟依賴連線、不執行遷移或佈建。啟動後執行 config doctor，對管理資料庫執行 SELECT 1，並對各相異 Redis 連線執行 PING。SQLite 不存在時診斷失敗，且不建立檔案。結束碼 0 通過、1 失敗、2 用法錯誤。這不等同完整 Schema、目標 SQL、核准結果、SMTP、OIDC 或對外路由驗證。分散式指令須沿用啟動時的 Compose 參數。

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## 生命週期與 Kubernetes

GET /health/live 在 HTTP 可用時回傳 200，不依賴資料庫狀態。GET /health/ready 在已初始化的管理資料庫及選用 Redis 檢查通過後回傳 200，否則（包括結果過期、停止中）回傳 503。背景每 10 秒檢查，結果 25 秒後失效，不為每次探針建立新連線。Readiness 不證明目標資料庫可用。宿主停機預算為 45 秒，Compose／Kubernetes 允許 60 秒；維護前停止新工作、處理待核准與結果不明的執行。優雅停機不保證所有 DML、工作階段或指標均完成。

Kubernetes 範本採單副本、Recreate、PVC、ConfigMap、唯讀 Secret 掛載、UID/GID 1654、唯讀根檔案系統及原生探針。確認 CSI 權限、TLS／入口路由、RBAC 與 Secret 加密。鎖定相容的專案 GHCR 映像（建議摘要）；Registry 驗證不等於映像簽章驗證。全新資料庫才可執行初始化。AllowedHosts 保留 localhost 供探針使用。未驗證遷移與工作階段路由前，勿擴副本或改用滾動升級。設定變更後重啟，PVC 與金鑰一併備份。CI 驗證範本渲染與等效受限 Docker 環境，並非真實叢集測試。

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

套用前先將 deploy/kubernetes/deployment.yaml 的映像佔位值改成相容的官方映像。

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## 既有部署遷移

需要 Node.js 22 與 Docker Compose。原始 env 與資料目錄須存在，沿用舊部署的插值覆寫。工具以 Compose 解析後的設定為準，將結果寫入私有 .migration/（目錄 700、檔案 600），保留完整原生連線字串及原始機密位元組，拒絕無效金鑰及覆寫，不啟動容器、不寫入資料庫。原本是分散式部署則改用 distributed。

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

切換前停止舊工作程序、處理未完成核准與結果不明的執行，備份原始資料及所有金鑰，並私下比對有效設定。新 Compose 預設僅綁定本機，不公開 PostgreSQL／Redis 連接埠；須檢查外部路由與指標存取。舊 Redis 記憶體狀態不會轉移，核准儲存機制不自動切換。保留 PostgreSQL 原資料庫、帳號、密碼及掛載路徑。既有 Bootstrap 宣告可能重新啟用受管金鑰，啟動前須檢查。勿同時執行新舊寫入程序或刪除原資料。

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

工具涵蓋專案內附的舊 Compose 對應，不涵蓋客製檔案、執行期覆寫、額外金鑰環項目及外部機密來源。CI 驗證相同相容映像下的持久化設定切換，不代表任意歷史版本或 Schema 可直接升級。請另依正式版升級指南確認並驗證存取，再恢復流量。
