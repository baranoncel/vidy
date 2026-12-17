"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

export const THEME_STORAGE_KEY = "vidy-theme";

export type ThemeChoice = "dark" | "light" | "system";

/**
 * Runs before first paint (inlined in <head>) so a dark-theme user never
 * sees a light flash. Dark is the default (the server renders class="dark");
 * an explicit light choice, or "system" on a light device, removes it.
 */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||(t==="system"&&matchMedia("(prefers-color-scheme: light)").matches))document.documentElement.classList.remove("dark")}catch(e){}`;

const THEME_EVENT = "vidy-theme-change";

function storedChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "system" ? v : "dark";
  } catch {
    return "dark";
  }
}

const prefersLight = () => window.matchMedia("(prefers-color-scheme: light)").matches;

/** Saves the choice and applies it now. */
export function setThemeChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Private mode: the choice lasts for this page view only.
  }
  document.documentElement.classList.toggle("dark", choice === "dark" || (choice === "system" && !prefersLight()));
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribeChoice(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  // A device switching between light and dark moves a "system" choice with it.
  const onMedia = () => {
    if (storedChoice() === "system") setThemeChoice("system");
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onMedia);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onMedia);
  };
}

/** The saved theme choice; dark on the server and before hydration. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribeChoice, storedChoice, () => "dark");
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

const isDark = () => document.documentElement.classList.contains("dark");

export function ThemeToggle({ className }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => true);
  const toggle = () => setThemeChoice(isDark() ? "light" : "dark");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn("grid size-9 place-items-center rounded-control text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink", className)}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
