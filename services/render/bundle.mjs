// Runs once at image build time: bundles the editor's composition and fetches
// the headless Chrome that Remotion renders with, so a job starts rendering at once.
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { ensureBrowser } from "@remotion/renderer";

const root = path.resolve(import.meta.dirname, "..", "..");
const entryPoint = path.join(root, "src/editor/remotion/entry.ts");
const outDir = process.env.RENDER_BUNDLE_DIR ?? path.join(import.meta.dirname, "bundle");

await ensureBrowser();
const location = await bundle({ entryPoint, outDir, enableCaching: false });
process.stdout.write(`Bundled ${entryPoint} to ${location}\n`);
