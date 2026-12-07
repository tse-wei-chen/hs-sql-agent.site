# Configuration and deployment

> Unreleased development documentation. Use the checkout containing the new deployment templates and build its image. Do not use these instructions with the currently published image. Never run the initializer on an existing Admin Store.

## Fresh installations

Standalone uses SQLite and process-local providers. The initializer creates appsettings.json and five independent signing/protection secrets in .env (mode 600). Edit the JSON before starting; open http://localhost:8080 to finish first-run setup. The default host port is bound to loopback.

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

Distributed uses PostgreSQL and a single Redis primary. The initializer creates appsettings.distributed.json and .env.distributed (six secrets, including the PostgreSQL password). All six Redis capabilities are explicit, including DmlApprovalStore. PostgreSQL and Redis have persistent storage and no published host ports. The example has no Redis password on its isolated network; configure authentication and TLS for external/shared networks. It is a single-host reference, not an HA or multi-replica guarantee. Do not run both profiles together.

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

The isolated demo listens on 8081, uses a separate Admin Store and read-only sample database, and does not issue an MCP key automatically.

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

For external access, configure AllowedHosts, Mcp.PublicEndpoint (including /mcp), PasswordReset.BaseUrl, TLS and trusted proxy/port routing before publishing first-run signup. Use a least-privileged target DB account. For a compatible published image, set HSSQLAGENT_IMAGE and omit the build overlay.

## Configuration and secrets

Keep ordinary settings in JSON, infrastructure in Compose and secrets in protected configuration. The generated $schema points to deploy/appsettings.schema.json for editor completion and type checking. It does not validate effective overlays, references or connection access.

Define a connection once in Connections and reference it by name. Named connections reject legacy Provider/ConnectionString overrides in the same consumer. Inject a password separately for PostgreSQL/Redis or inject the complete native connection string; never supply both passwords. SQLite does not support a separate password. Referencing a shared Redis connection does not enable other capabilities or guarantee a shared connection pool.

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

Blank values in the following examples are placeholders, not usable credentials. Set the ring IDs in JSON to db-1 and dml-1 for fresh installations.

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

Standalone configuration precedence, from lowest to highest: base JSON, environment-specific JSON, development user secrets, mounted /run/secrets files, environment variables, command-line arguments. Use double-underscore key names for secret files and env variables. Standard and modular embedded hosts own their configuration providers; they do not automatically add the standalone secret mount or lifecycle endpoints. Restart after changing configuration.

## Named Bootstrap resources

Names are existing persisted BootstrapId values, not display labels. They start with a lowercase ASCII letter, contain lowercase letters/digits with optional single hyphens or underscores, and are at most 100 characters. Key identifiers are globally unique. Do not rename existing IDs or move a key to a different database. Mixed named/indexed configuration fails; keep incompatible legacy IDs in the indexed form. Removing a declaration does not delete existing resources. New keys require an explicit secret; omitted grants default to the four read-only tools for new keys, but preserve stored grants (including historical wildcard) for existing keys. DML must be granted explicitly.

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

## Protection keys

Generate three separate random 32-byte Base64 keys for the database-password ring, DML-payload ring and fingerprint. HMAC and JWT signing secrets are independent and at least 32 UTF-8 bytes. Preserve every existing key ID, old ring entry and signing key when changing formats. Never replace them with fresh keys over existing data. Re-enter passwords only when required by a separate incompatible historical encryption upgrade, not for this configuration cutover.

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## Validation and diagnosis

Run config validate after building/pulling the compatible image, before starting. It checks standard registration, selected settings, webhook options and connection syntax without opening dependencies, migrating or bootstrapping. Run config doctor after startup to check the Admin Store with SELECT 1 and PING each distinct selected Redis connection. A missing SQLite store fails doctor; the probe cannot create it. Exit codes: 0 passed, 1 failed, 2 usage error. Neither proves target SQL, full schema compatibility, approval outcomes, SMTP, OIDC or public routing. The distributed commands require the same Compose flags as startup.

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## Lifecycle and Kubernetes

GET /health/live returns 200 while HTTP is available regardless of dependency state. GET /health/ready returns 200 after initialized Admin Store and selected Redis checks pass; otherwise 503, including stale checks and shutdown. Checks run every 10 seconds, expire after 25 seconds, and are not repeated per HTTP request. Readiness does not prove target database access. The host shutdown budget is 45 seconds; Compose and Kubernetes allow 60 seconds. Stop new work, drain approvals and reconcile unknown outcomes; shutdown cannot guarantee all DML, sessions or metrics are completed.

The Kubernetes reference uses one replica, Recreate, PVC, ConfigMap, read-only mounted Secrets, UID/GID 1654, a read-only root filesystem and native probes. Verify CSI ownership, TLS/ingress, RBAC and secret encryption. Pin a compatible first-party GHCR image (prefer digest); a registry check is not image-signature verification. Use the fresh initializer only for a new store. Keep localhost in AllowedHosts for the probe Host header. Do not scale or use rolling updates without independently verified migration/session routing. Restart after ConfigMap/Secret changes. Preserve PVC and keys together; CI renders manifests and tests equivalent restricted Docker conditions, not a live Kubernetes cluster.

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

Edit the image placeholder in deploy/kubernetes/deployment.yaml to the compatible first-party image before applying.

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## Existing deployments

Use Node.js 22 and Docker Compose to stage the shipped legacy configuration. The original env and data directory must exist. Run with the old interpolation overrides; the converter uses Compose's effective settings, not a hand-written dotenv parser. It writes private .migration/ (700, files 600), preserves full driver strings and original key bytes, refuses invalid keys and existing output, and never starts containers or writes the store. Use distributed instead of standalone for the original distributed profile.

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

Before cutover, stop old workers, drain approvals, reconcile uncertain outcomes, back up original data and all keys, and privately compare settings against the actual deployment. The staged Compose binds loopback and hides PostgreSQL/Redis ports; review external routing and metrics. Redis's old in-memory state is not transferred, and DML approval storage is not switched automatically. Preserve original PostgreSQL database/user/password and bind mount. Existing bootstrap declarations can reactivate managed keys; review before starting. Never run both old and new writers or delete the original data.

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

The converter covers the shipped legacy Compose mappings, not custom files, live overrides, additional ring entries or external secret providers. CI proves a persisted-store configuration cutover using the same compatible image, not arbitrary historical version/schema upgrades. Follow the release-specific upgrade guide and verify access before reopening traffic.
