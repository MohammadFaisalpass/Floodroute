import { useState } from "react";
import { BellRing, ClipboardList, Droplets, LayoutDashboard, LifeBuoy, Languages, Map as MapIcon, Menu, Route as RouteIcon, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/lib/prefs";

export const DEFAULT_NAV = [
  { id: "dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { id: "map", labelKey: "nav.map", icon: MapIcon },
  { id: "reports", labelKey: "nav.reports", icon: ClipboardList },
  { id: "routes", labelKey: "nav.routes", icon: RouteIcon },
  { id: "alerts", labelKey: "nav.alerts", icon: BellRing },
  { id: "shelters", labelKey: "nav.shelters", icon: LifeBuoy },
];

function Brand({ rail }) {
  const { t } = usePrefs();
  return (
    <div className={cn("flex items-center gap-3 px-4 py-5", rail && "justify-center px-0 lg:justify-start lg:px-4")}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--fr-accent)] text-white"><Droplets className="h-5 w-5" /></span>
      <span className={cn("leading-tight", rail && "hidden lg:block")}>
        <span className="block text-base font-semibold text-white">FloodRoute</span>
        <span className="block text-xs text-[var(--fr-navy-ink)]">{t("app.tagline")}</span>
      </span>
    </div>
  );
}

function NavList({ items, active, onSelect, rail }) {
  const { t } = usePrefs();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1 px-3">
      {items.map(({ id, labelKey, icon: Icon }) => {
        const on = id === active;
        return (
          <button key={id} type="button" title={t(labelKey)} aria-current={on ? "page" : undefined} onClick={() => onSelect?.(id)}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[var(--fr-navy-ink)] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]",
              on && "bg-white/15 text-white",
              rail && "justify-center px-0 lg:justify-start lg:px-3",
            )}>
            {on && <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-[var(--fr-accent)]" />}
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span className={cn(rail && "hidden lg:inline")}>{t(labelKey)}</span>
          </button>
        );
      })}
    </nav>
  );
}

function LiveFooter({ rail }) {
  const { t } = usePrefs();
  return (
    <div className={cn("mt-auto flex items-center gap-2 px-5 pb-5 text-xs text-[var(--fr-navy-ink)]", rail && "justify-center px-0 lg:justify-start lg:px-5")}>
      <span className="fr-live-dot" />
      <span className={cn(rail && "hidden lg:inline")}>{t("live")}</span>
    </div>
  );
}

// Navy sidebar: full on desktop (lg+), icon rail on tablet (md), slide-out drawer on mobile.
// Works with any router: pass `active` and `onSelect(id)` and navigate inside onSelect.
export function AppShell({ items = DEFAULT_NAV, active = "dashboard", onSelect, title, actions, children }) {
  const [open, setOpen] = useState(false);
  const { t, lang, setLang, lowData, setLowData } = usePrefs();

  return (
    <div className={cn("fr-app min-h-screen bg-[var(--fr-bg)] text-slate-900", lowData && "fr-lowdata")}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col bg-[var(--fr-navy)] md:flex lg:w-64">
        <Brand rail />
        <NavList items={items} active={active} onSelect={onSelect} rail />
        <LiveFooter rail />
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-72 flex-col border-0 bg-[var(--fr-navy)] p-0">
          <SheetTitle className="sr-only">FloodRoute</SheetTitle>
          <SheetDescription className="sr-only">{t("app.tagline")}</SheetDescription>
          <Brand />
          <NavList items={items} active={active} onSelect={(id) => { setOpen(false); onSelect?.(id); }} />
          <LiveFooter />
        </SheetContent>
      </Sheet>

      <div className="md:pl-[72px] lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-white/90 px-3 backdrop-blur sm:px-5">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu className="h-5 w-5" /></Button>
          <h1 className="truncate text-base font-semibold text-[var(--fr-navy)] sm:text-lg">{title ?? t("nav.dashboard")}</h1>
          <div className="ml-auto flex items-center gap-1">
            {actions}
            <Button variant={lowData ? "secondary" : "ghost"} size="icon" aria-pressed={lowData} title={t("prefs.lowdata")} aria-label={t("prefs.lowdata")} onClick={() => setLowData(!lowData)}>
              <Zap className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" title={t("prefs.lang")} aria-label={t("prefs.lang")} onClick={() => setLang(lang === "en" ? "bn" : "en")}>
              <Languages className="mr-1.5 h-4 w-4" />{lang === "en" ? "বাংলা" : "English"}
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] p-3 sm:p-5">{children}</main>
      </div>
      <Toaster richColors position="top-right" theme="light" />
    </div>
  );
}
