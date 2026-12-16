import type { ToolPage } from "./types";

/*
 * The four generation tools. Facts here (lengths, resolutions, shapes, limits)
 * come from the model contracts in src/lib/tools/models/*.ts and fal's
 * published schemas, checked 2026-12-16. Change them together.
 */

export const GENERATION_TOOLS: ToolPage[] = [
  {
    slug: "text-to-video",
    name: "Text to video",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "text-to-video" },
    title: "Text to Video AI: Kling 4.0, Seedance 2.5, Veo 3.1",
    description: "Turn a prompt into a video clip with Kling 4.0, Seedance 2.5, MiniMax H3, Grok Imagine 1.5, FLUX 3.1 or Veo 3.1. Up to 15 seconds and up to 4K.",
    h1: "Text to video with Kling 4.0, Seedance 2.5 and more",
    tagline: "Describe the shot. Pick a model. Get a clip up to 15 seconds long, in up to 4K, with sound on the models that make it.",
    intro: [
      "Text to video is AI that turns a written description into a moving video clip. You describe the subject, the action, the camera and the light, and the model renders every frame from that description. Vidy gives you six current video models in one place, so you can match the model to the shot instead of signing up for each one.",
      "Kling 4.0 renders 720p, 1080p or 4K. Seedance 2.5 Flash, Grok Imagine 1.5 and Veo 3.1 Fast can add sound that matches the picture. MiniMax H3 reaches 4K at the lowest price per second, and FLUX 3.1 Video is built for cinematic looks. Clips run from 3 to 15 seconds depending on the model, in landscape 16:9, vertical 9:16 or square 1:1.",
      "Every run shows its price in computational credits before it starts, and failed runs are refunded automatically. The finished MP4 is saved to your library for download.",
    ],
    steps: [
      { name: "Describe the shot", text: "Write the subject, what happens, how the camera moves and the light, in one or two sentences." },
      { name: "Choose model, length, shape and quality", text: "Pick the model, the length in seconds, 16:9, 9:16 or 1:1, and the resolution. The price updates as you change them." },
      { name: "Generate and download", text: "Most clips finish in one to five minutes. Download the MP4 from the result or from your library." },
    ],
    highlights: [
      { title: "Six models, one balance", text: "Kling 4.0, Seedance 2.5 Flash, MiniMax H3, Grok Imagine 1.5, FLUX 3.1 Video and Veo 3.1 Fast, all paid from the same coins." },
      { title: "Up to 4K", text: "Kling 4.0, MiniMax H3 and FLUX 3.1 Video render up to 4K for large screens and crisp crops." },
      { title: "Sound on demand", text: "Seedance 2.5, Grok Imagine 1.5 and Veo 3.1 Fast generate ambient sound and speech with the picture, or stay silent." },
      { title: "Price before you click", text: "The cost in computational credits depends on model, length and resolution, and it is shown before you generate." },
    ],
    useCases: [
      { title: "Social video", text: "Vertical 9:16 clips for Reels, TikTok and Shorts, from a one-line idea." },
      { title: "Ads and product shots", text: "Hero shots, macro details and moody product reveals without a studio day." },
      { title: "B-roll", text: "Aerials, city streets, nature and texture shots to cut between talking heads." },
      { title: "Storyboards and pitches", text: "Show a director, a client or a team what a scene will feel like before it is shot." },
    ],
    faq: [
      { q: "Which text to video model should I use?", a: "Use Kling 4.0 for the most controlled motion and 1080p or 4K output. Use Seedance 2.5 Flash or Grok Imagine 1.5 when you want sound with the picture. Use MiniMax H3 for high resolution at the lowest price, FLUX 3.1 Video for stylized, cinematic looks, and Veo 3.1 Fast for short clips with dialogue." },
      { q: "How long can a generated video be?", a: "Up to 15 seconds in one generation with Kling 4.0, Seedance 2.5 Flash, MiniMax H3 or Grok Imagine 1.5. FLUX 3.1 Video makes 5 or 10 seconds and Veo 3.1 Fast makes 4, 6 or 8 seconds. For a longer video, generate several shots that continue the same scene." },
      { q: "Does the video have sound?", a: "Seedance 2.5 Flash, Grok Imagine 1.5 and Veo 3.1 Fast have a Generate sound switch that adds ambient sound and speech matching the scene. Turn it off for a silent clip." },
      { q: "What resolution are the videos?", a: "Kling 4.0 makes 720p, 1080p or 4K. MiniMax H3 makes 768p, 2K or 4K. FLUX 3.1 Video goes from 720p to 4K, Grok Imagine 1.5 from 480p to 1080p, Seedance 2.5 Flash 480p or 720p, and Veo 3.1 Fast 720p." },
      { q: "How much does a video cost?", a: "Each model has a price per second that depends on resolution, converted to computational credits at 1 computational credit = $0.001. The exact price for your settings is shown before you generate, and a failed run is refunded." },
      { q: "How do I write a good video prompt?", a: "Name the subject, the action and the camera move, then the light and style. For example: a slow dolly shot through a rain-soaked neon street at night, reflections on the asphalt, a cyclist with an umbrella passes by. Concrete details work better than long lists of adjectives." },
      { q: "Is there a watermark?", a: "No. Videos you generate have no Vidy watermark on any plan." },
    ],
    related: ["image-to-video", "ai-image-generator", "ai-image-editor", "background-remover"],
  },
  {
    slug: "image-to-video",
    name: "Image to video",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "image-to-video" },
    title: "Image to Video AI: Animate Any Photo with Kling 4.0",
    description: "Animate a photo into a video clip with Kling 4.0, Seedance 2.5, MiniMax H3, Grok Imagine 1.5 or Veo 3.1. Your image stays the first frame.",
    h1: "Animate any image into video",
    tagline: "Your picture is the first frame, so the product, face or scene stays exactly as you made it.",
    intro: [
      "Image to video is AI that animates a still picture: the image becomes the first frame and the model adds motion, camera movement and, on some models, sound. It is the most reliable way to keep a product, a character or a brand look consistent from shot to shot, because the model starts from your pixels instead of a description.",
      "Upload a PNG, JPG or WebP and describe the motion, such as the camera pushing in or the subject turning to camera. Kling 4.0 and Seedance 2.5 can animate without a prompt. MiniMax H3, Grok Imagine 1.5 and Veo 3.1 Fast need one. Seedance 2.5, Grok Imagine 1.5 and Veo 3.1 Fast can add matching sound.",
    ],
    steps: [
      { name: "Upload an image", text: "Use a sharp PNG, JPG or WebP with the subject clearly in frame." },
      { name: "Describe the motion", text: "Say what moves and how the camera behaves. Keep it to one action per clip." },
      { name: "Generate and download", text: "Pick the model, length and quality, generate, and download the MP4." },
    ],
    highlights: [
      { title: "Faithful to your image", text: "Logos, clothing, faces and product details carry over because the model starts from your exact picture." },
      { title: "Motion you direct", text: "Push-ins, orbits, pans and gestures follow your prompt." },
      { title: "Up to 4K", text: "Kling 4.0 and MiniMax H3 render up to 4K; Seedance 2.5 up to 1080p." },
      { title: "Sound included", text: "Seedance 2.5, Grok Imagine 1.5 and Veo 3.1 Fast can generate sound that fits the scene." },
    ],
    useCases: [
      { title: "Product videos", text: "Turn a packshot into a slow push-in or a reveal for ads and product pages." },
      { title: "Portraits and characters", text: "Make a person or a character turn, smile or speak while keeping their exact look." },
      { title: "Art and illustrations", text: "Add drifting particles, moving water or camera motion to a painting or AI image." },
      { title: "Real estate and travel", text: "Bring a still of a room or a view to life with gentle camera movement." },
    ],
    faq: [
      { q: "Which image formats can I use?", a: "PNG, JPG and WebP. The image is uploaded to your private storage and used only for your generation." },
      { q: "Do I need a prompt?", a: "Kling 4.0 and Seedance 2.5 can animate an image without one and choose natural motion. MiniMax H3, Grok Imagine 1.5 and Veo 3.1 Fast need a short description of the motion." },
      { q: "How long are the clips?", a: "Kling 4.0 makes 3 to 15 seconds, Seedance 2.5 5 to 15, MiniMax H3 5, 10 or 15, Grok Imagine 1.5 6, 10 or 15, and Veo 3.1 Fast 4, 6 or 8 seconds." },
      { q: "Will the video keep the shape of my image?", a: "Yes. The clip follows the aspect ratio of the image you upload, so a vertical photo gives a vertical video." },
      { q: "Can I animate AI images?", a: "Yes. Generate an image with the AI image generator and animate it here. Every example on this page was made that way." },
      { q: "What happens if a generation fails?", a: "The computational credits for that run go back to your balance automatically." },
    ],
    related: ["text-to-video", "ai-image-generator", "ai-image-editor", "background-remover"],
  },
  {
    slug: "ai-image-generator",
    name: "AI image generator",
    category: "ai-image",
    status: "live",
    runner: { kind: "fal", toolId: "ai-image-generator" },
    title: "AI Image Generator: FLUX 3.1, Seedream 5.5, Nano Banana",
    description: "Create images from text with FLUX 3.1, Seedream 5.5 or Nano Banana. Up to 4K, up to four images per prompt, for products, thumbnails and scenes.",
    h1: "Generate images from text",
    tagline: "Product shots, thumbnails, portraits and scene art from a single prompt, up to 4K.",
    intro: [
      "An AI image generator creates a new picture from a written description. Describe the subject, the setting, the light and the style, and the model paints the image. Vidy offers three current image models: FLUX 3.1 from Black Forest Labs for photographic detail up to 4K, Seedream 5.5 from ByteDance for rich color and up to four images at once, and Google's Nano Banana for text inside images and precise instructions.",
      "Images are saved to your library as PNG files. Use one as the start frame for image to video, change it with the AI image editor, or cut the subject out with the background remover.",
    ],
    steps: [
      { name: "Write a prompt", text: "Describe the subject, setting, light and style. Put any text that should appear in quotes." },
      { name: "Choose model, shape and quality", text: "Pick FLUX 3.1, Seedream 5.5 or Nano Banana, the aspect ratio, and the resolution or number of images." },
      { name: "Generate and download", text: "Images are ready in seconds. Download the PNG or animate it." },
    ],
    highlights: [
      { title: "Up to 4K", text: "FLUX 3.1 renders 1K, 2K or 4K, so images hold up in print and large crops." },
      { title: "Up to four at once", text: "Seedream 5.5 and Nano Banana make up to four variations per prompt to compare side by side." },
      { title: "Text that reads correctly", text: "Nano Banana is strong at titles, labels and signs inside the image." },
      { title: "Ready for video", text: "Every image can go straight into image to video as the first frame." },
    ],
    useCases: [
      { title: "Product photography", text: "Packshots and lifestyle scenes for stores, ads and social posts." },
      { title: "Thumbnails and covers", text: "Bold, readable images for YouTube, podcasts and blog posts." },
      { title: "Concept art", text: "Characters, worlds and moods for games, films and pitches." },
      { title: "Start frames for video", text: "Design the exact first frame, then animate it with image to video." },
    ],
    faq: [
      { q: "Which image model should I use?", a: "Use FLUX 3.1 for photorealistic portraits, products and landscapes, especially at 2K or 4K. Use Seedream 5.5 for vivid color and several variations at once. Use Nano Banana for images with words in them, mockups and detailed instructions." },
      { q: "What sizes can I make?", a: "FLUX 3.1 makes 1:1, 16:9, 9:16, 4:3, 3:4, 3:2, 2:3 and 21:9 at 1K, 2K or 4K. Seedream 5.5 makes 1:1, 16:9, 9:16, 4:3 and 3:4 at 1.5K or 2K. Nano Banana supports a similar range of shapes." },
      { q: "How much does an image cost?", a: "Each image has a fixed price in computational credits that depends on the model and resolution, shown before you generate. Several images cost that price times the number of images." },
      { q: "Do images have a watermark?", a: "No. Generated images have no Vidy watermark on any plan." },
      { q: "Can I turn an image into a video?", a: "Yes. Open the image in image to video and describe the motion. The image becomes the first frame of the clip." },
    ],
    related: ["ai-image-editor", "image-to-video", "background-remover", "text-to-video"],
  },
  {
    slug: "ai-image-editor",
    name: "AI image editor",
    category: "ai-image",
    status: "live",
    runner: { kind: "fal", toolId: "ai-image-editor" },
    title: "AI Photo Editor: Edit Images With a Prompt",
    description: "Edit a photo by describing the change: new background, new season, new scene. FLUX 3.1 Edit, Seedream 5.5 Edit and Nano Banana keep the rest intact.",
    h1: "Edit images by describing the change",
    tagline: "Say what should be different. The product, the face and everything you did not mention stay as they were.",
    intro: [
      "An AI image editor changes a picture from a written instruction instead of brushes and layers. Upload an image and write the change, such as placing a product on a marble counter, turning a summer street into winter or swapping a jacket's color. The model edits what you describe and keeps the rest.",
      "FLUX 3.1 Edit and Seedream 5.5 Edit accept up to 10 reference images, so you can combine a product with a scene or a face with an outfit. Nano Banana Edit accepts up to four. FLUX 3.1 Edit renders up to 4K.",
    ],
    steps: [
      { name: "Upload the image", text: "PNG, JPG or WebP. Add more images when you want to combine them." },
      { name: "Describe the change", text: "Say what changes and what must stay the same, for example: keep the bottle exactly the same." },
      { name: "Generate and download", text: "Download the result, or edit it again with a new prompt." },
    ],
    highlights: [
      { title: "Keeps what matters", text: "Products, faces and layout stay consistent while the change is applied." },
      { title: "Combine up to 10 images", text: "Put a product into a new scene or dress a model in a new outfit by uploading both." },
      { title: "Up to 4K", text: "FLUX 3.1 Edit outputs 1K, 2K or 4K." },
      { title: "Edit in rounds", text: "Use the result as the next input and refine step by step." },
    ],
    useCases: [
      { title: "Product scenes", text: "Move a product from a plain backdrop into a kitchen, a bathroom or outdoors." },
      { title: "Seasonal versions", text: "Turn one campaign image into summer, winter and holiday variants." },
      { title: "Retouching", text: "Change colors, remove distractions or relight a photo to golden hour." },
      { title: "Style changes", text: "Turn a photo into an illustration, a painting or a 3D render." },
    ],
    faq: [
      { q: "Can I change only the background?", a: "Yes. Write something like: place the same product on a white marble counter in soft morning light and keep the product exactly the same." },
      { q: "How many images can I combine?", a: "Up to 10 with FLUX 3.1 Edit or Seedream 5.5 Edit, and up to 4 with Nano Banana Edit." },
      { q: "Will it keep faces and products the same?", a: "The models are built to preserve identity and detail. Saying explicitly what must not change gives the best results." },
      { q: "How much does an edit cost?", a: "A fixed price in computational credits per result, shown before you generate. With Seedream 5.5 Edit each reference image adds a small amount." },
      { q: "What formats can I upload?", a: "PNG, JPG and WebP. Results are saved as PNG." },
    ],
    related: ["ai-image-generator", "background-remover", "image-to-video", "text-to-video"],
  },
];
