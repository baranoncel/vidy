// Bundler entry point for @remotion/bundler. Do not import from app code.
import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";

registerRoot(RemotionRoot);
