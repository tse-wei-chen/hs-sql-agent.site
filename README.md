# hs-sql-agent.site

Official product website and documentation for [hs-sql-agent](https://github.com/tse-wei-chen/hs-sql-agent).

The site is built with Astro and is intentionally static/SEO-first. It combines a product landing experience, search-oriented database/feature/integration pages, and the canonical technical documentation that replaces the old GitHub Wiki structure.

## Local development

Requires Node.js 22.12+ and pnpm.

```bash
pnpm install
pnpm dev
```

Validation and production build:

```bash
pnpm run content:check
pnpm run lint
pnpm run build
```

The normal build requires the published manifest and matching release tag; candidate builds require the explicit `HSSQLAGENT_DOCS_PREVIEW=1` opt-in. Never configure this preview variable for Cloudflare production. Both builds run `astro check`, generate the static site, and build the Pagefind search index. `content:check` independently verifies current content against the pinned product release manifest.

## Branch and release workflow

The documentation site follows the same **development-first** workflow as the [main hs-sql-agent repository](https://github.com/tse-wei-chen/hs-sql-agent):

- **`develop`** is the integration branch for unreleased site and product-documentation changes. Open feature, fix, localization, and documentation PRs against `develop`; do not target `main`.
- **`main`** is the **published production branch**. Cloudflare production deployment is coupled to changes on `main`; merging a PR there can immediately publish the site.
- **Release only:** After verifying the intended product release and content-source mapping, explicitly open a release PR from `develop` to `main`. Review the site diff and deployment impact before merging. Never auto-merge `develop` into `main`.
- **Emergency hotfix:** Use a reviewed `hotfix/*` PR against `main` only to restore or repair an already-published site, and carry that fix back into `develop` if applicable.

CI validates pull requests targeting `develop` or `main`, pushes to `main`, and manual runs. A branch-policy job rejects ordinary feature PRs targeting `main`. The GitHub PR base must still be checked before clicking Merge, and Cloudflare's production branch should remain explicitly configured to `main`.

## Information architecture

The default English locale is completely unprefixed. Non-default locales remain locale-prefixed:

```text
/                                  -> English homepage
/features/*                        -> English product pages
/databases/*                       -> English database pages
/integrations/*                    -> English integration pages
/docs/*                            -> English documentation
/docs/<version>/*                  -> versioned English documentation
/search                            -> English search

/zh-hant/*                         -> Traditional Chinese
/zh-hans/*                         -> Simplified Chinese
/ja/*                              -> Japanese
/ko/*                              -> Korean
/fr/*                              -> French
/de/*                              -> German
```

Legacy `/en` and `/en/*` URLs are permanently redirected with HTTP 308 to the equivalent unprefixed route. Astro uses `prefixDefaultLocale: false`, so generated links, canonicals, sitemap entries, and `hreflang="en"` targets all use the unprefixed English URLs. The root `/` is also the `x-default` homepage.

A user who explicitly selects another locale gets a host-only `preferred-locale` cookie (`Path=/`, one-year lifetime, `SameSite=Lax`, and `Secure` on HTTPS). Cloudflare Single Redirect rules may use that cookie to send returning visits to `/` to the chosen non-default locale with a temporary 307; no Worker or browser-side locale store is required. Do not create an English preference redirect rule: an unmatched root request naturally serves English.

### Product / SEO pages

Product pages are Astro UI, not content-collection documents. Core English/Traditional Chinese definitions live in `src/data/marketing.ts` and the dedicated ASP.NET Core definition, while additional localized detail copy lives under `src/data/marketingLocales/`. `src/data/marketingCatalog.ts` resolves the unified seven-locale page catalog used by routes and locale switching.

This keeps landing/product pages free to use purpose-built components, visuals, and animation without pretending marketing copy is technical source authority.

### Documentation

Canonical technical documentation is MDX-first and lives under:

```text
src/content/<locale>/docs/<version>/**/*.mdx
```

Most prose still uses ordinary Markdown syntax. Reusable documentation UI such as cards, callouts, steps, flows, badges, and reference-table surfaces comes from:

```text
src/components/docs/mdx/
```

Use those shared components instead of embedding one-off page-specific HTML/JSX whenever a reusable documentation pattern exists.

The retained documentation baseline is **3.0.0**. The **3.1.0** overlays document release-specific SQL, security and MCP key changes. **3.2.0** is pinned to the immutable v3.2.0 product tag commit; it inherits 3.1.0 and overlays changed pages across all seven locales. The production branch must not promote a candidate. Before an owner-reviewed release PR, verify the product tag, pin the actual tagged commit, update the API artifact provenance and mark the manifest `published`. `pnpm run content:release` and `pnpm run deploy` enforce the publication check. **3.3.0** inherits 3.2.0 and updates SQL support, upgrade guidance and Management API provenance in all seven locales.

The public routes deliberately separate stable latest URLs from immutable version URLs:

```text
/docs/*                          -> current English documentation set
/docs/3.0.0/*                    -> fixed English 3.0.0 documentation set
/<locale>/docs/*                 -> current non-default locale set
/<locale>/docs/3.0.0/*           -> fixed non-default locale set
```

When the current version advances, `/docs/*` moves to the new effective set while `/docs/3.0.0/*` remains fixed. Retired 2.x documentation URLs permanently redirect to the matching current slug.

The documentation is organized by product responsibility rather than by historical GitHub Wiki page names:

- Getting Started
- MCP
- SQL Compiler
- Administration
- Integration
- Operations
- Security
- Development
- Reference

See [`CONTENT_MIGRATION.md`](./CONTENT_MIGRATION.md) for migration/versioning rules and [`CONTENT_SOURCES.md`](./CONTENT_SOURCES.md) for product source-of-truth rules.

## i18n content model

Locale and source version are structural and come from the content path. Do **not** add `locale` or `version` to frontmatter.

Translations intentionally share the same slug inside the same version:

```text
src/content/en/docs/3.0.0/sql-compiler/safe-dml.mdx
src/content/zh-hant/docs/3.0.0/sql-compiler/safe-dml.mdx
```

which is available through both the current alias and immutable version route while 3.0.0 is current:

```text
/docs/sql-compiler/safe-dml
/docs/3.0.0/sql-compiler/safe-dml

/zh-hant/docs/sql-compiler/safe-dml
/zh-hant/docs/3.0.0/sql-compiler/safe-dml
```

Language switching preserves the selected documentation version. If a translation does not exist, the user falls back to the target-language index for that version instead of a 404.

## Documentation design system

The docs use an MDX-first design system inspired by modern developer-documentation sites while keeping content source readable and reviewable.

A page may use shared components when the content benefits from stronger visual structure:

- `CardGrid` / `DocCard` for choices, hubs, and next steps
- `Callout` for warnings, constraints, and operational notes
- `Steps` / `Step` for procedures
- `Flow` for execution paths and architecture sequences
- `Badge` for compact status/type labels
- theme-provided table, list, code, hero, navigation, and SVG enhancements

Not every paragraph needs a component. Prefer normal Markdown prose for explanation and use MDX components where they materially improve scanning, comprehension, or interaction.

Animations are progressive enhancement: content remains usable without JavaScript and `prefers-reduced-motion` disables motion-heavy effects.

## Search

Pagefind indexes static output. Search pages carry locale and documentation-version metadata so a docs-scoped search can stay within the active language and effective version rather than mixing historical/current results.

## SEO

The site generates static pages with:

- canonical URLs
- locale `hreflang` and `x-default`
- sitemap and robots.txt
- Open Graph / X metadata
- branded dynamic OG image
- structured data for docs and marketing pages
- Pagefind search
- internal links between the homepage, SEO landing pages, and technical docs

The current version's immutable `/docs/<version>/*` routes canonicalize to the stable `/docs/*` aliases to avoid duplicate indexing. Once a version becomes historical, its fixed routes become the canonical historical URLs.

Before publishing, ensure the configured `site.url` matches the real production domain because canonical, sitemap, OG, and hreflang URLs depend on it.

## GitHub Actions

Quality runs ESLint and checks documentation version neutrality. It checks SVG animations when the visual component, layout, associated styles or checker changes, and on manual runs. Run `pnpm run format:check` locally for Prettier feedback. Build verifies product sources and historical documentation before generating the site and checking SEO. Only candidate previews outside production may skip the published-tag requirement.

The source-of-truth validation is intentionally read-only: CI may reject stale or untraceable content, but it does not rewrite documentation or push commits back to a branch.

## Source truth and attribution

Product and technical claims must be verified against the matching immutable hs-sql-agent release tag. Product `main`, historical Wiki content, previous website copy, and another translation are not authorities for a versioned runtime contract.

The current release mapping and source hierarchy are documented in [`CONTENT_SOURCES.md`](./CONTENT_SOURCES.md).

This site started from AstroPaper and retains the upstream MIT license attribution for derived portions. See [`LICENSE`](./LICENSE).
