import { ImageResponse } from "next/og";

export const alt = "Vidy — Agentic AI Video Studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Shared social preview for every page until pages get their own.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #0b0b10 0%, #17122b 55%, #0b0b10 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40, fontWeight: 700 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "linear-gradient(135deg, #8b5cf6, #3b82f6)",
              display: "flex",
            }}
          />
          vidy
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Agentic AI Video Studio</div>
          <div style={{ fontSize: 32, color: "rgba(255,255,255,0.7)" }}>
            Generate, edit, dub and caption video with AI agents.
          </div>
        </div>
        <div style={{ fontSize: 26, color: "rgba(255,255,255,0.55)" }}>vidy.ai</div>
      </div>
    ),
    size,
  );
}
