import Link from "next/link";
import { Logo } from "@/ui/logo";
import { ThemeToggle } from "@/ui/theme";
import { AccountActions } from "./AccountActions";
import { ModelsMenu, TemplatesMenu } from "./MegaMenus";
import { MobileNav } from "./MobileNav";
import { ScrollRow } from "./ScrollRow";
import { ToolsMenu } from "./ToolsMenu";
import { menuModels, menuTemplates, shortcutLinks, toolNavGroups, type NavLink } from "./nav";

const LINK = "inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink";

export function SiteHeader() {
  const groups = toolNavGroups();
  const shortcuts = shortcutLinks();
  const models = menuModels();
  const templates = menuTemplates();
  const primary: NavLink[] = [
    ...shortcuts,
    { href: "/models", label: "Models" },
    { href: "/tools", label: "All features" },
    { href: "/templates", label: "Templates" },
    { href: "/pricing", label: "Pricing" },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md supports-[backdrop-filter]:bg-paper/70">
      <div className="page flex h-16 items-center gap-6">
        <Link href="/" aria-label="Vidy home" className="rounded-control">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          <ModelsMenu video={models.video} image={models.image} />
          {groups.length > 0 ? <ToolsMenu groups={groups} /> : null}
          <TemplatesMenu categories={templates.categories} total={templates.total} feature={templates.feature} />
          <Link href="/pricing" className={LINK}>
            Pricing
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <AccountActions />
          <MobileNav groups={groups} primary={primary} />
        </div>
      </div>
      <nav aria-label="Popular features" className="hidden border-t border-line/50 lg:block">
        <ScrollRow className="page h-10" label="features">
          {shortcuts.map((l) => (
            <li key={l.href} className="shrink-0">
              <Link href={l.href} className="inline-flex h-7 items-center rounded-full px-3 text-[13px] font-medium text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink">
                {l.label}
              </Link>
            </li>
          ))}
        </ScrollRow>
      </nav>
    </header>
  );
}
