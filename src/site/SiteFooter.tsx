import Link from "next/link";
import { LogoMark } from "@/ui/logo";
import { toolNavGroups } from "./nav";

const COMPANY = [
  { href: "/pricing", label: "Pricing" },
  { href: "/tools", label: "All tools" },
  { href: "/terms", label: "Terms of service" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/refund", label: "Refund policy" },
];

export function SiteFooter() {
  const groups = toolNavGroups();
  return (
    <footer className="mt-[var(--space-section)] border-t border-line bg-surface-2/60">
      <div className="page grid gap-12 py-16 md:grid-cols-[1.2fr_3fr]">
        <div className="grid content-start gap-4">
          <LogoMark className="size-9" />
          <p className="max-w-xs text-sm leading-relaxed text-ink-3">
            The online video editor with an AI editing agent. Made for people who would rather describe the edit than drag every cut.
          </p>
        </div>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {groups.map((g) => (
            <nav key={g.id} aria-label={g.name} className="grid content-start gap-2.5">
              <p className="eyebrow">{g.name}</p>
              <ul className="grid gap-2">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-ink-2 transition-colors hover:text-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <nav aria-label="Company" className="grid content-start gap-2.5">
            <p className="eyebrow">Vidy</p>
            <ul className="grid gap-2">
              {COMPANY.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink-2 transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      <div className="page flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-[13px] text-ink-3">
        <p>&copy; {new Date().getFullYear()} Vidy</p>
        <p>
          AI by fal and Anthropic. Video rendering by Remotion.
        </p>
      </div>
    </footer>
  );
}
