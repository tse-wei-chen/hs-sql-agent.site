# 配置与部署指南

> 尚未发布的开发版文档。请使用包含新版部署模板的源代码并构建对应镜像，不要将这些步骤用于已经发布的旧镜像。已有管理数据库不得重新初始化。

## 全新安装

单机模式使用 SQLite 和进程内协调服务。初始化生成 appsettings.json 和仅含五组独立签名／加密密钥的 .env（权限 600）。启动前编辑 JSON，打开 http://localhost:8080 完成首次设置。默认端口仅绑定本机回环接口。

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

分布式模式使用 PostgreSQL 和单个 Redis 主节点，生成 appsettings.distributed.json 和 .env.distributed（六组机密，含 PostgreSQL 密码）。六种 Redis 能力均显式选择，包括 DmlApprovalStore。PostgreSQL、Redis 数据持久化，不向宿主机公开端口。默认隔离网络内 Redis 无密码；外部或共享网络需设置认证和 TLS。这是单主机参考部署，不保证高可用或多副本。不要同时运行两种模式。

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

演示环境使用 8081、独立管理数据库和只读示例数据库，不自动签发 MCP 密钥。

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

对外开放前配置 AllowedHosts、包含 /mcp 的 Mcp.PublicEndpoint、PasswordReset.BaseUrl、TLS 和可信代理／端口路由，不要直接暴露首次注册。目标数据库使用最小权限账号。使用兼容正式镜像时设置 HSSQLAGENT_IMAGE 并省略构建覆盖文件。

## 配置与机密

普通配置放入 JSON，基础设施放入 Compose，机密通过受保护的配置来源注入。生成的 $schema 指向 deploy/appsettings.schema.json，提供编辑器补全和类型检查，但不能验证合并后的配置、引用或实际连接。

在 Connections 定义连接，各能力按名称引用。具名引用不可与同一能力的旧 Provider／ConnectionString 混用。PostgreSQL／Redis 可独立注入密码或完整原生连接字符串，不得重复提供密码。SQLite 不支持独立密码字段。共享 Redis 配置不自动启用其他能力，也不保证共享连接池。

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

以下空值仅作字段示例，不是可用密钥。全新安装 JSON 密钥环 ID 分别为 db-1、dml-1。

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

独立服务配置优先级从低到高为：基础 JSON、环境专用 JSON、开发用 User Secrets、/run/secrets 挂载文件、环境变量、命令行参数。机密文件名和环境变量采用双下划线路径。标准及模块化嵌入宿主自行管理配置来源，不自动获得独立服务的机密挂载和生命周期端点。修改后重启。

## 具名 Bootstrap 资源

名称即已持久化的 BootstrapId，而不是显示名称。以 ASCII 小写字母开头，包含小写字母、数字及单个连字符或下划线，最长 100 字符。MCP 密钥 ID 全局唯一。不得重命名已有 ID 或将密钥移至其他数据库。具名与索引格式混用会失败；不符合命名规则的旧 ID 保留索引格式。删除声明不会删除资源。新密钥必须显式提供机密；未指定授权时默认四个只读工具，已有密钥则保留原授权（含历史通配权限）。DML 必须显式授权。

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

## 密钥保护

数据库密码加密密钥环、DML 负载加密密钥环和指纹密钥使用三组独立的 32 字节 Base64 随机密钥。HMAC 和 JWT 签名密钥也须独立，至少 32 UTF-8 字节。切换配置格式时保留所有原密钥 ID、密钥环条目及签名密钥，不得为已有数据重新生成。仅在另行执行不兼容的历史加密升级时才需重新输入数据库密码。

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## 配置验证与诊断

构建或获取兼容镜像后，启动前执行 config validate，复用正式 Hosting 注册，检查已选配置、Webhook 和连接语法，不连接依赖、不迁移、不初始化资源。启动后执行 config doctor，管理数据库执行 SELECT 1，每个不同 Redis 连接执行 PING。SQLite 不存在时诊断失败，不创建文件。退出码 0 通过、1 失败、2 用法错误。不代表完整 Schema、目标 SQL、审批结果、SMTP、OIDC 或外部路由验证。分布式命令沿用启动时的 Compose 参数。

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## 生命周期与 Kubernetes

GET /health/live 在 HTTP 可用时返回 200，与依赖无关；GET /health/ready 在已初始化管理数据库和选定 Redis 检查通过后返回 200，否则（包括结果过期、停止中）返回 503。每 10 秒后台检查，25 秒后过期，不为每次探针建立连接。就绪不证明目标数据库可用。宿主停止预算 45 秒，Compose／Kubernetes 允许 60 秒。维护前停止新任务、处理待审批和不确定执行结果；优雅停机不保证所有 DML、会话或指标完成。

Kubernetes 模板使用单副本、Recreate、PVC、ConfigMap、只读 Secret 挂载、UID/GID 1654、只读根文件系统和原生探针。确认 CSI 权限、TLS／入口路由、RBAC 和 Secret 加密。固定兼容的项目 GHCR 镜像（推荐摘要）；注册表检查不等于镜像签名验证。仅新数据库使用初始化。AllowedHosts 保留 localhost 供探针使用。未独立验证迁移与会话路由前，不扩副本或滚动升级。配置变更后重启，将 PVC 和密钥一起备份。CI 验证清单渲染及等效受限 Docker 环境，而非真实集群。

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

应用前将 deploy/kubernetes/deployment.yaml 的镜像占位值替换成兼容的官方镜像。

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## 已有部署迁移

需要 Node.js 22 和 Docker Compose。原 env 和数据目录必须存在，沿用旧部署的插值覆盖。工具使用 Compose 解析后的有效配置，写入私有 .migration/（目录 700、文件 600），保留完整原生连接字符串和原始机密字节，拒绝无效密钥及覆盖，不启动容器、不写数据库。原分布式部署改用 distributed。

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

切换前停止旧工作进程、处理未完成审批及不确定结果，备份原数据和全部密钥，私下核对有效配置。新 Compose 仅绑定本机，不公开 PostgreSQL／Redis 端口；复核外部路由和指标。旧 Redis 内存状态不会转移，审批存储不自动切换。保留 PostgreSQL 原数据库、用户名、密码和挂载路径。已有 Bootstrap 声明可能重新启用托管密钥，启动前检查。不要同时运行新旧写入进程或删除原数据。

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

工具涵盖项目自带旧 Compose 映射，不涵盖自定义文件、运行时覆盖、额外密钥环条目或外部机密来源。CI 证明相同兼容镜像下的持久化配置切换，不保证任意历史版本或 Schema 直接升级。遵循正式版本升级指南，验证访问后再恢复流量。
