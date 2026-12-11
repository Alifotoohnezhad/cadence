import fs from "node:fs";
import path from "node:path";

/**
 * Safely cleans stale `.next` build artifacts before running a production build.
 * Prevents Turbopack dev manifests (which omit `dataRoutes`) from mixing with
 * or corrupting `next build` output on Windows.
 */
const nextDir = path.join(process.cwd(), ".next");

if (fs.existsSync(nextDir)) {
  try {
    fs.rmSync(nextDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
    console.log("[cadence] Cleaned stale .next directory before production build.");
  } catch (error) {
    console.warn(
      "[cadence] Warning: could not fully clean .next before build:",
      error instanceof Error ? error.message : String(error)
    );
  }
}
