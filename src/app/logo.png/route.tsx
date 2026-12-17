/** /logo.png: the brand mark as a square PNG, for Organization JSON-LD and anything that cannot take SVG. */
import { ImageResponse } from "next/og";
import { LOGO } from "@/lib/seo";
import { BrandMark } from "@/lib/seo-brand";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        <BrandMark size={LOGO.size} />
      </div>
    ),
    { width: LOGO.size, height: LOGO.size, headers: { "cache-control": "public, max-age=86400, s-maxage=86400" } },
  );
}
