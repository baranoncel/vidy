import { modelLogo, modelMaker } from "@/lib/model-logos";
import { cn } from "@/lib/utils";

/** The model's own logo on a white tile, like an app icon; initials when no logo is on file. */
export function ModelMark({ slug, className }: { slug: string; className?: string }) {
  const logo = modelLogo(slug);
  if (logo) {
    return (
      <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-[9px] bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
        <img src={logo} alt="" width={18} height={18} className="size-[58%]" />
      </span>
    );
  }
  const initials = modelMaker(slug)
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return (
    <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-[9px] bg-white/15 text-[11px] font-bold tracking-tight", className)}>
      {initials}
    </span>
  );
}
