"use client";

import { useEffect } from "react";

const LOADED = "data-loaded";
const MEDIA = "img, video";

type Media = HTMLImageElement | HTMLVideoElement;

function isMedia(node: Element): node is Media {
  return node instanceof HTMLImageElement || node instanceof HTMLVideoElement;
}

function markLoaded(el: Element): void {
  el.setAttribute(LOADED, "");
}

/** A video counts as loaded once its poster or its first frame is ready. */
function watchVideo(video: HTMLVideoElement): void {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return markLoaded(video);
  const poster = video.getAttribute("poster");
  if (!poster) return; // the loadedmetadata / error listener on the document finishes it
  const probe = new Image();
  probe.onload = probe.onerror = () => markLoaded(video);
  probe.src = poster;
}

/** Marks media that is already loaded, and sets up the rest to be marked when it is. */
function check(el: Media): void {
  if (el.hasAttribute(LOADED)) return;
  if (el instanceof HTMLImageElement) {
    if (el.complete) markLoaded(el); // loaded, or failed: either way the shimmer stops
    return;
  }
  watchVideo(el);
}

function checkTree(root: ParentNode): void {
  root.querySelectorAll<Media>(MEDIA).forEach(check);
}

/**
 * Drives the skeleton shimmer that globals.css puts on every image and video
 * until it loads. It is mounted once in the root layout and adds
 * data-loaded to media as it finishes, so no page has to opt in. It runs
 * after hydration: the attribute is never in server HTML.
 */
export function MediaSkeleton(): null {
  useEffect(() => {
    const onDone = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && isMedia(target)) markLoaded(target);
    };
    // load and error do not bubble, so listen in the capture phase.
    const events = ["load", "error", "loadeddata", "loadedmetadata"] as const;
    events.forEach((name) => document.addEventListener(name, onDone, true));

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes") {
          // A new source means new loading: show the skeleton again.
          const el = record.target as Element;
          if (isMedia(el)) {
            el.removeAttribute(LOADED);
            check(el);
          }
          continue;
        }
        record.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (isMedia(node)) check(node);
          else checkTree(node);
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "poster"] });

    checkTree(document);
    return () => {
      events.forEach((name) => document.removeEventListener(name, onDone, true));
      observer.disconnect();
    };
  }, []);
  return null;
}
