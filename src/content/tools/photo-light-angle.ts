import type { ToolPage } from "./types";

/**
 * Relight and camera-angle tools. Every model listed here had a real run on fal
 * on 2026-12-17 and returned a visibly changed photo; the copy only states what
 * the model schemas and those runs show. Both went live on 2026-12-17 after a
 * run through the app (credits charged, result saved) and with production's
 * three fal_model price rows in place.
 */
export const PHOTO_LIGHT_ANGLE_TOOLS: ToolPage[] = [
  {
    slug: "relight-photo",
    name: "Relight photo",
    category: "ai-image",
    status: "live",
    runner: { kind: "fal", toolId: "relight-photo" },
    title: "AI Photo Relighting: Change the Light in a Photo",
    description: "Change the lighting of a photo with AI. Pick where the light comes from and its type, from sunrise and blue hour to moonlight and spotlight.",
    h1: "Change the lighting of a photo",
    tagline: "Move the light or change the time of day without a reshoot.",
    intro: [
      "Relight photo changes where the light in a photo comes from and what kind of light it is, using Bria FIBO Relight. Pick one of four light directions, front, side, below or above, and one of 14 light types.",
      "The light types cover times of day, such as sunrise, midday, blue hour and moonlight, and studio looks, such as spotlight, side lighting and harsh studio light. There is no brightness or color temperature slider: warm or cool light comes from the light type you pick.",
    ],
    steps: [
      { name: "Upload the photo", text: "PNG, JPG or WebP." },
      { name: "Choose the light", text: "Pick where the light comes from and a light type." },
      { name: "Relight", text: "See the price first, then download the result." },
    ],
    highlights: [
      { title: "Light direction", text: "Light from the front, the side, below or above." },
      { title: "Times of day", text: "Sunrise, midday, blue hour, moonlight and starlight." },
      { title: "Studio looks", text: "Spotlight, side lighting, soft bokeh and harsh studio light." },
      { title: "Priced per photo", text: "The cost in computational credits is shown before you start." },
    ],
    faq: [
      {
        q: "Can I set the brightness or color temperature?",
        a: "Not as numbers. Pick a light type instead: low-angle sunlight or sunrise for warm light, blue hour or moonlight for cool light."
      },
      {
        q: "Does it change the background?",
        a: "No. It keeps the photo as it is and changes only the light, including the light that falls on the background.",
      },
      { q: "Which images can I upload?", a: "PNG, JPG or WebP files." },
      { q: "How is it priced?", a: "Per photo. The cost in computational credits is shown before you start." },
    ],
    related: ["change-photo-angle", "ai-image-editor", "background-remover", "image-upscaler"],
  },
  {
    slug: "change-photo-angle",
    name: "Change photo angle",
    category: "ai-image",
    status: "live",
    runner: { kind: "fal", toolId: "change-photo-angle" },
    title: "Change the Camera Angle of a Photo with AI",
    description: "Turn the camera around the subject of one photo. Set the rotation, camera height and distance to get a side, back, low-angle or top-down view.",
    h1: "Change the camera angle of a photo",
    tagline: "See the same subject from the side, from behind or from above, starting from one photo.",
    intro: [
      "Upload one photo and set three numbers: how far to rotate around the subject, from 0 to 360 degrees; how high the camera is; and how close it is, from a wide shot to a close-up. The model draws the subject from that new viewpoint.",
      "Choose Qwen Multiple Angles, which goes from a low angle looking up to a bird's-eye view, or FLUX.2 Multiple Angles, which goes from eye level up to a high angle. Use the new views for product pages, character sheets or extra shots of a scene.",
    ],
    steps: [
      { name: "Upload the photo", text: "PNG, JPG or WebP." },
      { name: "Set the angle", text: "Rotation, camera height and distance." },
      { name: "Generate", text: "Download the new view, or try another angle." },
    ],
    highlights: [
      { title: "All the way around", text: "0 degrees is the front, 90 the right side, 180 the back and 270 the left side." },
      { title: "Low angle to top-down", text: "Raise or lower the camera, up to a bird's-eye view." },
      { title: "Wide to close-up", text: "Set the distance from 0, a wide shot, to 10, a close-up." },
    ],
    faq: [
      {
        q: "What do the numbers mean?",
        a: "Rotation turns the camera around the subject: 0 is the front, 90 the right side, 180 the back and 270 the left side. Camera height goes from eye level, 0, up to a view from above. Distance goes from 0, a wide shot, to 10, a close-up.",
      },
      {
        q: "Will the hidden side look like the real thing?",
        a: "Not always. The model has to imagine the parts the photo does not show, such as the back of a product, so check details like logos and text.",
      },
      { q: "What do I get back?", a: "A PNG of up to one megapixel in the same shape as your photo." },
      { q: "How is it priced?", a: "Per photo. The cost in computational credits is shown before you start." },
    ],
    related: ["relight-photo", "ai-image-editor", "image-to-video", "image-upscaler"],
  },
];
