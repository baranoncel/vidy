import Link from "next/link";
import { Check } from "lucide-react";
import { Logo } from "@/ui/logo";

const POINTS = [
  "The full editor, free, with 720p exports",
  "500 computational credits to try the AI tools",
  "An editing agent that shows every change it makes",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <main id="main" className="flex flex-col px-[var(--page-gutter)] py-8">
        <Link href="/" aria-label="Vidy home" className="self-start rounded-control">
          <Logo />
        </Link>
        <div className="mx-auto grid w-full max-w-sm flex-1 content-center py-12">{children}</div>
      </main>
      <aside className="surface-editor relative hidden overflow-hidden bg-paper p-12 text-ink lg:grid lg:content-end">
        <div aria-hidden="true" className="absolute -left-32 -top-32 size-[28rem] rounded-full bg-signal/12 blur-3xl" />
        <div className="relative grid max-w-md gap-8">
          <p className="display text-[clamp(2.4rem,1.6rem+2.4vw,4rem)]">Describe the edit. Watch it happen.</p>
          <ul className="grid gap-3 text-ink-2">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-signal" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
