# 설정 및 배포

> 아직 출시되지 않은 개발 버전의 문서입니다. 새 배포 템플릿을 포함한 소스에서 호환 이미지를 빌드하세요. 기존 출시 이미지에는 적용하지 마세요. 기존 관리 데이터베이스를 다시 초기화하면 안 됩니다.

## 새로 설치하기

단일 인스턴스 구성은 SQLite와 프로세스 내부 조정 기능을 사용합니다. 초기화하면 appsettings.json과 독립적인 서명·암호화 키 5개가 들어 있는 .env(권한 600)가 생성됩니다. 시작 전에 JSON을 편집하고 http://localhost:8080 에서 최초 설정을 완료하세요. 기본 포트는 루프백에만 바인딩됩니다.

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

분산 구성은 PostgreSQL과 단일 Redis 기본 노드를 사용하며 appsettings.distributed.json과 .env.distributed(PostgreSQL 암호를 포함한 비밀값 6개)를 생성합니다. DmlApprovalStore를 포함한 여섯 Redis 기능을 명시적으로 선택합니다. PostgreSQL과 Redis 데이터는 영속화하며 호스트에 포트를 공개하지 않습니다. 격리된 네트워크의 Redis에는 기본 암호가 없으므로 외부·공유 네트워크에서는 인증과 TLS를 설정하세요. 단일 호스트 참조 구성일 뿐 고가용성이나 다중 복제본을 보장하지 않습니다. 두 구성을 동시에 실행하지 마세요.

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

데모는 8081에서 독립 관리 DB와 읽기 전용 예제 DB를 사용하며 MCP 키를 자동 발급하지 않습니다.

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

외부 공개 전에 AllowedHosts, /mcp를 포함한 Mcp.PublicEndpoint, PasswordReset.BaseUrl, TLS와 신뢰할 수 있는 프록시 및 포트 라우팅을 설정하고 최초 가입을 노출하지 마세요. 대상 DB는 최소 권한 계정을 사용하세요. 호환 출시 이미지를 사용하려면 HSSQLAGENT_IMAGE를 설정하고 빌드 오버레이를 생략하세요.

## 설정과 비밀 정보

일반 설정은 JSON, 인프라는 Compose, 비밀 정보는 보호된 설정 공급자로 관리합니다. 생성된 $schema는 deploy/appsettings.schema.json을 참조하여 편집기 자동 완성과 타입 검사를 돕지만 병합된 설정, 참조 해석 또는 실제 연결을 검증하지는 않습니다.

Connections에 연결을 한 번 정의하고 이름으로 참조합니다. 같은 기능에서 기존 Provider/ConnectionString과 이름 참조를 함께 사용할 수 없습니다. PostgreSQL/Redis 암호를 별도 주입하거나 전체 기본 드라이버 연결 문자열을 주입하되 두 곳에 암호를 지정하지 마세요. SQLite는 별도 암호를 지원하지 않습니다. Redis 연결 설정을 공유한다고 다른 기능이나 연결 풀이 자동으로 공유되지는 않습니다.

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

아래 빈 값은 항목 예시이며 사용 가능한 키가 아닙니다. 신규 설치의 JSON 키 링 ID는 db-1, dml-1입니다.

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

독립 서비스의 설정 우선순위는 기본 JSON, 환경별 JSON, 개발 User Secrets, /run/secrets 마운트 파일, 환경 변수, 명령줄 인수 순으로 높아집니다. 파일 이름과 환경 변수에는 이중 밑줄 경로를 사용하세요. 임베디드 호스트는 설정 공급자를 직접 관리하며 독립 서비스의 비밀 파일과 수명주기 엔드포인트를 자동 등록하지 않습니다. 설정 변경 후 재시작하세요.

## 이름 기반 Bootstrap 리소스

이름은 표시 이름이 아니라 저장된 BootstrapId입니다. ASCII 소문자로 시작하고 소문자, 숫자, 단일 하이픈 또는 밑줄로 구성하며 최대 100자입니다. MCP 키 ID는 전체 DB에서 유일해야 합니다. 기존 ID를 바꾸거나 다른 DB로 키를 옮기지 마세요. 이름과 인덱스 형식을 혼용하면 실패하며 규칙에 맞지 않는 이전 ID는 인덱스 형식을 유지합니다. 선언 제거는 기존 리소스를 삭제하지 않습니다. 신규 키에는 명시적 비밀값이 필요합니다. 권한을 생략하면 신규 키에는 네 가지 읽기 전용 도구가 적용되고 기존 키는 이전 와일드카드까지 기존 권한을 유지합니다. DML은 명시적 허용이 필요합니다.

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

## 키 보호

