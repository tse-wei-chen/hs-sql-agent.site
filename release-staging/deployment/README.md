# Unreleased deployment documentation

The currently published product is v3.1.0, whose tag resolves to c077f5703f2c0c8e6446a6e6017f3d375523976b. The deployment changes were merged later into develop. These seven guides are intentionally outside src/content: they are not published as instructions for v3.1.0 and do not change productRelease.ts, stable URLs or the retained v3.0.0 baseline.

## Source authority

The reviewed implementation is pinned to f17d8a40186d944da04f9972b4f25d56b487eb0e:

- [Deployment guide](https://github.com/tse-wei-chen/hs-sql-agent/blob/f17d8a40186d944da04f9972b4f25d56b487eb0e/deploy/README.md)
- [Configuration schema](https://github.com/tse-wei-chen/hs-sql-agent/blob/f17d8a40186d944da04f9972b4f25d56b487eb0e/deploy/appsettings.schema.json)
- [Hosting configuration](https://github.com/tse-wei-chen/hs-sql-agent/blob/f17d8a40186d944da04f9972b4f25d56b487eb0e/backend/src/Modules/HsSqlAgent.Hosting/README.md)
- [Kubernetes reference](https://github.com/tse-wei-chen/hs-sql-agent/blob/f17d8a40186d944da04f9972b4f25d56b487eb0e/deploy/kubernetes/README.md)
- [Migration tool](https://github.com/tse-wei-chen/hs-sql-agent/blob/f17d8a40186d944da04f9972b4f25d56b487eb0e/scripts/migrate-deployment.mjs)
- [Persisted-store cutover tests](https://github.com/tse-wei-chen/hs-sql-agent/blob/f17d8a40186d944da04f9972b4f25d56b487eb0e/scripts/test-deployment-migration.sh)

## Release handoff

Once the product release is explicitly selected and a compatible immutable source and image are available, use these localized guides to update the corresponding quick-start, configuration, deployment, distributed-deployment and upgrade-guide overlays for that release. Keep the current published version as its own baseline/inheritance ancestor. Reconcile the historical encryption and approval migration instructions rather than deleting them. Update productRelease and the version-lineage/baseline checks together; do not substitute the old release tag for the new code. Verify commands against the final release and run the site's complete CI before publishing. No version number is assigned by this staging change.
