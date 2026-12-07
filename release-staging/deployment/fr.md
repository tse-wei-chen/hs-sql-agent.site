# Configuration et déploiement

> Documentation de développement non publiée. Construisez l’image à partir du code contenant les nouveaux modèles de déploiement. Ces instructions ne s’appliquent pas aux images déjà publiées. N’initialisez jamais de nouveau une base d’administration existante.

## Nouvelle installation

Le mode autonome utilise SQLite et des services de coordination locaux au processus. L’initialisation crée appsettings.json et .env (permissions 600), qui contient cinq secrets indépendants de signature et de protection. Modifiez le JSON avant de démarrer, puis terminez la configuration initiale sur http://localhost:8080. Le port hôte est limité à la boucle locale.

```bash
bash scripts/init-env.sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

Le mode distribué utilise PostgreSQL et un seul primaire Redis. Il crée appsettings.distributed.json et .env.distributed (six secrets, dont le mot de passe PostgreSQL). Les six fonctions Redis, y compris DmlApprovalStore, sont sélectionnées explicitement. PostgreSQL et Redis disposent d’un stockage persistant sans port publié sur l’hôte. Redis n’a pas de mot de passe par défaut sur son réseau isolé ; configurez l’authentification et TLS sur les réseaux externes ou partagés. Il s’agit d’un exemple sur un seul hôte, sans garantie de haute disponibilité ni de plusieurs répliques. Ne lancez pas les deux modes simultanément.

```bash
bash scripts/init-env.sh --distributed
docker compose --env-file .env.distributed -f docker-compose.distributed.yml -f docker-compose.build.yml up -d --build
```

La démonstration utilise le port 8081, une base d’administration distincte et une base d’exemple en lecture seule. Elle ne génère pas automatiquement de clé MCP.

```bash
bash scripts/init-demo.sh
docker compose -f docker-compose.demo.yml up -d --build
```

Avant l’accès externe, configurez AllowedHosts, Mcp.PublicEndpoint (avec /mcp), PasswordReset.BaseUrl, TLS et le proxy/routage de confiance ; n’exposez pas l’inscription initiale. Utilisez un compte cible à privilèges minimaux. Pour une image publiée compatible, définissez HSSQLAGENT_IMAGE et omettez le fichier de construction supplémentaire.

## Paramètres et secrets

Placez les paramètres ordinaires dans JSON, l’infrastructure dans Compose et les secrets dans un fournisseur de configuration protégé. Le $schema généré référence deploy/appsettings.schema.json pour la saisie assistée et la vérification des types ; il ne valide ni la configuration effective fusionnée, ni les références, ni l’accès aux connexions.

Définissez une connexion dans Connections et référencez-la par son nom. Ne mélangez pas une référence nommée et les anciens Provider/ConnectionString pour une même fonction. Pour PostgreSQL/Redis, injectez le mot de passe séparément ou injectez la chaîne de connexion native complète, jamais les deux mots de passe. SQLite ne prend pas en charge le mot de passe séparé. Partager une définition Redis n’active pas les autres fonctions et ne garantit pas un pool de connexions commun.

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

Les valeurs vides ci-dessous illustrent les champs et ne sont pas des secrets utilisables. Pour une nouvelle installation, les identifiants des trousseaux JSON sont db-1 et dml-1.

```dotenv
Connections__admin__Password=
Connections__redis-main__Password=
```

Priorité croissante de la configuration autonome : JSON de base, JSON propre à l’environnement, secrets utilisateur de développement, fichiers montés dans /run/secrets, variables d’environnement, arguments de ligne de commande. Utilisez les noms à doubles tirets bas pour les fichiers et variables de secrets. Les hôtes intégrés gèrent leurs propres fournisseurs et n’ajoutent pas automatiquement les fichiers de secrets ou les points de contrôle du service autonome. Redémarrez après toute modification.

## Ressources Bootstrap nommées

Le nom est le BootstrapId enregistré, pas le libellé affiché. Il commence par une lettre ASCII minuscule, contient des minuscules, des chiffres et éventuellement des tirets ou tirets bas simples, avec un maximum de 100 caractères. Les identifiants de clés MCP sont uniques globalement. Ne renommez pas les identifiants existants et ne déplacez pas une clé vers une autre base. Le mélange des formats nommés et indexés est refusé ; conservez les anciens identifiants incompatibles sous forme indexée. Supprimer une déclaration ne supprime pas la ressource. Une nouvelle clé exige un secret explicite. Sans autorisation déclarée, une nouvelle clé reçoit les quatre outils de lecture seule ; une clé existante conserve ses droits, y compris les anciens jokers. Le DML doit être accordé explicitement.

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

## Protection des clés

Générez trois clés aléatoires indépendantes de 32 octets encodées en Base64 : pour les mots de passe de bases, les charges DML et l’empreinte. Les secrets de signature HMAC et JWT sont également indépendants et comportent au moins 32 octets UTF-8. Conservez les identifiants, toutes les anciennes clés et les secrets de signature lors du changement de format. Ne régénérez pas les clés sur des données existantes. La ressaisie des mots de passe concerne uniquement une migration historique distincte et incompatible du chiffrement.

```dotenv
McpKeySettings__HmacSecretKey=
JwtSettings__SecretKey=
SecretProtection__DatabasePasswords__Keys__db-1=
SecretProtection__DmlPayloads__Keys__dml-1=
SecretProtection__DmlFingerprintKey=
```

## Validation et diagnostic

Après avoir préparé l’image compatible, lancez config validate avant le démarrage. La commande utilise l’enregistrement Hosting normal et vérifie les paramètres sélectionnés, le webhook et la syntaxe des connexions sans contacter les dépendances, migrer ni provisionner. Après le démarrage, config doctor exécute SELECT 1 sur la base d’administration et PING sur chaque connexion Redis distincte. Un fichier SQLite absent entraîne un échec, sans création. Codes de sortie : 0 réussite, 1 échec, 2 usage incorrect. Ces contrôles ne garantissent ni le schéma complet, ni le SQL cible, les résultats d’approbation, SMTP, OIDC ou le routage public. En mode distribué, réutilisez les options Compose du démarrage.

```bash
docker compose run --rm --no-deps hs-sql-agent config validate
docker compose exec hs-sql-agent dotnet ToolBox.dll config doctor
```

## Cycle de vie et Kubernetes

GET /health/live renvoie 200 tant que HTTP répond, indépendamment des dépendances. GET /health/ready renvoie 200 après vérification de la base d’administration initialisée et de Redis ; sinon 503, y compris lorsque le résultat expire ou pendant l’arrêt. Les contrôles en arrière-plan ont lieu toutes les 10 secondes et expirent après 25 secondes, sans connexion par requête HTTP. Ils ne garantissent pas l’accès aux bases cibles. L’hôte dispose de 45 secondes pour s’arrêter, Compose/Kubernetes de 60 secondes. Avant maintenance, arrêtez les nouveaux travaux, résolvez les approbations et les résultats incertains. L’arrêt contrôlé ne garantit pas la fin de toutes les mutations, sessions ou métriques.

Le modèle Kubernetes utilise une réplique, Recreate, PVC, ConfigMap, secrets montés en lecture seule, UID/GID 1654, système racine en lecture seule et sondes natives. Vérifiez les permissions CSI, TLS/Ingress, RBAC et le chiffrement des Secrets. Épinglez une image GHCR officielle compatible (empreinte recommandée) ; le contrôle du registre ne vérifie pas la signature de l’image. Initialisez uniquement une nouvelle base et gardez localhost dans AllowedHosts pour les sondes. Ne multipliez pas les répliques et n’effectuez pas de mise à jour progressive sans validation indépendante de la migration et du routage des sessions. Redémarrez après modification et sauvegardez ensemble le PVC et les clés. La CI valide le rendu des manifestes et un environnement Docker restreint équivalent, pas un cluster Kubernetes réel.

```bash
bash scripts/init-env.sh
kubectl create configmap hs-sql-agent-config --from-file=appsettings.json=appsettings.json
kubectl create secret generic hs-sql-agent-secrets --from-env-file=.env
```

Remplacez l’image temporaire dans deploy/kubernetes/deployment.yaml par l’image officielle compatible avant application.

```bash
kubectl apply -k deploy/kubernetes
kubectl rollout status deployment/hs-sql-agent
kubectl port-forward service/hs-sql-agent 8080:8080
```

## Migration des déploiements existants

Node.js 22 et Docker Compose sont nécessaires. Conservez le fichier env et le répertoire de données d’origine, avec les mêmes substitutions que l’ancien déploiement. L’outil utilise la configuration résolue par Compose et crée .migration/ privé (répertoire 700, fichiers 600). Il préserve les chaînes natives et les octets des secrets, refuse les clés invalides et l’écrasement, sans démarrer de conteneur ni écrire dans la base. Utilisez distributed pour l’ancien mode distribué.

```bash
node scripts/migrate-deployment.mjs standalone /path/to/old-deployment /path/to/old-deployment/.env hs-sql-agent:local
```

Avant le basculement, arrêtez les anciens processus, résolvez les approbations et les résultats incertains, sauvegardez les données et toutes les clés, puis comparez les paramètres en privé. Le nouveau Compose se limite à la boucle locale et ne publie pas les ports PostgreSQL/Redis ; vérifiez le routage externe et les métriques. L’ancien état Redis en mémoire n’est pas transféré et le stockage des approbations ne change pas automatiquement. Conservez la base, l’utilisateur, le mot de passe et le montage PostgreSQL d’origine. Les déclarations Bootstrap existantes peuvent réactiver des clés gérées : vérifiez-les. Ne lancez pas simultanément les anciens et nouveaux processus d’écriture et ne supprimez pas les données d’origine.

```bash
cd /path/to/old-deployment
docker compose -f .migration/compose.json run --rm --no-deps hs-sql-agent config validate
docker compose -f .migration/compose.json up -d --wait
docker compose -f .migration/compose.json exec hs-sql-agent dotnet ToolBox.dll config doctor
```

L’outil couvre les anciens modèles Compose fournis, pas les fichiers personnalisés, surcharges en cours d’exécution, clés supplémentaires ou fournisseurs externes. La CI vérifie un changement de configuration avec une même image compatible et une base persistante, pas une mise à niveau arbitraire de versions ou de schémas historiques. Suivez le guide propre à la version et vérifiez les accès avant de rétablir le trafic.
