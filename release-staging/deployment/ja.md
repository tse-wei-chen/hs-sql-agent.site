# 設定とデプロイ

> 未リリースの開発版向け文書です。新しいテンプレートを含むソースから対応イメージをビルドしてください。公開済みの旧イメージには適用できません。既存の管理データベースに初期化を実行しないでください。

## 新規インストール

単体構成は SQLite とプロセス内の調整機能を使用します。初期化では appsettings.json と、独立した署名・暗号鍵 5 個を含む .env（権限 600）が作成されます。起動前に JSON を編集し、http://localhost:8080 で初回設定を完了してください。既定のポート公開先はループバックのみです。

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

分散構成は PostgreSQL と単一の Redis プライマリを使います。appsettings.distributed.json と .env.distributed（PostgreSQL パスワードを含む秘密情報 6 個）が生成されます。DmlApprovalStore を含む六つの Redis 機能を明示的に選択します。PostgreSQL と Redis のデータは永続化され、ホストにポートを公開しません。隔離ネットワーク内の Redis は既定でパスワードなしです。外部・共有ネットワークでは認証と TLS を設定してください。単一ホストの参考構成であり、HA や複数レプリカの保証ではありません。両構成を同時に起動しないでください。

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

デモは 8081 を使用し、独立した管理データベースと読み取り専用サンプル DB を備えます。MCP キーは自動発行されません。

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

外部公開前に AllowedHosts、/mcp を含む Mcp.PublicEndpoint、PasswordReset.BaseUrl、TLS と信頼できるプロキシ・ポート経路を設定し、初回登録を直接公開しないでください。対象 DB は最小権限のアカウントを使用します。互換性のある公開イメージでは HSSQLAGENT_IMAGE を設定し、ビルド用オーバーレイを省略します。

## 設定と秘密情報

通常の設定は JSON、インフラは Compose、秘密情報は保護された設定プロバイダーで管理します。生成される $schema は deploy/appsettings.schema.json を参照し、補完と型チェックを支援しますが、統合済み設定、参照解決、接続の可否は検証しません。

Connections に接続を定義し、各機能から名前で参照します。同じ機能に旧 Provider／ConnectionString と名前付き参照を混在させると失敗します。PostgreSQL／Redis はパスワードを別途注入するか、完全な接続文字列を注入してください。両方にパスワードを指定してはいけません。SQLite は個別パスワードをサポートしません。共有 Redis 設定は他機能の自動有効化や接続プールの共有を意味しません。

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

以下の空欄は項目の例で、利用可能な鍵ではありません。新規インストール時の JSON の鍵リング ID は db-1 と dml-1 です。

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

単体サービスの設定優先順位は低い順に基本 JSON、環境別 JSON、開発用 User Secrets、/run/secrets のファイル、環境変数、コマンドライン引数です。ファイル名・環境変数には二重アンダースコアのパスを使用します。組み込みホストは設定プロバイダーを自ら管理し、単体サービスの秘密ファイルやライフサイクル端点を自動登録しません。変更後は再起動してください。

## 名前付き Bootstrap リソース

リソース名は保存済み BootstrapId であり、表示名ではありません。ASCII 小文字から始め、小文字・数字と単一のハイフンまたはアンダースコアを使い、最大 100 文字です。MCP キー ID は全 DB で一意にします。既存 ID を改名したり、別 DB にキーを移動したりしないでください。名前付きと添字付きの混在は拒否されます。不適合な旧 ID は添字形式を維持します。宣言の削除は既存リソースを削除しません。新規キーには明示的な秘密情報が必要です。権限省略時、新規キーは四つの読み取り専用ツール、既存キーは保存済み権限（旧ワイルドカードを含む）を維持します。DML は明示的な許可が必要です。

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

## 鍵の保護

