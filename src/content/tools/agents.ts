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
    ],
    useCases: [
      { title: "Short-form clips", text: "Turn a talking-head recording into a tight vertical Reel with captions and a hook." },
      { title: "Podcasts and interviews", text: "Cut the false starts, long pauses and off-topic parts by reading the transcript." },
      { title: "Tutorials and courses", text: "Tighten lessons, add titles and captions, and export for any platform." },
    ],
    faq: [
      { q: "What can the AI video editor do?", a: "It cuts by transcript (whole sentences, retakes, filler words and pauses), adds and styles word-timed captions, changes the aspect ratio, adds title text, punch-in zooms, color looks, speed, volume and fades, and deletes clips. It cannot yet add music, B-roll or new footage; it says so when you ask." },
      { q: "Can I undo what the AI did?", a: "Yes. Each AI turn is one step in the project history. Undo removes the whole turn, and you can keep editing by hand afterwards." },
      { q: "Can I edit the video by editing the text?", a: "Yes. Open the Transcript tab, select words and delete them: the matching video is cut out. Click any word to jump to it." },
      { q: "Does it cost computational credits?", a: "Transcribing a clip and each AI turn use computational credits; the amount is shown under every turn. Manual edits, playback and exporting are free. A new account starts with free computational credits, enough to try it on a short video." },
      { q: "Which AI does it use?", a: "OpenAI's GPT models plan and make the edits, ElevenLabs Scribe transcribes the speech with word timings, and Remotion renders the preview and the export." },
      { q: "Where is my video rendered?", a: "In your browser. The export is encoded on your computer and downloads as an MP4 file; a recent Chrome, Edge or Safari on a computer works best." },
    ],
    related: ["transcribe", "text-to-video", "image-to-video"],
  },
  {
    slug: "ai-video-generator",
    name: "AI video generator agent",
    category: "agents",
    status: "planned",
    runner: { kind: "agent-generate" },
    title: "AI Video Generator: From Prompt to Finished Video",
    description: "Describe a video and the agent writes the script, generates the scenes, voiceover and music, and assembles an editable video you can keep refining.",
    h1: "From a prompt to a finished video",
    tagline: "The agent writes, generates and assembles every scene, then hands you an editable timeline.",
    intro: [
      "Describe the video you need, such as a 30 second ad for a coffee brand or an explainer about compound interest. The agent writes a script, plans the scenes, then generates the shots, voiceover and music with the best model for each step.",
      "The result opens as a normal project on the timeline, not a flat file, so you can change a scene, re-record a line or swap the music without starting over. You see the full plan and its cost before anything is generated.",
    ],
    steps: [
      { name: "Describe the video", text: "The topic, the audience, the length and the style." },
      { name: "Approve the plan", text: "Review the script, scenes and computational credit estimate." },
      { name: "Edit the result", text: "Everything arrives on an editable timeline." },
    ],
    highlights: [
      { title: "Script to screen", text: "Script, scenes, voiceover, music and captions in one run." },
      { title: "Plan before paying", text: "See every step and its cost before it runs." },
      { title: "Stays editable", text: "Change any scene afterwards in the editor." },
    ],
    faq: [
      { q: "How long can the videos be?", a: "The agent plans videos from about 15 seconds to a few minutes, assembled from several generated shots." },
      { q: "Can I change the script before it generates?", a: "Yes. You approve the plan first and can edit it." },
      { q: "What does it cost?", a: "It depends on the number and length of scenes. The full estimate is shown with the plan, and failed steps are refunded." },
    ],
    related: ["ai-video-editor", "text-to-video", "text-to-speech", "ai-music-generator"],
  },
];
