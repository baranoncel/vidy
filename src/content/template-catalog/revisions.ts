import type { ShowcaseFiles, ShowcaseItem } from "../showcase";
import { republished } from "../showcase-cdn";

/**
 * Hand-made fixes to the generated batches, kept apart so a rebuild of a batch does not lose
 * them. Every file named here is a new CDN key (old keys are never overwritten):
 * - poster-v2.jpg: a frame of the same published clip where the effect is visible, instead of
 *   the first second, taken with ffmpeg from video.mp4 (2026-12-17; the darkest first frames 2026-12-19).
 * - video-v2.mp4 and preview-v2.mp4 of t-balcony-betrayal-drama: the same clip with the
 *   letterbox bars Veo put above and below cropped off (720x1280 to 720x1076).
 * - Re-runs on 2026-12-17 with the same model and settings and a corrected prompt, because the
 *   first result showed a brand logo or the wrong thing. The prompt here is the one sent.
 */
export const CATALOG_REVISIONS: Readonly<Record<string, Partial<ShowcaseItem>>> = {
  ...posterFrames([
    "t-age-forward-effect",
    "t-collectible-figurine-effect",
    "t-confetti-burst-effect",
    "t-day-to-night-timelapse",
    "t-diamond-ring-sparkle",
    "t-golden-touch-effect",
    "t-melt-into-puddle-effect",
    "t-money-rain-effect",
    "t-muscle-surge-effect",
    "t-northern-lights-cabin",
    "t-opera-stage-aria",
    "t-outfit-change-spin",
    "t-paper-crumple-effect",
    "t-pet-to-plush-effect",
    "t-secret-twin-reveal",
    "t-secretly-cake-reveal",
    "t-sketch-to-photo-morph",
    "t-squish-anything-effect",
    "t-surprise-hug-effect",
    "t-turn-to-dust-effect",
    "t-water-drop-macro-asmr",
  ]),
  // The first run put a Nike logo on a jacket. Thin side bars cropped off (1280 to 1252 wide).
  "t-vhs-camcorder-home-video": {
    prompt:
      "Handheld early 90s VHS camcorder footage of a backyard barbecue: a group of adult friends in plain color-blocked windbreakers with no logos or brand marks and high-waisted jeans laugh around a grill, one waves at the camera and another holds up a plate of burgers; shaky operator, sudden clumsy zoom, soft fuzzy picture, color bleeding, tracking lines rolling across the frame, washed-out daylight, nostalgic and candid",
    width: 1252,
    height: 720,
    seconds: 5,
    sound: true,
    files: rerunVideo("t-vhs-camcorder-home-video"),
  },
  // The first run showed a Mercedes star on the steering wheel.
  "t-pov-night-drive": {
    prompt:
      "First-person POV from the driver's seat at night, hands resting on a plain unbranded steering wheel with a smooth blank center hub and no emblem or logo, cruising along an empty city highway, streetlights sliding overhead in a steady rhythm, dashboard glowing soft amber, raindrops on the windshield catching neon reflections, distant skyline ahead; steady forward motion, deep blue and orange tones, lo-fi late-night mood, slight film grain, vertical frame",
    width: 768,
    height: 1344,
    seconds: 5,
    sound: true,
    files: rerunVideo("t-pov-night-drive"),
  },
  // The first prompt named the light modifier and the model drew a metal dish on her head; this one describes the look.
  "t-beauty-dish-portrait": {
    title: "A freckled woman with auburn waves in a crisp, softly lit beauty close-up on blush",
    prompt:
      "Beauty portrait of a woman in her 20s with freckles and glossy auburn waves, dewy skin and soft coral lips, chin slightly lowered, looking into the lens. High-end beauty lighting: one soft but punchy light centered just above the camera and a gentle white fill from below, crisp round catchlights in the eyes, smooth light falloff across the cheeks, nothing on her head and no lights or equipment visible in the frame, pale blush backdrop, 100mm lens, high-end cosmetics campaign close-up",
    width: 1344,
    height: 1792,
    files: { image: republished("t-beauty-dish-portrait", "image-v2.webp"), thumb: republished("t-beauty-dish-portrait", "thumb-v2.webp") },
  },
  "t-balcony-betrayal-drama": {
    width: 720,
    height: 1076,
    files: {
      video: republished("t-balcony-betrayal-drama", "video-v2.mp4"),
      preview: republished("t-balcony-betrayal-drama", "preview-v2.mp4"),
      poster: republished("t-balcony-betrayal-drama", "poster-v2.jpg"),
    },
  },
};

function rerunVideo(id: string): Partial<ShowcaseFiles> {
  return { video: republished(id, "video-v2.mp4"), preview: republished(id, "preview-v2.mp4"), poster: republished(id, "poster-v2.jpg") };
}

function posterFrames(ids: string[]): Record<string, Partial<ShowcaseItem>> {
  return Object.fromEntries(ids.map((id) => [id, { files: { poster: republished(id, "poster-v2.jpg") } }]));
}

/** A generated item with its fixes applied; files merge so a later fix keeps earlier ones. */
export function revise(item: ShowcaseItem): ShowcaseItem {
  const fix = CATALOG_REVISIONS[item.id];
  if (!fix) return item;
  return { ...item, ...fix, files: { ...item.files, ...fix.files } };
}
