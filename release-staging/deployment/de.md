# Konfiguration und Bereitstellung

> Noch nicht veröffentlichte Entwicklungsdokumentation. Erstellen Sie das kompatible Image aus dem Quellstand mit den neuen Bereitstellungsvorlagen. Verwenden Sie diese Anleitung nicht mit bereits veröffentlichten älteren Images. Initialisieren Sie keinen bestehenden Verwaltungsspeicher neu.

## Neuinstallation

Die Einzelinstanz verwendet SQLite und prozesslokale Koordination. Die Initialisierung erstellt appsettings.json und .env (Berechtigung 600) mit fünf unabhängigen Signatur- und Schutzschlüsseln. Bearbeiten Sie JSON vor dem Start und schließen Sie die Ersteinrichtung unter http://localhost:8080 ab. Der Host-Port ist standardmäßig nur an die Loopback-Schnittstelle gebunden.

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

Die verteilte Konfiguration nutzt PostgreSQL und einen einzelnen Redis-Primärknoten. Sie erzeugt appsettings.distributed.json und .env.distributed (sechs Geheimnisse einschließlich PostgreSQL-Passwort). Alle sechs Redis-Funktionen einschließlich DmlApprovalStore werden ausdrücklich ausgewählt. PostgreSQL und Redis speichern Daten persistent und veröffentlichen keine Host-Ports. Redis hat im isolierten Netzwerk standardmäßig kein Passwort; konfigurieren Sie Authentifizierung und TLS für externe oder gemeinsame Netzwerke. Dies ist eine Einzelhost-Referenz, keine Hochverfügbarkeits- oder Mehrreplikatgarantie. Starten Sie beide Varianten nicht gleichzeitig.

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

Die isolierte Demo nutzt Port 8081, eine eigene Verwaltungsdatenbank und eine schreibgeschützte Beispieldatenbank. Sie stellt keine MCP-Schlüssel automatisch aus.

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

Konfigurieren Sie vor externem Zugriff AllowedHosts, Mcp.PublicEndpoint (mit /mcp), PasswordReset.BaseUrl, TLS und vertrauenswürdiges Proxy-/Port-Routing; veröffentlichen Sie nicht die Erstregistrierung. Verwenden Sie ein minimal berechtigtes Ziel-DB-Konto. Für ein kompatibles veröffentlichtes Image setzen Sie HSSQLAGENT_IMAGE und lassen die Build-Overlay-Datei weg.

## Einstellungen und Geheimnisse

Normale Einstellungen gehören in JSON, Infrastruktur in Compose und Geheimnisse in geschützte Konfigurationsanbieter. Das erzeugte $schema verweist auf deploy/appsettings.schema.json für Editor-Vervollständigung und Typprüfung. Es prüft weder die zusammengeführte Konfiguration noch Referenzen oder tatsächlichen Verbindungszugriff.

Definieren Sie eine Verbindung unter Connections und referenzieren Sie ihren Namen. Benannte Referenzen dürfen nicht mit alten Provider-/ConnectionString-Einstellungen derselben Funktion gemischt werden. Für PostgreSQL/Redis verwenden Sie ein separates Passwort oder die vollständige native Verbindungszeichenfolge, nicht beide Passwortquellen. SQLite unterstützt kein separates Passwort. Eine gemeinsame Redis-Definition aktiviert keine weiteren Funktionen und garantiert keinen gemeinsamen Verbindungspool.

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

Leere Werte unten zeigen nur die Feldnamen und sind keine verwendbaren Schlüssel. Die JSON-Schlüsselring-IDs einer Neuinstallation sind db-1 und dml-1.

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

Aufsteigende Priorität des eigenständigen Dienstes: Basis-JSON, umgebungsspezifisches JSON, Entwicklungs-User-Secrets, Dateien unter /run/secrets, Umgebungsvariablen, Befehlszeilenargumente. Verwenden Sie doppelte Unterstriche in Schlüsselnamen für Geheimnisdateien und Umgebungsvariablen. Eingebettete Hosts verwalten ihre Konfigurationsanbieter selbst und erhalten weder die Geheimnisdateien noch die Lebenszyklus-Endpunkte automatisch. Starten Sie nach Änderungen neu.

## Benannte Bootstrap-Ressourcen

Der Ressourcenname ist die gespeicherte BootstrapId, nicht der Anzeigename. Er beginnt mit einem ASCII-Kleinbuchstaben, enthält Kleinbuchstaben, Ziffern und optional einzelne Binde- oder Unterstriche und ist maximal 100 Zeichen lang. MCP-Schlüssel-IDs sind global eindeutig. Benennen Sie bestehende IDs nicht um und verschieben Sie keine Schlüssel zwischen Datenbanken. Gemischte benannte und indizierte Formate werden abgelehnt; inkompatible alte IDs bleiben indiziert. Das Entfernen einer Deklaration löscht keine vorhandene Ressource. Neue Schlüssel benötigen ein explizites Geheimnis. Ohne Rechteangabe erhalten neue Schlüssel vier Nur-Lese-Werkzeuge; bestehende Schlüssel behalten ihre Rechte einschließlich alter Wildcards. DML muss ausdrücklich freigegeben werden.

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

## Schlüsselschutz

