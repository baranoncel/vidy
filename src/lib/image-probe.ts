import "server-only";
import { imageSize } from "image-size";

/** PNG, WebP and most JPEGs (EXIF included) carry their size in the first few KB; 256 KB covers large EXIF blocks. */
const HEADER_BYTES = 256 * 1024;

export interface ImageInfo {
  width: number;
  height: number;
}

/** Image dimensions from a range request of the file's header, so pricing never trusts a client-sent size. */
export async function probeImage(url: string): Promise<ImageInfo> {
  const res = await fetch(url, { headers: { Range: `bytes=0-${HEADER_BYTES - 1}` } });
  if (!res.ok) throw new Error(`Image request failed with ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return imageSizeOf(bytes);
}

export function imageSizeOf(bytes: Uint8Array): ImageInfo {
  const size = imageSize(bytes);
  if (!size.width || !size.height) throw new Error("Could not read the image size");
  // EXIF orientations 5-8 rotate by 90 degrees, so the displayed sides swap.
  const rotated = size.orientation !== undefined && size.orientation >= 5;
  return rotated ? { width: size.height, height: size.width } : { width: size.width, height: size.height };
}
