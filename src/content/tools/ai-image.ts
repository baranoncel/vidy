import type { ToolPage } from "./types";

export const AI_IMAGE_TOOLS: ToolPage[] = [
  {
    slug: "image-upscaler",
    name: "Image upscaler",
    category: "ai-image",
    status: "planned",
    runner: { kind: "fal", toolId: "image-upscaler" },
    title: "AI Image Upscaler: Enlarge Photos 2x or 4x",
    description: "Upscale images 2x or 4x with Topaz Gigapixel. Sharpen and enlarge photos, artwork and AI images while keeping natural detail.",
    h1: "Upscale images 2x or 4x",
    tagline: "Make small or soft images large and sharp enough for print, thumbnails and video.",
    intro: [
      "Upload an image and choose 2x or 4x. Topaz Gigapixel rebuilds detail as it enlarges, so edges stay crisp and textures look natural instead of blocky.",
      "Use it on old photos, screenshots, product shots and AI images before putting them in a video at 1080p or 4K.",
    ],
    steps: [
      { name: "Upload the image", text: "PNG, JPG or WebP." },
      { name: "Choose 2x or 4x", text: "4x turns a 1000 pixel wide image into 4000 pixels." },
      { name: "Download", text: "Get a PNG, or use it in a project." },
    ],
    highlights: [
      { title: "Up to 4x", text: "Both width and height are multiplied." },
      { title: "Natural detail", text: "Rebuilds texture rather than smoothing it away." },
      { title: "Fixed price", text: "One price per image, shown before you start." },
    ],
    faq: [
      { q: "What does 4x mean?", a: "Width and height are each multiplied by four, so the image has 16 times as many pixels." },
      { q: "What format is the result?", a: "A PNG file." },
      { q: "Is there a watermark?", a: "No. Upscaled images have no watermark." },
    ],
    related: ["ai-image-generator", "background-remover", "video-upscaler"],
  },
  {
    slug: "background-remover",
    name: "Background remover",
    category: "ai-image",
    status: "live",
    runner: { kind: "fal", toolId: "background-remover" },
    title: "Remove Image Background: Transparent PNG",
    description: "Remove the background from any photo in seconds and download a transparent PNG. Choose Bria RMBG 3.0 or RMBG 2.0, which keeps fine detail like curly hair.",
    h1: "Remove the background from an image",
    tagline: "Get a clean cut-out of a person or product on a transparent background.",
    intro: [
      "A background remover separates the subject of a photo from everything behind it and gives you the subject alone on a transparent background. Upload a picture and the subject is found automatically; there is nothing to trace or mask.",
      "Choose Bria RMBG 3.0, the newer version, or Bria RMBG 2.0, which keeps fine detail such as curly and flyaway hair. The result is a PNG with transparency, ready for thumbnails, product listings, stickers and video overlays.",
    ],
    steps: [
      { name: "Upload the image", text: "PNG, JPG or WebP." },
      { name: "Remove the background", text: "The subject is detected automatically." },
      { name: "Download the PNG", text: "Use it in thumbnails, product listings or over a video." },
    ],
    highlights: [
      { title: "Two Bria models", text: "RMBG 3.0 is the newer version; RMBG 2.0 keeps curly and flyaway strands instead of cutting them off." },
      { title: "Transparent PNG", text: "Drop it on any color, image or video." },
      { title: "Low fixed cost", text: "One small price per image." },
    ],
    faq: [
      { q: "What do I get back?", a: "A PNG image of the subject with a transparent background." },
      { q: "Which images can I upload?", a: "PNG, JPG or WebP files." },
      { q: "How is it priced?", a: "One fixed number of computational credits per image, shown before you start. If a run fails, the computational credits are refunded." },
    ],
    useCases: [
      { title: "Product listings", text: "Clean cut-outs for marketplaces and online stores." },
      { title: "Thumbnails", text: "Put a person in front of a bold color or a new scene." },
      { title: "Profile photos", text: "Swap a busy background for a plain color." },
      { title: "Stickers and overlays", text: "Use the transparent PNG over a video or in a design." },
    ],
    related: ["ai-image-editor", "ai-image-generator", "image-to-video", "video-background-remover"],
  },
];
