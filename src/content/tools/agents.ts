import type { ToolPage } from "./types";

export const AGENT_TOOLS: ToolPage[] = [
  {
    slug: "ai-video-editor",
    name: "AI video editing agent",
    category: "agents",
    status: "planned",
    runner: { kind: "agent-edit" },
    title: "AI Video Editor: Edit Video by Chatting",
    description: "Tell the editing agent what you want: cut the pauses, add captions, make a vertical clip. It edits on exact word boundaries and checks its own work.",
    h1: "Edit video by telling it what you want",
    tagline: "An editing agent that reads your transcript, makes the cuts and shows you every change.",
    intro: [
      "Upload your footage and describe the edit in plain words: remove the ums and long pauses, keep only the part about pricing, add bold captions, make a 9:16 version for Shorts. The agent transcribes the video with word-level timestamps, plans the edit and applies it to a real timeline.",
      "Every change is a step you can see, undo or keep, and the agent checks the result before it reports back: no clipped words, captions in sync, nothing off-screen. It asks before running anything that costs coins.",
    ],
    steps: [
      { name: "Upload your video", text: "Talking-head videos, podcasts, tutorials, interviews or screen recordings." },
      { name: "Say what you want", text: "Describe the result. Ask follow-ups like a human editor." },
      { name: "Review and export", text: "Scrub through the changes, undo any step, then export." },
    ],
    highlights: [
      { title: "Cuts on the word", text: "Edits snap to word boundaries from the transcript, not guessed timecodes." },
      { title: "Checks its own work", text: "Looks at frames of the result and fixes problems before it hands back." },
      { title: "Every edit is undoable", text: "Each change is a timeline step, not a black-box re-render." },
      { title: "Asks before spending", text: "Shows the coin cost of AI steps and waits for your OK." },
    ],
    faq: [
      { q: "What can the editing agent do?", a: "Remove filler words and silences, cut by transcript, add and style captions, reframe to vertical, find the best clips in a long video, add music and B-roll, and adjust the timeline. You can also edit by hand in the same project." },
      { q: "Can I undo what the agent did?", a: "Yes. Each change is a separate step on the timeline history, so you can undo one step or all of them." },
      { q: "Does it cost coins?", a: "Agent turns and the AI steps it runs, such as transcription, cost coins. The agent shows the estimate and asks before anything expensive runs." },
      { q: "Which AI does it use?", a: "Claude by Anthropic plans and makes the edits, working from word-level speech-to-text. Previews and exports are rendered with Remotion." },
    ],
    related: ["ai-video-generator", "transcribe", "clean-audio"],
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
      { name: "Approve the plan", text: "Review the script, scenes and coin estimate." },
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
