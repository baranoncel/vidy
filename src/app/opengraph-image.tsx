import { ImageResponse } from "next/og";

export const alt = "Vidy: AI video generator and editor";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SIGNAL = "#DFFF1A";
const INK = "#09090b";

// Shared social preview for every page until pages get their own.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: INK, color: "#f7f7f2", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 44, fontWeight: 800, letterSpacing: -2 }}>
          <svg width="64" height="64" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="9" fill={SIGNAL} />
            <path d="M6.5 8.5h8.3L16 12.2 17.2 8.5h8.3L16 24.8z" fill={INK} />
          </svg>
          vidy
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 900, lineHeight: 0.95, letterSpacing: -4, textTransform: "uppercase" }}>
            Make the video you&nbsp;<span style={{ color: SIGNAL }}>picture</span>
          </div>
          <div style={{ fontSize: 32, color: "rgba(247,247,242,0.7)" }}>AI video and image generation with the newest models, plus an AI editor.</div>
        </div>
        <div style={{ fontSize: 26, color: "rgba(247,247,242,0.5)" }}>vidy.ai</div>
      </div>
    ),
    size,
  );
}
