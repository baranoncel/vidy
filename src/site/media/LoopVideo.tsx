"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface LoopVideoProps {
  src: string;
  poster: string;
  width: number;
  height: number;
  /** Accessible description of what the clip shows. */
  label: string;
  className?: string;
  /** Start loading immediately (hero) instead of when the clip nears the viewport. */
  eager?: boolean;
  /** The full file with its soundtrack; a SoundButton in the same [data-media] box switches to it. */
  soundSrc?: string;
}

/**
 * A silent, looping clip that only plays while it is on screen. With reduced
 * motion it stays on its poster. Nothing downloads until it is near view.
 */
export function LoopVideo({ src, poster, width, height, label, className, eager = false, soundSrc }: LoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  // Long grids (216 templates) would fetch every poster at once: posters
  // load a screen ahead of view instead, like lazy images.
  const [near, setNear] = useState(eager);

  useEffect(() => {
    const video = ref.current;
    if (!video || near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !reduced.matches) {
          if (!video.src) video.src = src;
          void video.play().catch(() => undefined); // autoplay can be refused; the poster stays
        } else {
          video.pause();
        }
      },
      { rootMargin: eager ? "0px" : "200px 0px" },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [src, eager]);

  return (
    <video
      ref={ref}
      poster={near ? poster : undefined}
      width={width}
      height={height}
      muted
      loop
      playsInline
      preload={eager ? "auto" : "none"}
      aria-label={label}
      data-sound-src={soundSrc}
      className={cn("block h-auto w-full bg-[#111] object-cover", className)}
    />
  );
}
