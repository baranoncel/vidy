import type { ToolPage } from "./types";

export const AGENT_TOOLS: ToolPage[] = [
  {
    slug: "ai-video-editor",
    name: "AI video editor",
    category: "agents",
    status: "live",
    runner: { kind: "agent-edit" },
    title: "AI Video Editor: Edit Video by Telling It What to Do",
    description: "Upload a video and say the edit: cut the ums and pauses, add word-timed captions, make a 9:16 Reel. Vidy's AI editor does it on a real timeline you can undo.",
    h1: "Edit video by telling it what you want",
    tagline: "Vidy transcribes every word, then the AI editor cuts, captions and reframes your video from one sentence.",
    intro: [
      "Upload a talking video, a podcast clip, a tutorial or an interview. Vidy transcribes it word by word, then you describe the edit in plain words: remove the ums and long pauses, cut the part about pricing, add bold captions, turn it into a vertical Reel with a hook at the top. The AI editor reads the transcript and makes the edit on a real timeline.",
      "Every AI turn lists exactly what it changed and can be undone in one click. You can also edit by hand in the same project: delete words straight from the transcript, split and move clips, rename and export. The finished video renders to an MP4 in your browser.",
    ],
    steps: [
      { name: "Upload your video", text: "MP4, MOV or WebM. Speech is transcribed automatically, word by word." },
      { name: "Say what you want", text: "Type the edit, or start from a quick action like Remove filler words or Make it a Reel." },
      { name: "Check and export", text: "Play it back, undo anything you do not like, then export an MP4." },
    ],
    highlights: [
      { title: "Cuts on the word", text: "Cuts land between words from the transcript, so no word is clipped in half." },
      { title: "Filler words and pauses", text: "Removes ums, uhs and dead air in one request, or only the pauses longer than you choose." },
      { title: "Word-timed captions", text: "Clean, bold, karaoke or boxed captions that highlight each word as it is spoken." },
      { title: "Reframe for every platform", text: "9:16 for Reels, TikTok and Shorts, 1:1, 4:5 or 16:9, filling the frame or keeping it whole." },
      { title: "Hooks, zooms and looks", text: "Title text with animation, punch-in zooms on key moments, color looks, speed, volume and fades." },
      { title: "Every turn can be undone", text: "Each AI edit is one step in the history, so you can undo it, redo it or keep editing by hand." },
      { title: "Stock footage, music and sound", text: "Free Pexels stock clips as B-roll, plus AI music, sound effects and voiceover placed on the timeline." },
    ],
    useCases: [
      { title: "Short-form clips", text: "Turn a talking-head recording into a tight vertical Reel with captions and a hook." },
      { title: "Podcasts and interviews", text: "Cut the false starts, long pauses and off-topic parts by reading the transcript." },
      { title: "Tutorials and courses", text: "Tighten lessons, add titles and captions, and export for any platform." },
    ],
    faq: [
      { q: "What can the AI video editor do?", a: "It cuts by transcript (whole sentences, retakes, filler words and pauses), adds and styles word-timed captions, changes the aspect ratio, adds title text, punch-in zooms, color looks, speed, volume and fades, and deletes clips. It also adds free stock footage from Pexels as B-roll, and makes AI voiceover, music, sound effects, images and video clips, each priced in computational credits before it is added. It cannot change a voice, sync lips or swap faces; it points you to the Vidy tool that can." },
      { q: "Can I undo what the AI did?", a: "Yes. Each AI turn is one step in the project history. Undo removes the whole turn, and you can keep editing by hand afterwards." },
      { q: "Can I edit the video by editing the text?", a: "Yes. Open the Transcript tab, select words and delete them: the matching video is cut out. Click any word to jump to it." },
      { q: "Does it cost computational credits?", a: "Transcribing a clip and each AI turn use computational credits; the amount is shown under every turn. Manual edits, playback and exporting are free. A new account starts with free computational credits, enough to try it on a short video." },
      { q: "Which AI does it use?", a: "OpenAI's GPT models plan and make the edits, ElevenLabs Scribe transcribes the speech with word timings, ElevenLabs makes voiceover, music and sound effects, Pexels supplies stock footage, and Remotion renders the preview and the export." },
      { q: "Where is my video rendered?", a: "In your browser. The export is encoded on your computer and downloads as an MP4 file; a recent Chrome, Edge or Safari on a computer works best." },
    ],
    related: ["transcribe", "text-to-video", "image-to-video"],
  },
];
