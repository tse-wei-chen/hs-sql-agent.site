import { readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = "src/content";
const locales = ["en", "zh-hant", "zh-hans", "ja", "ko", "fr", "de"];
const baselineVersion = "3.0.0";
const releaseVersion = "3.1.0";
const expectedReleaseOverlays = [
  "sql-compiler/safe-dml.mdx",
  "sql-compiler/sql-support.mdx",
  "administration/mcp-keys.mdx",
  "security/overview.mdx",
];

async function listDocs(dir) {
  const paths = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      paths.push(...(await listDocs(fullPath)));
    } else if (entry.name.endsWith(".mdx")) {
      paths.push(fullPath);
    }
  }
  return paths;
}

let baseline = null;
let releaseOverlays = null;
let candidateOverlays = null;
const candidateVersion = "3.2.0";
const currentVersion = "3.3.0";
const expectedCandidateOverlays = [
  "administration/overview.mdx",
  "getting-started/quick-start.mdx",
  "operations/configuration.mdx",
  "mcp/client-onboarding.mdx",
  "mcp/tools-reference.mdx",
  "operations/deployment.mdx",
  "operations/distributed-deployment.mdx",
  "reference/upgrade-guide.mdx",
  "integration/management-api-keys.mdx",
  "administration/mcp-keys.mdx",
  "administration/database-management.mdx",
  "integration/aspnet-core.mdx",
  "security/oidc-mfa.mdx",
  "sql-compiler/sql-support.mdx",
  "reference/api-reference.mdx",
  "reference/admin-api-contracts.mdx",
];
const expectedCurrentOverlays = [
  "administration/audit.mdx",
  "administration/custom-tools.mdx",
  "administration/database-management.mdx",
  "administration/mcp-keys.mdx",
  "administration/members-roles.mdx",
  "administration/operability.mdx",
  "administration/overview.mdx",
  "administration/permissions.mdx",
  "administration/security-policies.mdx",
  "administration/semantic-metadata.mdx",
  "getting-started/introduction.mdx",
  "getting-started/quick-start.mdx",
  "mcp/client-onboarding.mdx",
  "operations/deployment.mdx",
  "reference/api-reference.mdx",
  "reference/upgrade-guide.mdx",
  "sql-compiler/sql-support.mdx",
];
for (const locale of locales) {
  const docsRoot = join(root, locale, "docs");
  const currentRoot = join(docsRoot, currentVersion);
  const current = (await listDocs(currentRoot))
    .map(path => relative(currentRoot, path).split(sep).join("/"))
    .sort();
  if (JSON.stringify(current) !== JSON.stringify(expectedCurrentOverlays)) {
    throw new Error(`${locale}: unexpected ${currentVersion} overlay set`);
  }
  const versions = (await readdir(docsRoot, { withFileTypes: true }))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
  if (
    !versions.includes(baselineVersion) ||
    versions.some(version => Number(version.split(".")[0]) < 3)
  ) {
    throw new Error(`${locale}: standalone 3.0.0 baseline required; pre-v3 sources forbidden; found ${versions.join(", ")}`);
  }

  const paths = (await listDocs(join(docsRoot, baselineVersion)))
    .map(path => relative(join(docsRoot, baselineVersion), path).split(sep).join("/"))
    .sort();

  if (paths.length !== 31) {
    throw new Error(`${locale}: expected 31 effective 3.0.0 pages, found ${paths.length}`);
  }
  if (baseline && JSON.stringify(paths) !== JSON.stringify(baseline)) {
    throw new Error(`${locale}: page slugs differ from the English 3.0.0 baseline`);
  }
  if (locale === "en") baseline = paths;

  if (!versions.includes(releaseVersion)) {
    throw new Error(`${locale}: missing ${releaseVersion} release-specific documentation overlay`);
  }
  const overlays = (await listDocs(join(docsRoot, releaseVersion)))
    .map(path => relative(join(docsRoot, releaseVersion), path).split(sep).join("/"))
    .sort();
  if (expectedReleaseOverlays.some(slug => !overlays.includes(slug))) {
    throw new Error(`${locale}: missing a verified ${releaseVersion} release-specific override`);
  }
  if (releaseOverlays && JSON.stringify(overlays) !== JSON.stringify(releaseOverlays)) {
    throw new Error(`${locale}: ${releaseVersion} overlay slugs differ from the English release set`);
  }
  if (locale === "en") releaseOverlays = overlays;
  if (!versions.includes(candidateVersion)) {
    throw new Error(`${locale}: missing ${candidateVersion} overlays`);
  }
  const candidate = (await listDocs(join(docsRoot, candidateVersion)))
    .map(path => relative(join(docsRoot, candidateVersion), path).split(sep).join("/"))
    .sort();
  if (expectedCandidateOverlays.some(slug => !candidate.includes(slug))) {
    throw new Error(`${locale}: missing required ${candidateVersion} overlay`);
  }
  if (candidateOverlays && JSON.stringify(candidate) !== JSON.stringify(candidateOverlays)) {
    throw new Error(`${locale}: ${candidateVersion} overlay slugs differ from English`);
  }
  if (locale === "en") candidateOverlays = candidate;
}

process.stdout.write("Standalone v3 baseline verified: 7 locales × 31 pages; matching v3.1.0, v3.2.0, and v3.3.0 overlays; no v2 content trees.\n");
