/**
 * Pure, immutable editing commands: `(project, args, idFactory?) => Project`.
 * Every command validates its result and throws CommandError instead of
 * returning an invalid project. The input is never mutated.
 */
export { CommandError, type CommandErrorCode } from "./errors";
export { addAsset, removeAsset, setCanvas, updateAsset, type AssetDraft, type CanvasSettings } from "./ops/assets";
export { addTrack, moveTrack, removeTrack, updateTrack, type AddTrackArgs, type TrackPatch } from "./ops/tracks";
export {
  addItem,
  deleteItems,
  duplicateItem,
  firstFreeStart,
  moveItem,
  preferredTrackKind,
  updateItem,
  type AddItemArgs,
  type Placement,
} from "./ops/items";
export { MAX_SPEED, MIN_SPEED, setSpeed, splitItem, trimItem } from "./ops/edit";
export { cutSourceRanges, cutTimelineRanges, normalizeRanges, rippleTime, sourceRangesToTimeline } from "./ops/cut";
export { captionSegmentsForClip, generateCaptions, type CaptionSegmentOptions } from "./ops/captions";
export { findItem, findTrack } from "./queries";