DB 암호 키 링, DML 페이로드 키 링, 지문 키에 각각 독립적인 32바이트 Base64 무작위 키를 생성하세요. HMAC과 JWT 서명 키도 독립적이며 최소 32 UTF-8 바이트여야 합니다. 설정 형식을 바꿀 때 기존 키 ID, 이전 링 항목, 서명 키를 모두 보존하세요. 기존 데이터에 새 키를 생성하지 마세요. DB 암호 재입력은 별도로 호환되지 않는 이전 암호화 방식에서 업그레이드하는 경우에만 필요합니다.

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## 설정 검증 및 진단

호환 이미지를 준비하고 시작 전에 config validate를 실행하세요. 정식 Hosting 등록으로 선택된 설정, Webhook, 연결 문자열 문법을 검사하며 외부 연결, 마이그레이션, 리소스 생성을 하지 않습니다. 시작 후 config doctor는 관리 DB의 SELECT 1과 각 고유 Redis 연결의 PING을 확인합니다. SQLite 파일이 없으면 실패하며 파일을 생성하지 않습니다. 종료 코드 0은 성공, 1은 실패, 2는 잘못된 사용법입니다. 전체 스키마, 대상 SQL, 승인 결과, SMTP, OIDC 또는 외부 경로는 보증하지 않습니다. 분산 구성에는 시작 시와 같은 Compose 옵션을 사용하세요.

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## 수명주기 및 Kubernetes

GET /health/live는 HTTP가 응답할 수 있으면 의존성에 관계없이 200입니다. GET /health/ready는 초기화된 관리 DB와 선택된 Redis 검사에 성공하면 200, 그 외(검사 만료 및 종료 중 포함)는 503입니다. 10초마다 백그라운드 검사하고 25초 후 만료되므로 요청마다 연결하지 않습니다. 대상 DB 접근을 보장하지는 않습니다. 호스트 종료 예산은 45초, Compose/Kubernetes는 60초입니다. 유지보수 전에 새 작업을 중단하고 승인과 불확실한 실행 결과를 해결하세요. 모든 DML, 세션, 지표 완료를 보장하지 않습니다.

Kubernetes 참조 구성은 단일 복제본, Recreate, PVC, ConfigMap, 읽기 전용 Secret, UID/GID 1654, 읽기 전용 루트 파일 시스템 및 기본 프로브를 사용합니다. CSI 권한, TLS/Ingress, RBAC 및 Secret 암호화를 확인하고 호환되는 공식 GHCR 이미지(다이제스트 권장)를 고정하세요. 레지스트리 검사는 이미지 서명 검증이 아닙니다. 신규 DB만 초기화하고 프로브에 필요한 localhost를 AllowedHosts에 유지하세요. 마이그레이션과 세션 라우팅을 별도 검증하기 전에는 확장하거나 롤링 업데이트하지 마세요. 설정 변경 후 재시작하고 PVC와 키를 함께 백업하세요. CI는 매니페스트와 동일한 제한의 Docker 환경을 검증하며 실제 Kubernetes 클러스터를 검증하지 않습니다.

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

적용 전에 deploy/kubernetes/deployment.yaml의 이미지 자리표시자를 호환 공식 이미지로 변경하세요.

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## 기존 배포 마이그레이션

Node.js 22와 Docker Compose가 필요합니다. 원본 env 파일과 데이터 디렉터리를 유지하고 이전 배포와 동일한 변수 치환을 사용하세요. Compose가 해석한 설정으로 비공개 .migration/(디렉터리 700, 파일 600)을 생성하며 전체 연결 문자열과 원본 비밀값 바이트를 유지합니다. 잘못된 키와 덮어쓰기를 거부하며 컨테이너 실행이나 DB 쓰기를 하지 않습니다. 기존 분산 구성은 distributed를 지정하세요.

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

전환 전에 이전 작업자를 중지하고 미완료 승인과 불확실한 결과를 해결하며 원본 데이터와 키를 모두 백업하고 실제 설정을 비공개로 비교하세요. 새 Compose는 루프백에 바인딩하며 PostgreSQL/Redis 포트를 공개하지 않습니다. 외부 라우팅과 지표 접근을 확인하세요. 이전 Redis 메모리 상태는 이전되지 않고 승인 저장소도 자동 변경되지 않습니다. PostgreSQL의 기존 DB, 사용자, 암호, 마운트를 유지합니다. 기존 Bootstrap 선언은 관리 키를 재활성화할 수 있으므로 검토하세요. 이전/새 쓰기 프로세스를 동시에 실행하거나 원본 데이터를 삭제하지 마세요.

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

도구는 제공된 이전 Compose 설정만 처리하며 사용자 정의 파일, 실행 중 재정의, 추가 키 링, 외부 비밀 공급자를 처리하지 않습니다. CI는 같은 호환 이미지로 영속화된 관리 DB의 설정 전환을 검증하며 모든 역사적 버전/스키마 업그레이드를 보장하지 않습니다. 릴리스별 업그레이드 지침에 따라 접근을 확인한 후 트래픽을 복원하세요.
