import type { ToolPage } from "./types";

/*
 * Tools that start from a video you already have: edit it with a prompt,
 * extend it, move a character with it, swap a person in it, give it sound
 * effects, or translate its speech. Facts here (models, lengths, limits) come
 * from the model contracts in src/lib/tools/models/{video-edit,extend-video,
 * motion-transfer,video-swap,video-sound,video-dubbing}.ts and fal's published
 * schemas, checked 2026-12-17. Change them together.
 */

export const VIDEO_TRANSFORM_TOOLS: ToolPage[] = [
  {
    slug: "ai-video-edit",
    name: "Edit video with AI",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "ai-video-edit" },
    title: "Edit Video with AI: Restyle Any Clip from a Prompt",
    description: "Change the look, setting or objects in a video by describing the edit. Eight models including Kling 4.0, Kling O3, Happy Wan, Luma Ray 3.2 and Wan 2.7.",
    h1: "Edit a video by describing the change",
    tagline: "Upload a clip, write what should change, and the model renders a new version that keeps the original motion.",
    intro: [
      "AI video editing regenerates your clip with the change you describe: a new season or time of day, a different art style, another outfit, an added or removed object. The camera move and the motion of the people in the shot stay the same, so the result still fits your edit.",
      "Vidy offers eight models for it. Kling 4.0 goes up to 4K and takes clips up to 30 seconds, Happy Wan up to 45 seconds, Kling O3 and Wan 2.7 handle targeted changes such as an outfit or an object, and Luma Ray 3.2 re-renders the whole look. Kling 4.0 Flash, Grok Imagine and FLUX 3 Edit Fast are the low-cost options for drafts.",
      "The price depends on the model, the quality and the length of your clip, which Vidy measures before anything runs. You see the cost in computational credits first, and failed runs are refunded.",
    ],
    steps: [
      { name: "Upload the clip", text: "An MP4, MOV or WebM file. Each model lists the lengths and formats it accepts." },
      { name: "Describe the edit", text: "Say what should change and what should stay, in one or two sentences." },
      { name: "Edit and download", text: "Pick the model and quality, check the price, then download the new MP4." },
    ],
    highlights: [
      { title: "Keeps the motion", text: "The edit is drawn over the original movement and camera, so timing and framing carry over." },
      { title: "Eight models", text: "Kling 4.0, Kling O3, Happy Wan, Luma Ray 3.2, Wan 2.7, Kling 4.0 Flash, Grok Imagine and FLUX 3 Edit Fast." },
      { title: "Up to 4K and 45 seconds", text: "Kling 4.0 renders up to 4K; Happy Wan edits clips up to 45 seconds long." },
      { title: "Keep the original sound", text: "Kling and Wan 2.7 can keep the clip's own audio under the edited picture." },
    ],
    faq: [
      { q: "What kind of edits work best?", a: "Changes to the look and contents of a shot: style, weather, lighting, clothing, background, or adding and removing an object. The motion stays the same, so it is not the tool for new camera moves or new actions." },
      { q: "How long can my video be?", a: "It depends on the model: up to 45 seconds with Happy Wan, 30 with Kling 4.0, 20 with Kling 4.0 Flash, 15 with Kling O3 and FLUX 3 Edit Fast, and 10 with Wan 2.7. Grok Imagine edits the first 8 seconds, and Luma Ray 3.2 returns a 5 or 10 second clip." },
      { q: "How is the price calculated?", a: "Most models charge by the length of your clip and the output quality, and some also bill the source seconds. Vidy measures your file and shows the exact cost in computational credits before you start." },
      { q: "Is this the same as the AI video editor?", a: "No. The AI video editor cuts, captions and reframes your footage from a transcript. This tool regenerates the picture itself from a prompt." },
    ],
    related: ["ai-video-editor", "extend-video", "video-upscaler", "image-to-video"],
  },
  {
    slug: "extend-video",
    name: "Extend video",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "extend-video" },
    title: "AI Video Extender: Make Any Clip Longer",
    description: "Continue a video with new AI footage that picks up where it ends. Describe what happens next and add up to 45 seconds with FLUX 3, Happy Wan or PixVerse V6.",
    h1: "Extend a video with AI",
    tagline: "Upload a clip, describe what happens next, and get new footage that continues from the last frame.",
    intro: [
      "The video extender looks at the end of your clip and generates what comes next, following your prompt. The scene, the people and the camera carry on, so the new part reads as the same shot.",
      "Five models are available. FLUX 3 adds up to 20 seconds at 720p or 1080p, Happy Wan up to 45 seconds, PixVerse V6 and MiniMax H3-Max Turbo up to 15 seconds at low prices, and LTX-2.3 up to 8 seconds. MiniMax H3-Max Turbo and LTX-2.3 return your clip with the new footage joined on; Happy Wan returns only the new part, which you can place after the original.",
    ],
    steps: [
      { name: "Upload the clip", text: "MP4 works with every model; FLUX 3 needs an MP4 under 15 seconds." },
      { name: "Describe what happens next", text: "Write the next action or camera move, then choose how many seconds to add." },
      { name: "Extend and download", text: "Check the price in computational credits, generate, and download the MP4." },
    ],
    highlights: [
      { title: "Picks up from the last frame", text: "The new footage starts where your clip ends, with the same scene and subject." },
      { title: "Up to 45 seconds more", text: "Happy Wan adds up to 45 seconds, FLUX 3 up to 20, PixVerse V6 and MiniMax up to 15." },
      { title: "Sound included", text: "Every model can generate matching sound for the new part." },
    ],
    faq: [
      { q: "Can I extend any video?", a: "Yes, a clip you filmed or one you generated. Each model has its own limits on the source, such as FLUX 3's MP4 under 15 seconds or MiniMax's 60 seconds, and Vidy tells you before you start if a clip does not fit." },
      { q: "Do I get the whole video back or only the new part?", a: "MiniMax H3-Max Turbo and LTX-2.3 return your clip with the new footage joined on. Happy Wan returns only the new segment." },
      { q: "How is the price calculated?", a: "By the seconds you add and the quality. Happy Wan also bills the length of your source clip. The exact cost in computational credits is shown before you start." },
    ],
    related: ["ai-video-edit", "image-to-video", "text-to-video", "ai-video-generator"],
  },
  {
    slug: "motion-transfer",
    name: "Motion transfer",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "motion-transfer" },
    title: "AI Motion Transfer: Make a Character Copy a Video",
    description: "Animate a photo or character with the moves from any video. Upload the image and a motion clip; Kling 3.0 Motion Control or DreamActor 2 does the rest.",
    h1: "Make a character move like the person in a video",
    tagline: "One image of a character and one video of the motion. The character performs the same moves.",
    intro: [
      "Motion transfer takes the movement from a reference video, such as a dance, a gesture or a walk, and applies it to the character in your image. The result keeps the look of your character and the timing of the video.",
      "Kling 3.0 Motion Control is best for full-body motion and can keep the sound of the reference video. DreamActor 2 also carries over facial expressions and lip movement, and works with cartoons and animals as well as people. Both take motion videos up to 30 seconds.",
    ],
    steps: [
      { name: "Upload the character image", text: "A clear picture with the whole body or upper body visible and nothing covering it." },
      { name: "Upload the motion video", text: "A clip of someone doing the moves, with their body in frame." },
      { name: "Generate", text: "Check the price in computational credits, generate, and download the MP4." },
    ],
    highlights: [
      { title: "Any character", text: "Photos of people, illustrations, mascots and pets." },
      { title: "Face and body", text: "DreamActor 2 copies expressions and lip movement along with the body." },
      { title: "Up to 30 seconds", text: "Both models take motion videos up to 30 seconds; the result follows its length." },
    ],
    faq: [
      { q: "What makes a good character image?", a: "A sharp image where the character's body is clearly visible, not cropped or covered, and fills a good part of the frame. Match the framing of the motion video, for example full body for a dance." },
      { q: "Can I use a video of someone else?", a: "Use videos and images you have the rights to, and never animate a real person without their consent." },
      { q: "How is the price calculated?", a: "By the length of the motion video, measured from your file. The cost in computational credits is shown before you start, and failed runs are refunded." },
    ],
    related: ["image-to-video", "talking-avatar", "swap-person-in-video", "ai-video-edit"],
  },
  {
    slug: "swap-person-in-video",
    name: "Swap a person in a video",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "face-swap-video" },
    title: "Swap a Person, Object or Background in a Video",
    description: "Replace the person, an object or the background in a short video with the one in your image. PixVerse Swap keeps the motion and the original sound.",
    h1: "Swap a person, object or background in a video",
    tagline: "Pick what to replace, upload a picture of the new one, and the clip plays with it in place.",
    intro: [
      "PixVerse Swap replaces one thing in a video with the one in your image: the person in the shot, an object, or the whole background. The movement and timing of the clip stay the same, and the original sound can be kept.",
      "It replaces the whole person, not only the face. Clips can be up to 10 seconds long, and the result is up to 720p.",
    ],
    steps: [
      { name: "Upload the video", text: "A clip up to 10 seconds where the person or object is clear in the first frame." },
      { name: "Choose what to replace and add the image", text: "A person, an object or the background, and a picture of the replacement." },
      { name: "Swap and download", text: "Check the price in computational credits, run it, and download the MP4." },
    ],
    highlights: [
      { title: "Three kinds of swap", text: "Replace a person, an object or the background." },
      { title: "Motion is kept", text: "The new person or object follows the movement in the original clip." },
      { title: "Original sound", text: "Keep the clip's own audio, or turn it off." },
    ],
    faq: [
      { q: "Does it swap only the face?", a: "No. In person mode it replaces the whole person with the one in your image, including body and clothing." },
      { q: "Can I use a photo of someone else?", a: "Only with their permission and the rights to the image and the video. Using someone's likeness to deceive is not allowed." },
      { q: "How is the price calculated?", a: "A clip up to 5 seconds has one price for each quality, and a clip from 5 to 10 seconds costs twice that. The cost in computational credits is shown before you start." },
    ],
    related: ["motion-transfer", "ai-video-edit", "video-background-remover"],
  },
  {
    slug: "video-to-sound-effects",
    name: "Video to sound effects",
    category: "ai-audio",
    status: "live",
    runner: { kind: "fal", toolId: "video-to-sound-effects" },
    title: "AI Sound Effects for Video: Add Sound to Any Clip",
    description: "Upload a video and get sound effects timed to what happens on screen. Mirelo SFX 2.0, Sonilo and Kling make a sound track that fits the picture.",
    h1: "Add sound effects to a video with AI",
    tagline: "The model watches your clip and makes footsteps, impacts and ambience that land on the right frames.",
    intro: [
      "Video to sound effects turns a silent or flat clip into one that sounds real. The model looks at each scene and generates the matching sounds, timed to the action: a door closing, rain on a window, a crowd in the background.",
      "Mirelo SFX 2.0 handles videos up to 10 minutes and can keep the speech in your original sound. Sonilo 1.1 costs the least per second, and Kling Video to Audio adds sound effects and background music to clips from 3 to 20 seconds at one flat price. The result is an audio file you can download and place under the video.",
    ],
    steps: [
      { name: "Upload the video", text: "MP4, MOV or WebM. Kling needs an MP4 or MOV from 3 to 20 seconds." },
      { name: "Describe the sound (optional)", text: "Leave it empty to let the model decide, or name sounds the picture does not show." },
      { name: "Generate and download", text: "Check the price in computational credits, then download the sound track." },
    ],
    highlights: [
      { title: "Timed to the picture", text: "Sounds follow the action on screen, scene by scene." },
      { title: "Keep the voices", text: "Mirelo and Sonilo can keep the speech from your clip and add effects around it." },
      { title: "Up to 10 minutes", text: "Mirelo SFX 2.0 makes sound for videos up to 10 minutes long." },
    ],
    faq: [
      { q: "What do I get back?", a: "An audio file the length of your video, to place under the clip in your editor." },
      { q: "Can I steer the sound?", a: "Yes. Describe the sounds or the mood you want, including off-screen sounds such as distant traffic or birds." },
      { q: "How is the price calculated?", a: "Mirelo and Sonilo charge per second of video; Kling has one price per clip. The cost in computational credits is shown before you start." },
    ],
    related: ["sound-effects-generator", "ai-music-generator", "clean-audio", "ai-video-edit"],
  },
  {
    slug: "ai-video-translator",
    name: "AI video translator",
    category: "ai-video",
    status: "live",
    runner: { kind: "fal", toolId: "video-dubbing" },
    title: "AI Video Translator: Dub Videos into Other Languages",
    description: "Translate the speech in a video into more than 30 languages. VEED clones the voices and syncs the lips; ElevenLabs and Seed Audio cost less.",
    h1: "Translate a video into another language",
    tagline: "Upload a video with speech, pick the language, and get it back dubbed in the new language.",
    intro: [
      "The AI video translator transcribes the speech in your video, translates it and speaks it in the new language. VEED Dubbing and VEED Dubbing Pro clone each speaker's voice and sync their lips to the new words, for videos from 8 seconds to 10 minutes.",
      "ElevenLabs Dubbing translates in voices like the original speakers without changing the picture, and costs the least per minute. Seed Audio 1.5 translates videos up to 6 minutes whose speech is in English or Chinese.",
    ],
    steps: [
      { name: "Upload the video", text: "A video with clear speech. Each model lists the lengths it accepts." },
      { name: "Choose the language", text: "Pick the language to translate into from the model's list." },
      { name: "Translate and download", text: "Check the price in computational credits, run it, and download the dubbed MP4." },
    ],
    highlights: [
      { title: "More than 30 languages", text: "Spanish, French, German, Japanese, Chinese, Hindi, Arabic and more, depending on the model." },
      { title: "Voices like the speakers", text: "VEED and ElevenLabs dub in voices modeled on the people in your video, not a stock voice." },
      { title: "Lip sync with VEED", text: "VEED models adjust the speakers' mouths to match the new language." },
    ],
    faq: [
      { q: "Which languages can I translate from?", a: "VEED and ElevenLabs detect the spoken language. Seed Audio 1.5 translates from English or Chinese only." },
      { q: "Do the lips match the new language?", a: "With VEED Dubbing and VEED Dubbing Pro, yes. ElevenLabs Dubbing and Seed Audio 1.5 replace the voice without changing the picture; use lip sync afterwards if you need it." },
      { q: "How is the price calculated?", a: "By the length of your video. VEED charges per second, ElevenLabs and Seed Audio per started minute. The cost in computational credits is shown before you start." },
    ],
    related: ["lip-sync", "transcribe", "text-to-speech", "ai-video-editor"],
  },
];