Erzeugen Sie drei unabhängige zufällige Base64-Schlüssel mit je 32 Byte für Datenbankpasswörter, DML-Nutzdaten und Fingerabdrücke. HMAC- und JWT-Signaturschlüssel müssen ebenfalls unabhängig sein und mindestens 32 UTF-8-Byte umfassen. Bewahren Sie beim Formatwechsel alle bisherigen Schlüssel-IDs, alten Schlüsselringeinträge und Signaturschlüssel. Erzeugen Sie keine neuen Schlüssel über vorhandenen Daten. Datenbankpasswörter müssen nur bei einer separaten inkompatiblen historischen Verschlüsselungsmigration neu eingegeben werden.

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## Konfigurationsprüfung und Diagnose

Führen Sie config validate vor dem Start mit dem kompatiblen Image aus. Die normale Hosting-Registrierung prüft ausgewählte Einstellungen, Webhook-Optionen und Verbindungssyntax, ohne Abhängigkeiten zu kontaktieren, Migrationen oder Provisionierung auszuführen. Nach dem Start prüft config doctor SELECT 1 im Verwaltungsspeicher und PING je unterschiedlicher Redis-Verbindung. Fehlt die SQLite-Datei, schlägt die Diagnose fehl und legt sie nicht an. Exitcodes: 0 erfolgreich, 1 fehlgeschlagen, 2 falscher Aufruf. Die Prüfungen garantieren weder vollständige Schemakompatibilität noch Ziel-SQL, Freigabeergebnisse, SMTP, OIDC oder öffentliche Routen. Verwenden Sie verteilt dieselben Compose-Optionen wie beim Start.

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## Lebenszyklus und Kubernetes

GET /health/live liefert 200, solange HTTP antwortet, unabhängig von Abhängigkeiten. GET /health/ready liefert 200 nach erfolgreicher Prüfung des initialisierten Verwaltungsspeichers und ausgewählter Redis-Verbindungen, sonst 503, auch bei abgelaufener Prüfung und beim Herunterfahren. Prüfungen laufen alle 10 Sekunden im Hintergrund und verfallen nach 25 Sekunden; HTTP-Anfragen öffnen keine eigenen Verbindungen. Zugriff auf Zieldatenbanken wird nicht garantiert. Der Host hat 45 Sekunden zum Herunterfahren, Compose/Kubernetes 60 Sekunden. Stoppen Sie neue Arbeit vor Wartung, klären Sie offene Freigaben und ungewisse Ausführungsergebnisse. Ein kontrollierter Stopp garantiert nicht den Abschluss aller DML-Vorgänge, Sitzungen oder Metriken.

Die Kubernetes-Referenz nutzt eine Replik, Recreate, PVC, ConfigMap, schreibgeschützt eingehängte Secrets, UID/GID 1654, schreibgeschütztes Root-Dateisystem und native Probes. Prüfen Sie CSI-Berechtigungen, TLS/Ingress, RBAC und Secret-Verschlüsselung. Fixieren Sie ein kompatibles offizielles GHCR-Image (Digest bevorzugt); Registry-Prüfung ist keine Image-Signaturprüfung. Initialisieren Sie nur neue Datenbanken und behalten Sie localhost in AllowedHosts für die Probes. Ohne separat geprüfte Migration und Sitzungsweiterleitung dürfen Sie nicht skalieren oder rollierend aktualisieren. Nach Änderungen neu starten; PVC und Schlüssel gemeinsam sichern. CI prüft Manifest-Rendering und äquivalent eingeschränkte Docker-Ausführung, keinen echten Kubernetes-Cluster.

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

Ersetzen Sie den Image-Platzhalter in deploy/kubernetes/deployment.yaml vor dem Anwenden durch das kompatible offizielle Image.

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## Bestehende Bereitstellungen migrieren

Node.js 22 und Docker Compose sind erforderlich. Ursprüngliche env-Datei und Datenverzeichnis müssen vorhanden sein; verwenden Sie dieselben Variablensubstitutionen wie zuvor. Das Werkzeug nutzt die von Compose aufgelöste Konfiguration und schreibt ein privates .migration/ (Verzeichnis 700, Dateien 600). Vollständige native Verbindungszeichenfolgen und Geheimnisbytes bleiben erhalten. Ungültige Schlüssel und Überschreiben werden verweigert; keine Container oder Datenbankschreibvorgänge werden gestartet. Für eine alte verteilte Konfiguration verwenden Sie distributed.

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

Stoppen Sie vor der Umschaltung alte Worker, klären Sie offene Freigaben und ungewisse Ergebnisse, sichern Sie Daten und sämtliche Schlüssel und vergleichen Sie die tatsächliche Konfiguration vertraulich. Neues Compose bindet nur Loopback und veröffentlicht keine PostgreSQL-/Redis-Ports; überprüfen Sie externe Routen und Metriken. Alter Redis-Arbeitsspeicherzustand wird nicht übertragen, der Freigabespeicher nicht automatisch gewechselt. Bewahren Sie PostgreSQL-Datenbank, Benutzer, Passwort und Mount-Pfad. Bestehende Bootstrap-Deklarationen können verwaltete Schlüssel erneut aktivieren; prüfen Sie diese. Betreiben Sie nie alte und neue Schreibprozesse gleichzeitig und löschen Sie keine Originaldaten.

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

Das Werkzeug deckt mitgelieferte alte Compose-Zuordnungen ab, keine benutzerdefinierten Dateien, Laufzeitüberschreibungen, weiteren Schlüsselringeinträge oder externen Geheimnisanbieter. CI prüft den Konfigurationswechsel mit demselben kompatiblen Image und persistentem Speicher, nicht beliebige historische Versions- oder Schema-Upgrades. Befolgen Sie die releasespezifische Upgrade-Anleitung und prüfen Sie Zugriffe vor Wiederaufnahme des Verkehrs.
