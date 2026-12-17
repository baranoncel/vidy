import type { ToolPage } from "./types";

/**
 * Guided studios with their own app page. Storyboard 3x3 went live on
 * 2026-12-17 after a run through the app: shots written, a 2K sheet drawn with
 * Nano Banana Pro, cut into nine frames in the browser, one frame animated with
 * Kling 4.0 Flash. The creative agent went live the same day after its own
 * run: a planned set of one 4:5 image and one video that animates it.
 */
export const STUDIO_TOOLS: ToolPage[] = [
  {
    slug: "ai-storyboard-generator",
    name: "AI storyboard generator",
    category: "agents",
    status: "live",
    runner: { kind: "studio", path: "/app/storyboard" },
    title: "AI Storyboard Generator: 9 Shots From One Idea",
    description: "Turn one idea into a 3x3 storyboard. AI writes nine shots you can edit, draws them as one sheet with the same characters, and animates any frame.",
    h1: "Turn one idea into a nine-shot storyboard",
    tagline: "AI writes the shot list, draws all nine panels in one matching sheet, and turns any frame into a video clip.",
    intro: [
      "Write your story in a sentence or two. Vidy's AI turns it into nine shots with a beginning, a turn and an ending, each with its own framing: wide shots, close-ups, over-the-shoulder shots and details. Every shot is a line of text you can change before anything is drawn.",
      "Nano Banana Pro then draws all nine panels together in one 2K sheet, so the characters, outfits and places stay the same from panel to panel. Add photos of a person, product or place and the sheet uses them. Vidy cuts the sheet into nine frames you can download, and any frame can become a 5 second clip with Kling 4.0 Flash.",
    ],
    steps: [
      { name: "Describe the story", text: "A sentence or two, a look such as cinematic, anime or pencil sketch, and the frame shape." },
      { name: "Edit the nine shots", text: "Change the camera or the action of any shot, and the cast description." },
      { name: "Draw and animate", text: "Draw the sheet, download the frames, and animate the ones you want." },
    ],
    highlights: [
      { title: "A shot list written for you", text: "Nine shots that tell the story from start to finish, with varied framing." },
      { title: "One sheet, one look", text: "All panels are drawn together, so the cast and places match." },
      { title: "Six looks", text: "Cinematic, photoreal, 3D animation, anime, comic or pencil sketch." },
      { title: "16:9, 9:16 or 1:1", text: "Frames shaped for YouTube, Reels and TikTok, or square posts." },
      { title: "Your own characters", text: "Add up to six photos of people, products or places to keep them in every panel." },
      { title: "Frames to video", text: "Turn any frame into a 5 second clip with sound, priced before it runs." },
    ],
    useCases: [
      { title: "Short films and music videos", text: "Plan the shots before a shoot, or before generating a whole film with AI." },
      { title: "Ads and product stories", text: "Lay out a 30 second ad around your product photos." },
      { title: "Pitches and classes", text: "Show a story as nine frames on one page." },
    ],
    faq: [
      { q: "How does the AI storyboard generator work?", a: "You describe a story. An OpenAI GPT model writes nine shots and a short description of the cast and places, which you can edit. Nano Banana Pro draws the nine shots as one 3 by 3 sheet, and Vidy cuts it into nine frames in your browser." },
      { q: "Do the characters look the same in every panel?", a: "The panels are drawn in one image from one description of the cast, which keeps faces, outfits and places close from panel to panel. Adding photos of your characters or product keeps them closer still. Check each frame before you use it." },
      { q: "Can I turn the storyboard into a video?", a: "Yes. Each frame has an Animate button that makes a 5 second clip with sound from that frame and its shot description, using Kling 4.0 Flash. You can then put the clips together in the AI video editor." },
      { q: "How much does it cost?", a: "Writing the shots, drawing the sheet and animating a frame each cost computational credits, and each price is shown on its button before you start. Failed steps are refunded." },
      { q: "Can I use my own photos?", a: "Yes. Add up to six images of people, products or places before drawing the sheet." },
    ],
    related: ["ai-creative-agent", "image-to-video", "ai-image-generator"],
  },
  {
    slug: "ai-creative-agent",
    name: "AI creative agent",
    category: "agents",
    status: "live",
    runner: { kind: "studio", path: "/app/creative" },
    title: "AI Creative Agent: A Matching Set of Images and Videos",
    description: "Brief an AI creative agent once and get a matching set of social images and short videos. See every item and its price first, then refine it by chat.",
    h1: "Brief it once, get a whole set of images and videos",
    tagline: "The creative agent plans a matching set for your launch or campaign, makes it in one click, and changes only what you ask for.",
    intro: [
      "Tell the agent what you are launching and where it will be posted. It plans a small set that works together: still images in the right shape for each place, and short videos that bring some of those images to life. You see every item, its prompt and its price before anything is made.",
      "Add photos of your product, logo or character and the images keep them as they are. Make the whole set in one click, then ask for changes in plain words, such as a warmer light or a 9:16 version of the second image. The agent changes only what you name and keeps the rest.",
    ],
    steps: [
      { name: "Write the brief", text: "What it is, who it is for and where it will be posted. Add product or character photos if you have them." },
      { name: "Check the plan", text: "See each image and video the agent plans, with its shape and price." },
      { name: "Make it and refine", text: "Make the set, download what you like, and ask for changes in the chat." },
    ],
    highlights: [
      { title: "A set, not a single image", text: "Up to six images and videos in one look, planned together." },
      { title: "Shapes for every place", text: "9:16 for Reels, Shorts and TikTok, 4:5 or 1:1 for the feed, 16:9 for YouTube." },
      { title: "Your product, kept exact", text: "Reference photos are passed to the image model with every prompt." },
      { title: "Images that move", text: "Videos animate the set's own images with Kling 4.0 Flash, with sound." },
      { title: "Priced before it runs", text: "Each item shows its price in computational credits; failed runs are refunded." },
    ],
    faq: [
      { q: "What does the creative agent make?", a: "Still images made with Nano Banana Pro at 2K, and 5 second videos at 720p made with Kling 4.0 Flash from the set's own images. A set has up to six items." },
      { q: "Can I change one item without redoing the rest?", a: "Yes. Ask for the change in the chat. The agent keeps every item you did not mention exactly as it was, and finished items stay finished." },
      { q: "How much does it cost?", a: "Planning a set or a change costs a small number of computational credits, and each image and video shows its own price before it is made. Failed runs are refunded." },
      { q: "Can it put my logo or product in the images?", a: "Add photos of them before the first brief. The agent writes its prompts around the reference images instead of describing your product from scratch." },
    ],
    related: ["ai-storyboard-generator", "ai-image-generator", "image-to-video"],
  },
];
