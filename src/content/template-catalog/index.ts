import type { ShowcaseItem } from "../showcase";
import type { Template } from "../templates";
import * as batch1 from "./batch1";
import * as batch2 from "./batch2";
import * as builders from "./builders";
import * as videotools from "./videotools";

/**
 * The generated template catalog: one file per batch, written by
 * scripts/build-template-catalog.ts from real runs. Each batch exports its
 * templates and the media (previews and the inputs they started from).
 */
const BATCHES = [batch1, batch2, builders, videotools];

export const CATALOG_TEMPLATES: Template[] = BATCHES.flatMap((b) => b.templates);
export const CATALOG_MEDIA: ShowcaseItem[] = BATCHES.flatMap((b) => b.media);
