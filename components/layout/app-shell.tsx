"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrainCircuit, FolderKanban, Gauge, History, KeyRound, LockKeyhole, Menu, Radar, Rocket, SearchCheck, Settings, SlidersHorizontal, Telescope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { describeRefreshSchedule } from "@/lib/refresh/status";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/", label: "Overview", icon: Gauge },
  { href: "/opportunities", label: "Opportunities", icon: Telescope },
];
const adminNavigation = [
  { href: "/applications", label: "My applications", icon: FolderKanban },
  { href: "/admin", label: "Admin", icon: SlidersHorizontal },
  { href: "/admin/resume", label: "AI resume", icon: BrainCircuit },
  { href: "/admin/sources", label: "Sources", icon: Radar },
  { href: "/admin/discovery", label: "Discovery control", icon: SearchCheck },
  { href: "/admin/keywords", label: "Keywords", icon: KeyRound },
  { href: "/admin/refresh-runs", label: "Refresh history", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const showAdmin = pathname.startsWith("/admin") || pathname.startsWith("/settings") || pathname.startsWith("/applications");
  const items = showAdmin ? [...navigation, ...adminNavigation] : [...navigation, { href: "/login", label: "Admin sign in", icon: LockKeyhole }];
  return (
    <nav aria-label="Primary navigation" className="space-y-1">
      {items.map(({ href, label, icon: Icon }, index) => {
        const active = href === "/" ? pathname === href : pathname.startsWith(href);
        return (
          <div key={href} className={index === navigation.length ? "pt-5" : undefined}>
            {index === navigation.length && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{showAdmin ? "Workspace" : "Private"}</p>}
            <Link href={href} className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", active && "bg-primary/10 text-primary", mobile && "py-3")}>
              <Icon className="size-4" aria-hidden="true" />{label}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden border-r bg-background/80 px-4 py-6 backdrop-blur lg:sticky lg:top-0 lg:block lg:h-screen">
        <Link href="/" className="mb-8 flex items-center gap-3 px-2 text-sm font-semibold">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground shadow-[0_0_22px_color-mix(in_oklab,var(--primary)_35%,transparent)]"><Rocket className="size-4" /></span>
          <span><span className="block">Opportunity</span><span className="text-muted-foreground">Monitor</span></span>
        </Link>
        <NavLinks />
        <div className="absolute bottom-6 left-4 right-4 rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2 text-xs font-medium"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-cyan-400 opacity-50" /><span className="relative inline-flex size-2 rounded-full bg-cyan-400" /></span>Mission scan online</div>
          <p className="mt-1 text-[11px] text-muted-foreground">{describeRefreshSchedule()}</p>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-background/85 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <Sheet>
              <SheetTrigger asChild><Button className="lg:hidden" variant="ghost" size="icon" aria-label="Open navigation"><Menu className="size-5" /></Button></SheetTrigger>
              <SheetContent side="left" className="w-72 p-5">
                <SheetHeader className="text-left"><SheetTitle>Opportunity Monitor</SheetTitle><SheetDescription>Your search, scored and organized.</SheetDescription></SheetHeader>
                <div className="mt-6"><NavLinks mobile /></div>
              </SheetContent>
            </Sheet>
            <div className="hidden sm:block"><p className="text-sm font-semibold">Search signal</p><p className="text-xs text-muted-foreground">NYC · Remote · Space/STEM · Undergrad</p></div>
          </div>
          <div className="flex items-center gap-2"><ThemeToggle /><Button asChild size="sm"><Link href="/opportunities"><span className="sm:hidden">Browse</span><span className="hidden sm:inline">Browse matches</span></Link></Button></div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
