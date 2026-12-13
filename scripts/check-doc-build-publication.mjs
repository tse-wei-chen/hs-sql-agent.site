import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const manifest = await readFile(
  new URL("../src/data/productRelease.ts", import.meta.url),
  "utf8"
);
const status = manifest.match(/releaseStatus:\s*"([^"]+)"/)?.[1];
const preview = process.env.HSSQLAGENT_DOCS_PREVIEW === "1";

if (status === "candidate" && preview) {
  process.stdout.write("Explicit candidate preview build; not for production.\n");
} else {
  execFileSync("node", ["scripts/check-content-source-truth.mjs", "--published"], {
    stdio: "inherit",
  });
  execFileSync("node", ["scripts/check-doc-v3-baseline.mjs"], {
    stdio: "inherit",
  });
}
