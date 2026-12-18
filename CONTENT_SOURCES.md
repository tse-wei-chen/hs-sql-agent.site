# Content sources of truth

## 3.3.0 release

Tag v3.3.0 resolves to `f16cae2a847472b9eb34ee981ffa650f2abcde64`. Tests run 50058097724, Management artifact 17116729484, has the same SHA-256 as 3.2.0 below. Both references reuse the same compressed bytes. Compiler package versions now come from backend/Directory.Packages.props.

## 3.2.0 release source and publication gate

The published product tag v3.2.0 resolves to `2a67ddc10622eed5a0d46390a3a52e879fa7ac62`. The tag contains 11 additional commits relative to the original documentation candidate. Reviewed the changed file set (including Redis rate-limiter connection isolation, DDL decision policy, container build and dependencies). The full Admin OpenAPI is build-only; the Management artifact from release commit Tests run 49130676876 / artifact 16682449783 is byte-identical to the earlier candidate artifact (SHA-256 a1cc40d80dafe1060f165553ffd3957c30a6bcae68200e87ac1d5f258fdd433a) and is preserved byte-for-byte in compressed form. Website production promotion is a separate reviewed operation. It contains 37 paths and 44 operations; the browser reference excludes machine clone because runtime denies it and documents bounded delegation rather than stale exporter text. Missing response models remain unspecified.

The seven locale overlays cover named configuration, quick start, deployment, distributed deployment, upgrade, scoped Management authority, MCP lifecycle, credential destination/TLS, mounted Hosting, browser identity/DP, temporal SQL and API reference/contracts. Product source files are pinned in the manifest. No DDL selectable grant, universal TLS proof, Redis HA, automatic legacy key conversion or publication claim is made.

## Historical 3.1.0 release source

Published tag v3.1.0 resolves to `c077f5703f2c0c8e6446a6e6017f3d375523976b`. The seven locale overlays include SQL support, Safe DML, default MCP grants and bounded native Query/admission evidence. The 16-statement transaction already existed in 3.0.0; bounded SQLite source insert in atomic DML is verified against 3.1.0. Historical 3.0.0 sources are retained.

## Historical 3.0.0 source audit

The published **hs-sql-agent v3.0.0** historical baseline was pinned to immutable product commit `c40681699e4b3172c843dd567c5aee21f2f2afad`; its original documentation overlay inherited from `2.0.6`; the archived v2 source chain has since been materialized into the standalone 3.0.0 baseline. This paragraph describes historical release provenance, not the current 3.1.0 candidate manifest.

The historical 3.0.0 audit below captures its original release preparation. The historical release sources and separate website promotion gate are stated above.

## Audit: 2.0.6 → 3.0.0

| Changed surface | Authoritative product source |
| --- | --- |
| Independent encryption rings, fingerprint secret, password re-entry, bootstrap keys, rotation and ExtraSettings | `docs/secret-protection-upgrade.md`, runtime options, crypto implementation and tests |
| Atomic approval promotion, Redis/versioned resume envelopes, drain gate and one-way migrations | `docs/v3-migration.md`, approval contracts and SQLite/PostgreSQL migration tests |
| Unknown commit/rollback results, target readiness and witness proof | `docs/dml-target-execution-fence.md`, `docs/v3-target-fence-cutover.md`, coordinator/provider tests |
| Schema snapshots, type proof, iterative traversal and resource limits | `docs/sqlcore-quality-gates.md`, SqlCore lexer/binder/resource budget and tests |
| Modular registration consistency and required protection options | Server and Hosting READMEs plus integration tests |

Originally, only pages changed by 3.0.0 existed in its overlay; unchanged pages were inherited from 2.0.6. Those inherited pages now live directly in the complete 3.0.0 baseline without semantic edits. The 3.1.0 documentation set inherits 3.0.0 and now has **four release-verified overlays per locale** (28 files). Marketing and `llms.txt` describe the latest documented product. Version-to-version prose belongs in upgrade pages.

## Claim policy

Code and tests at the pinned release source take priority over prose. Do not infer unlimited SQL depth, automatic schema freshness, fleet-wide fencing, safe retries after unknown outcomes, or automatic legacy decryption. Envelope version compatibility does not imply ciphertext compatibility.

The historical embedded Admin API reference remains a 2.0.6 preview snapshot, not a newly generated 3.0.0 contract. Do not relabel its schema provenance. Regenerate from the released product before claiming current exhaustive API coverage.

## Localization

New technical sections, upgrade guides, metadata and reference notices are localized in Traditional Chinese, Simplified Chinese, Japanese, Korean, French and German from the verified English semantics. Existing translated bodies are preserved. API names, configuration keys, protocol names and code remain unchanged. New documentation links use the matching locale.

## Validation

Run `pnpm run content:check` against the pinned immutable source, `pnpm run content:version-neutral`, `pnpm run visual:check`, and `pnpm run build`. Format changed files. The source check resolves every path in `productRelease.sources` and validates release identity against `backend/Directory.Build.props`.