DB パスワード用と DML ペイロード用の鍵リング、およびフィンガープリントに独立した 32 バイトの Base64 ランダム鍵を用意します。HMAC と JWT の署名鍵も独立させ、32 UTF-8 バイト以上とします。設定形式の変更では既存の鍵 ID、旧リングの全項目、署名鍵を維持してください。既存データに新しい鍵を生成しないでください。DB パスワードの再入力は、別途互換性のない旧暗号方式から移行する場合に限ります。

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## 設定検証と診断

対応イメージを用意し、起動前に config validate を実行します。正式な Hosting 登録、選択済み設定、Webhook、接続文字列を検証し、依存先への接続、移行、リソース作成は行いません。起動後の config doctor は管理 DB に SELECT 1、異なる Redis 接続ごとに PING を実行します。SQLite ファイルが存在しなければ失敗し、作成はしません。終了コードは 0 が成功、1 が失敗、2 が使用法の誤りです。完全なスキーマ、対象 SQL、承認結果、SMTP、OIDC、外部経路は保証しません。分散構成では起動時と同じ Compose オプションを指定します。

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## ライフサイクルと Kubernetes

GET /health/live は HTTP が応答可能なら依存先に関係なく 200 を返します。GET /health/ready は初期化済み管理 DB と選択された Redis の確認成功後に 200、それ以外（期限切れ・停止中を含む）は 503 です。バックグラウンド確認は 10 秒ごと、25 秒で失効し、プローブごとに接続を作りません。対象 DB の可用性までは保証しません。ホストの停止猶予は 45 秒、Compose／Kubernetes は 60 秒です。保守前に新規作業を止め、承認を解決し、不確定な実行結果を照合してください。全 DML、セッション、メトリクスの完了を保証するものではありません。

Kubernetes の参考構成は単一レプリカ、Recreate、PVC、ConfigMap、読み取り専用 Secret、UID/GID 1654、読み取り専用ルートとネイティブプローブを使用します。CSI の権限、TLS／Ingress、RBAC、Secret 暗号化を確認し、対応する公式 GHCR イメージを固定（ダイジェスト推奨）してください。レジストリ検証は署名検証ではありません。新規 DB のみ初期化し、プローブ用に AllowedHosts に localhost を残します。移行とセッション経路を別途検証するまでスケールやローリング更新を行わないでください。設定変更後は再起動し、PVC と鍵を共に保全します。CI はマニフェストと同等の制限付き Docker 実行を検証し、実 Kubernetes クラスターの検証ではありません。

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

適用する前に deploy/kubernetes/deployment.yaml のイメージのプレースホルダーを互換性のある公式イメージに置き換えてください。

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## 既存デプロイの移行

Node.js 22 と Docker Compose が必要です。元の env ファイルとデータディレクトリを用意し、旧構成と同じ補間上書きを使用します。Compose の解決済み設定から private な .migration/（ディレクトリ 700、ファイル 600）を生成し、完全な接続文字列と秘密情報のバイト列を保持します。不正な鍵と上書きは拒否され、コンテナー起動や DB 書き込みは行いません。旧分散構成は distributed を指定します。

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

切替前に旧ワーカーを停止し、未完了承認と不確定結果を解決し、データとすべての鍵をバックアップして実構成と照合してください。新 Compose はループバックに限定し、PostgreSQL／Redis のポートを公開しません。外部経路とメトリクスを確認します。旧 Redis のメモリ状態は移行されず、承認ストアも自動変更されません。PostgreSQL の DB、ユーザー、パスワード、マウントを保持します。既存 Bootstrap 宣言が管理キーを再有効化する場合があるため確認してください。新旧の書き込み処理を同時に実行したり、元のデータを削除したりしないでください。

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

対象は同梱された旧 Compose の設定であり、独自ファイル、実行時の上書き、追加鍵リング、外部秘密情報プロバイダーには対応しません。CI は同じ対応イメージで永続化済み管理 DB の設定切替を検証するもので、任意の旧バージョンやスキーマの直接アップグレードを保証しません。リリース固有の移行手順に従い、アクセスを検証してからトラフィックを戻してください。
