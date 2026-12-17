import type { FalUnit } from "../../src/lib/pricing";

/**
 * Prices taken from fal's model pages where the pricing API's single number
 * can't express the rule (audio surcharges, opaque "units"). The matching
 * tool estimate in src/lib/tools/fal-tools.ts applies the rest of the rule.
 * The sync never overwrites these; re-check the pages when fal changes prices.
 * per_usd rows hold 1.0: the tool estimate computes fal's dollar cost itself
 * from the price table in src/lib/tools/models/*.ts.
 * Checked 2026-12-16.
 */
const usd = (rule: string) => ({ unit: "per_usd" as const, unitPriceUsd: 1, rule });

export const DOCUMENTED_PRICES: Record<string, { unit: FalUnit; unitPriceUsd: number; rule: string }> = {
  "kling/v4/text-to-video": usd("$0.157/s 720p, $0.235/s 1080p, $0.549/s 4K (SDR)"),
  "kling/v4/image-to-video": usd("$0.157/s 720p, $0.235/s 1080p, $0.549/s 4K (SDR)"),
  "bytedance/seedance-2.5/flash/text-to-video": usd("$0.1345/s 480p, $0.3024/s 720p"),
  "bytedance/seedance-2.5/image-to-video": usd("$0.2205/s 480p, $0.4730/s 720p, $1.164/s 1080p"),
  "minimax/h3/text-to-video": usd("$0.06/s 768p, $0.13/s 2K, $0.16/s 4K"),
  "minimax/h3/image-to-video": usd("$0.06/s 768p, $0.13/s 2K, $0.16/s 4K"),
  "xai/grok-imagine-video/v1.5/text-to-video": usd("$0.08/s 480p, $0.14/s 720p, $0.25/s 1080p"),
  "xai/grok-imagine-video/v1.5/image-to-video": usd("$0.08/s 480p, $0.14/s 720p, $0.25/s 1080p, plus $0.01 per input image"),
  "blackforestlabs/flux-3.1/text-to-video": usd("$0.12/s 720p, $0.22/s 1080p, $0.28/s 1440p, $0.41/s 4K (list price)"),
  "blackforestlabs/flux-3.1/text-to-image": usd("$0.03 1K, $0.06 2K, $0.28 4K per image"),
  "blackforestlabs/flux-3.1/edit-image": usd("$0.03 1K, $0.06 2K, $0.28 4K per image"),
  "bytedance/seedream/v5.5/text-to-image": usd("$0.03 up to 2.6 MP, $0.0525 up to 4.6 MP per image"),
  "bytedance/seedream/v5.5/edit": usd("$0.03 up to 2.6 MP, $0.0525 up to 4.6 MP per output, plus $0.012 per input image per output"),
  "bria/rmbg-3": usd("$0.018 per image"),

  // Text, image, frames and reference to video (src/lib/tools/models/video-shared.ts holds the tables).
  "kling/v4.5-preview/text-to-video": usd("$0.049/s 480p draft, $0.197/s 1080p"),
  "kling/v4.5-preview/image-to-video": usd("$0.049/s 480p draft, $0.197/s 1080p"),
  "kling/v4/reference-to-video": usd("$0.157/s 720p, $0.235/s 1080p, $0.549/s 4K without video references"),
  "kling/v4/flash/text-to-video": usd("$0.094/s 720p"),
  "kling/v4/flash/image-to-video": usd("$0.094/s 720p"),
  "kling/v4/flash/reference-to-video": usd("$0.094/s 720p without video references"),
  "fal-ai/veo3.1": { unit: "per_second", unitPriceUsd: 0.4, rule: "$0.20/s silent, $0.40/s with audio at 720p/1080p; $0.40/$0.60 at 4K (tool scales seconds)" },
  "fal-ai/veo3.1/image-to-video": { unit: "per_second", unitPriceUsd: 0.4, rule: "$0.20/s silent, $0.40/s with audio at 720p/1080p; $0.40/$0.60 at 4K (tool scales seconds)" },
  "fal-ai/veo3.1/first-last-frame-to-video": usd("$0.20/s silent, $0.40/s with audio at 720p/1080p; $0.40/$0.60 at 4K"),
  "fal-ai/veo3.1/reference-to-video": usd("8 s clips: $0.20/s silent, $0.40/s with audio at 720p/1080p; $0.40/$0.60 at 4K"),
  "fal-ai/veo3.1/fast/first-last-frame-to-video": usd("$0.10/s silent, $0.15/s with audio at 720p/1080p; $0.30/$0.35 at 4K"),
  "fal-ai/veo3.1/fast/reference-to-video": usd("8 s clips: $0.10/s silent, $0.15/s with audio"),
  "fal-ai/veo3.1/lite": usd("720p $0.03/s silent, $0.05/s audio; 1080p $0.05/s silent, $0.08/s audio"),
  "fal-ai/veo3.1/lite/image-to-video": usd("720p $0.03/s silent, $0.05/s audio; 1080p $0.05/s silent, $0.08/s audio"),
  "fal-ai/veo3.1/lite/first-last-frame-to-video": usd("720p $0.03/s silent, $0.05/s audio; 1080p $0.05/s silent, $0.08/s audio"),
  "minimax/h3/reference-to-video": usd("$0.06/s 768p, $0.13/s 2K, $0.16/s 4K, plus $0.08 per reference image past 5"),
  "minimax/h3-max/text-to-video": usd("$0.05/s 480p, $0.08/s 768p, $0.16/s 1080p, on requested length + 0.7 s"),
  "minimax/h3-max/image-to-video": usd("$0.05/s 480p, $0.08/s 768p, $0.16/s 1080p, on requested length + 0.7 s"),
  "minimax/h3-max-turbo/text-to-video": usd("$0.025/s 480p, $0.04/s 768p, $0.08/s 1080p, on requested length + 0.7 s"),
  "minimax/h3-max-turbo/image-to-video": usd("$0.025/s 480p, $0.04/s 768p, $0.08/s 1080p, on requested length + 0.7 s"),
  "bytedance/seedance-2.5/us/text-to-video": usd("$0.2205/s 480p, $0.4730/s 720p, $1.164/s 1080p"),
  "bytedance/seedance-2.5/reference-to-video": usd("$0.2205/s 480p, $0.4730/s 720p, $1.164/s 1080p (image references only)"),
  "bytedance/seedance-2.5/flash/image-to-video": usd("$0.1345/s 480p, $0.3024/s 720p"),
  "bytedance/seedance-2.5/flash/reference-to-video": usd("$0.1345/s 480p, $0.3024/s 720p (image references only)"),
  "alibaba/wan-3.0/text-to-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p"),
  "alibaba/wan-3.0/image-to-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p"),
  "alibaba/wan-3.0/reference-to-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p"),
  "alibaba/happy-wan/text-to-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p (list price)"),
  "alibaba/happy-wan/image-to-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p (list price)"),
  "alibaba/happy-wan/reference-to-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p (list price, image references only)"),
  "pixverse/v7/text-to-video": usd("$0.03552/s 480p, $0.07104/s 720p, $0.14208/s 1080p, $0.2664/s 2K"),
  "pixverse/v7/image-to-video": usd("$0.03552/s 480p, $0.07104/s 720p, $0.14208/s 1080p, $0.2664/s 2K"),
  "pixverse/v7/reference-to-video": usd("$0.03552/s 480p, $0.07104/s 720p, $0.14208/s 1080p, $0.2664/s 2K (image references only)"),
  "lightricks/ltx-2.5/text-to-video/pro": usd("$0.12/s 720p, $0.17/s 1080p"),
  "lightricks/ltx-2.5/image-to-video/pro": usd("$0.12/s 720p, $0.17/s 1080p"),
  "lightricks/ltx-2.5/text-to-video/fast": usd("$0.09/s 720p, $0.13/s 1080p, $0.19/s 1440p, $0.30/s 4K"),
  "lightricks/ltx-2.5/image-to-video/fast": usd("$0.09/s 720p, $0.13/s 1080p, $0.19/s 1440p, $0.30/s 4K"),
  "xai/grok-imagine-video/v1.5/reference-to-video": usd("$0.08/s 480p, $0.14/s 720p, plus $0.01 per reference image"),
  "xai/grok-imagine-video/v1.5/lite/text-to-video": usd("$0.02/s 480p, $0.03/s 720p, $0.14/s 1080p"),
  "xai/grok-imagine-video/v1.5/lite/image-to-video": usd("$0.02/s 480p, $0.03/s 720p, $0.14/s 1080p, plus $0.01 per input image"),
  "google/gemini-omni-flash/v1.2/text-to-video": usd("$0.0273/s 360p, $0.0819/s 720p, $0.1229/s 1080p, $0.2457/s 4K, plus input tokens at $1.50/M (bounded)"),
  "google/gemini-omni-flash/v1.2/image-to-video": usd("$0.0273/s 360p, $0.0819/s 720p, $0.1229/s 1080p, $0.2457/s 4K, plus input tokens at $1.50/M (bounded)"),
  "fal-ai/vidu/q4/image-to-video": usd("$0.045/s 540p, $0.095/s 720p, $0.12/s 1080p, $0.19/s 2K, $0.39/s 4K"),
  "fal-ai/vidu/q4/reference-to-video": usd("$0.045/s 540p, $0.095/s 720p, $0.12/s 1080p, $0.19/s 2K, $0.39/s 4K"),
  "luma/agent/ray/v3.2/text-to-video": usd("5 s: $0.50 540p, $1.00 720p, $2.00 1080p; 10 s twice that"),
  "luma/agent/ray/v3.2/image-to-video": usd("5 s: $0.15 540p, $0.30 720p, $1.20 1080p"),
  "fal-ai/minimax/hailuo-2.3/pro/text-to-video": usd("$0.49 per video"),
  "fal-ai/minimax/hailuo-2.3/pro/image-to-video": usd("$0.49 per video"),
  "blackforestlabs/flux-3.1/image-to-video": usd("$0.12/s 720p, $0.22/s 1080p, $0.28/s 1440p, $0.41/s 4K (list price)"),
  "blackforestlabs/flux-3.1/reference-to-video": usd("$0.13/s 720p, $0.23/s 1080p, $0.30/s 1440p, $0.44/s 4K (list price)"),

  // Video edit (src/lib/tools/models/video-edit.ts holds the tables; checked 2026-12-17).
  "kling/v4/video-to-video/edit": usd("$0.094/s 720p, $0.141/s 1080p, $0.329/s 4K per billable second (input + output, min 2x output)"),
  "fal-ai/kling-video/o3/pro/video-to-video/edit": usd("$0.168 per second generated"),
  "alibaba/happy-wan/edit-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p on source + edit seconds (list price)"),
  "luma/agent/ray/v3.2/video-to-video": usd("5 s: $0.72 540p, $1.08 720p, $2.16 1080p; 10 s: $1.44, $2.16, $4.32 (SDR)"),
  "fal-ai/wan/v2.7/edit-video": usd("$0.10/s 720p, $0.15/s 1080p of output"),
  "kling/v4/flash/video-to-video": usd("$0.063/s 720p on output + max(input, output)"),
  "xai/grok-imagine-video/edit-video": usd("$0.05/s 480p, $0.07/s 720p of output, plus $0.01/s of input"),
  "blackforestlabs/flux-3/edit-video": usd("$0.03/s generated (720p)"),

  // Extend video (src/lib/tools/models/extend-video.ts).
  "blackforestlabs/flux-3/extend-video": usd("$0.41/s 720p, $0.53/s 1080p generated"),
  "alibaba/happy-wan/extend-video": usd("$0.05/s 480p, $0.10/s 720p, $0.20/s 1080p on new + source seconds (list price)"),
  "fal-ai/pixverse/v6/extend": usd("silent/audio per second: 360p $0.025/$0.035, 540p $0.035/$0.045, 720p $0.045/$0.060, 1080p $0.090/$0.115"),
  "minimax/h3-max-turbo/extend-video": usd("$0.025/s 480p, $0.04/s 768p, $0.08/s 1080p, $0.16/s 2K of requested continuation"),
  "fal-ai/ltx-2.3-quality/extend-video": usd("$0.0024075 per megapixel (w x h x requested frames, rounded up)"),

  // Motion transfer and swap (src/lib/tools/models/motion-transfer.ts, video-swap.ts).
  "fal-ai/kling-video/v3/pro/motion-control": usd("$0.168 per second"),
  "fal-ai/bytedance/dreamactor/v2": usd("$0.05 per second"),
  "fal-ai/pixverse/swap": usd("per 5 s: $0.15 360p/540p, $0.20 720p; doubled for inputs over 5 s"),

  // Sound effects for a video (src/lib/tools/models/video-sound.ts).
  "mirelo-ai/sfx2.0/video-to-audio": usd("$0.015 per second of audio per sample (one sample)"),
  "sonilo/v1.1/video-to-sound-effects": usd("$0.009 per second of output per sample (one sample)"),
  "fal-ai/kling-video/video-to-audio": usd("$0.035 per video"),

  // Video translation (src/lib/tools/models/video-dubbing.ts).
  "veed/dubbing/pro": usd("$0.18 per second of input video"),
  "veed/dubbing": usd("$0.11 per second of input video"),
  "fal-ai/elevenlabs/dubbing": usd("$0.60 per started minute"),
  "bytedance/seed-audio-1.5/video-translation": usd("$0.90 per minute (charged per started minute)"),

  // Image generation and editing (src/lib/tools/models/image-shared.ts holds the tables).
  "blackforestlabs/flux-3.1/fast/text-to-image": usd("$0.015 1K, $0.04 2K, $0.11 4K per image"),
  "blackforestlabs/flux-3.1/fast/edit-image": usd("$0.015 1K, $0.04 2K, $0.11 4K per image"),
  "ideogram/v4.6": usd("<=2K: $0.008 draft, $0.03 low, $0.06 medium, $0.10 high; >2K: $0.06, $0.12, $0.20 per image"),
  "ideogram/v4.6/edit": usd("<=2K: $0.008 draft, $0.03 low, $0.06 medium, $0.22 high; >2K: $0.06, $0.20, $0.60 per image"),
  "fal-ai/nano-banana-pro": usd("$0.15 per image, $0.30 at 4K"),
  "fal-ai/nano-banana-pro/edit": usd("$0.15 per image, $0.30 at 4K"),
  "kling/v4/text-to-image": usd("$0.063 2K, $0.094 4K, $0.157 8K per image"),
  "kling/v4/image-to-image": usd("$0.063 2K, $0.094 4K, $0.157 8K per image, plus $0.003 per reference image"),
  "bytedance/seedream/v5/pro/text-to-image": usd("$0.0675 up to 1536x1536, $0.135 up to 2048x2048 per image (tentative)"),
  "bytedance/seedream/v5/pro/edit": usd("$0.0675 up to 1536x1536, $0.135 up to 2048x2048, plus $0.0045 per extra input image (tentative)"),
  "krea/v3/text-to-image": usd("$0.03 at 1K, $0.06 above 1K per image"),
  "krea/v3/edit": usd("$0.03 at 1K, $0.06 above per image, plus $0.02 / $0.07 per reference image"),
  "alibaba/qwen-image-3/text-to-image": usd("$0.04 at 1K, $0.075 at 2K per image"),
  "alibaba/qwen-image-3/edit": usd("$0.04 at 1K, $0.075 at 2K per image"),
  "fal-ai/recraft/v4.1/pro/text-to-image": usd("$0.21 per image"),
  "fal-ai/recraft/v4.1/text-to-image": usd("$0.035 per image"),
  "fal-ai/veo3.1/fast": { unit: "per_second", unitPriceUsd: 0.1, rule: "$0.10/s silent, $0.15/s with audio, 720p/1080p" },
  "fal-ai/veo3.1/fast/image-to-video": { unit: "per_second", unitPriceUsd: 0.1, rule: "$0.10/s silent, $0.15/s with audio, 720p/1080p" },
  "fal-ai/elevenlabs/music": { unit: "per_minute", unitPriceUsd: 0.6, rule: "$0.60 per started minute of output" },

  // Music, relight and camera angle (src/lib/tools/models/music.ts, relight.ts, camera-angle.ts; checked 2026-12-17).
  "elevenlabs/music/v2.5": { unit: "per_minute", unitPriceUsd: 0.6, rule: "$0.60 per started minute of output" },
  "mureka/v9.5/generate/song": usd("$0.15 per song with lyrics, $0.50 from a prompt alone"),
  "fal-ai/stable-audio-3/medium/text-to-audio": usd("$0.0376 per track"),
  "fal-ai/flux-2-lora-gallery/multiple-angles": usd("$0.021 per processed megapixel (input resized to 1 MP, plus output)"),
  "topaz/upscale/image/precision": { unit: "per_image", unitPriceUsd: 0.08, rule: "$0.08 per started 24 MP of output" },
  "topaz/upscale/video/precision": { unit: "per_second", unitPriceUsd: 0.02, rule: "$0.20 per 10 s at 1080p/30 fps output; $0.10 at 720p, $0.50 at 4K, 60 fps doubles" },
};
