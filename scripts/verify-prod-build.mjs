import fs from "node:fs";
import path from "node:path";

/**
 * Read-only production build integrity check executed in `prestart`.
 * Never mutates or patches `.next` files — only verifies that a valid
 * production build exists before `next start` launches.
 */
const nextDir = path.join(process.cwd(), ".next");
const buildIdPath = path.join(nextDir, "BUILD_ID");
const routesManifestPath = path.join(nextDir, "routes-manifest.json");

function fail(reason) {
  console.error("\n[cadence] Production build verification failed:");
  console.error(`  ${reason}`);
  console.error(
    "  Please run `npm run build` first (do not run `npm run dev` between `build` and `start`)."
  );
  console.error(
    "  لطفاً ابتدا دستور `npm run build` را اجرا کنید (بین build و start دستور `npm run dev` را اجرا نکنید).\n"
  );
  process.exit(1);
}

if (!fs.existsSync(buildIdPath) || !fs.existsSync(routesManifestPath)) {
  fail("Missing .next/BUILD_ID or .next/routes-manifest.json.");
}

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(routesManifestPath, "utf8"));
} catch {
  fail(".next/routes-manifest.json is not valid JSON.");
}

if (!manifest || !Array.isArray(manifest.dataRoutes)) {
  fail(
    ".next/routes-manifest.json does not contain a valid `dataRoutes` array (likely overwritten by `next dev --turbopack`)."
  );
}

console.log(
  `[cadence] Production manifest verified (version=${manifest.version}, dataRoutes=${manifest.dataRoutes.length}).`
);
