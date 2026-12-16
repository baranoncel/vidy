import type { ToolPage } from "./types";

export const SUBTITLE_TOOLS: ToolPage[] = [
  {
    slug: "transcribe",
    name: "Transcribe video to text",
    category: "subtitles",
    status: "live",
    runner: { kind: "fal", toolId: "transcribe" },
    title: "Transcribe Video to Text, with SRT and VTT",
    description: "Turn speech in any video or audio file into text with word-level timestamps and speaker labels. Download TXT, SRT or VTT subtitle files.",
    h1: "Transcribe video and audio to text",
    tagline: "Accurate text with timestamps for every word, ready as a transcript or subtitle file.",
    intro: [
      "Upload a video or recording and ElevenLabs Scribe writes down what was said, detects the language and marks who is speaking. Every word has a start and end time, which is what makes precise subtitles and text-based editing possible.",
      "Download plain text for notes and articles, or SRT and VTT files for YouTube, Vimeo and video players. From a video, only the sound is uploaded: it is taken out in your browser first.",
    ],
    steps: [
      { name: "Upload the file", text: "MP4, MOV, WebM, MP3, WAV or M4A, up to 30 minutes." },
      { name: "Transcribe", text: "The language is detected automatically and speakers are labelled." },
      { name: "Download", text: "Copy the text, or download TXT, SRT or VTT." },
    ],
    highlights: [
      { title: "Word-level timing", text: "Each word carries its own timestamp." },
      { title: "Speaker labels", text: "Tells apart who said what in interviews and podcasts." },
      { title: "Subtitle files", text: "SRT and VTT for YouTube and any web player." },
    ],
    faq: [
      { q: "Which languages can it transcribe?", a: "ElevenLabs Scribe recognizes speech in more than 90 languages and detects the spoken language automatically." },
      { q: "What files can I download?", a: "A plain text transcript, an SRT subtitle file and a WebVTT (.vtt) file." },
      { q: "How is it priced?", a: "By the minute of audio, measured from your file. The cost is shown before you start." },
      { q: "Do you upload my whole video?", a: "No. Your browser takes the sound out of the video and only that audio is uploaded, which is faster and keeps the picture on your device." },
    ],
    related: ["clean-audio", "text-to-speech", "lip-sync"],
  },
];
