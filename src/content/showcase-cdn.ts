/** Where showcase media lives. Its own module so the media lists can build URLs without a circular import. */
export const SHOWCASE_CDN = "https://cdn.vidy.ai/showcase";

/** The URL of a file republished under a new key, showcase/<id>/<name>: CDN keys are never overwritten. */
export function republished(id: string, name: string): string {
  return `${SHOWCASE_CDN}/${id}/${name}`;
}
