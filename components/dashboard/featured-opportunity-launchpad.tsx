"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  ExternalLink,
  GraduationCap,
  Orbit,
  Pause,
  Play,
  Rocket,
  Satellite,
  Sparkles,
} from "lucide-react";
import type { FeaturedOpportunity } from "@/lib/featured-opportunities";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const iconByOpportunity = {
  lspace: Rocket,
  "nvidia-ignite": Cpu,
  "google-step": GraduationCap,
} as const;

const accentByOpportunity = {
  lspace: {
    badge: "border-cyan-300/30 bg-cyan-300/10 text-cyan-100",
    glow: "from-cyan-200 via-blue-400 to-indigo-900 shadow-[0_0_70px_rgba(34,211,238,0.35)]",
    icon: "text-cyan-100 drop-shadow-[0_0_12px_rgba(165,243,252,0.8)]",
  },
  "nvidia-ignite": {
    badge: "border-lime-300/30 bg-lime-300/10 text-lime-100",
    glow: "from-lime-200 via-emerald-400 to-slate-900 shadow-[0_0_70px_rgba(163,230,53,0.30)]",
    icon: "text-lime-100 drop-shadow-[0_0_12px_rgba(217,249,157,0.75)]",
  },
  "google-step": {
    badge: "border-amber-300/30 bg-amber-300/10 text-amber-100",
    glow: "from-amber-200 via-rose-400 to-indigo-900 shadow-[0_0_70px_rgba(251,191,36,0.28)]",
    icon: "text-amber-100 drop-shadow-[0_0_12px_rgba(253,230,138,0.75)]",
  },
} as const;

const ROTATION_INTERVAL_MS = 6500;

export function FeaturedOpportunityLaunchpad({ opportunities }: { opportunities: readonly FeaturedOpportunity[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualPause, setManualPause] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const opportunity = opportunities[activeIndex];
  const OpportunityIcon = iconByOpportunity[opportunity.id];
  const accent = accentByOpportunity[opportunity.id];
  const isPaused = manualPause || isInteracting || reduceMotion;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % opportunities.length);
    }, ROTATION_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [isPaused, opportunities.length]);

  const showPrevious = () => {
    setActiveIndex((current) => (current - 1 + opportunities.length) % opportunities.length);
  };

  const showNext = () => {
    setActiveIndex((current) => (current + 1) % opportunities.length);
  };

  return (
    <section
      className="space-launch-panel mb-7 overflow-hidden rounded-2xl border border-cyan-300/20 px-6 py-7 text-white shadow-2xl shadow-indigo-950/20 md:px-9 md:py-9"
      aria-roledescription="carousel"
      aria-label="Featured opportunity launchpad"
      onMouseEnter={() => setIsInteracting(true)}
      onMouseLeave={() => setIsInteracting(false)}
      onFocusCapture={() => setIsInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsInteracting(false);
      }}
    >
      <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="max-w-3xl">
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge className="border-cyan-300/30 bg-cyan-300/10 text-cyan-100 hover:bg-cyan-300/15">
              <Satellite className="size-3" />
              Rotating opportunity launchpad
            </Badge>
            <Badge className={cn(accent.badge, "hover:bg-white/10")}>
              {opportunity.status === "Applications open" ? <CheckCircle2 className="size-3" /> : <Sparkles className="size-3" />}
              {opportunity.status}
            </Badge>
          </div>

          <div key={opportunity.id} className="launchpad-slide">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-cyan-200">
              {opportunity.organization} · {opportunity.watchLabel}
            </p>
            <p className="mt-3 text-sm font-medium text-slate-300">{opportunity.name}</p>
            <h2 className="mt-1 max-w-2xl text-balance text-3xl font-semibold tracking-tight md:text-4xl">
              {opportunity.headline}
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-200 md:text-base">{opportunity.description}</p>
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-300">
              <GraduationCap className="size-3.5" />
              {opportunity.eligibility}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="bg-cyan-300 text-slate-950 hover:bg-cyan-200">
                <a href={opportunity.primaryAction.href} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-4" />
                  {opportunity.primaryAction.label}
                </a>
              </Button>
              <Button asChild variant="outline" className="border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white">
                <a href={opportunity.secondaryAction.href} target="_blank" rel="noopener noreferrer">
                  <BookOpen className="size-4" />
                  {opportunity.secondaryAction.label}
                </a>
              </Button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2" aria-label="Choose a featured opportunity">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              onClick={showPrevious}
              aria-label="Previous featured opportunity"
            >
              <ArrowLeft />
            </Button>
            {opportunities.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "h-2.5 rounded-full transition-[width,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200",
                  index === activeIndex ? "w-8 bg-cyan-200" : "w-2.5 bg-white/35 hover:bg-white/60",
                )}
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${item.name}`}
                aria-current={index === activeIndex ? "true" : undefined}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              onClick={showNext}
              aria-label="Next featured opportunity"
            >
              <ArrowRight />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-1 text-slate-300 hover:bg-white/10 hover:text-white"
              onClick={() => setManualPause((current) => !current)}
              aria-label={manualPause ? "Resume automatic rotation" : "Pause automatic rotation"}
            >
              {manualPause ? <Play /> : <Pause />}
              {manualPause ? "Resume" : "Pause"}
            </Button>
            <span className="ml-auto font-mono text-xs text-slate-400">
              {String(activeIndex + 1).padStart(2, "0")} / {String(opportunities.length).padStart(2, "0")}
            </span>
          </div>

          <a
            href="https://www.nasa.gov/people/nicole-stott/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex max-w-full items-start gap-2 text-xs leading-5 text-slate-300 transition-colors hover:text-cyan-200"
          >
            <Orbit className="mt-0.5 size-3.5 shrink-0" />
            Orbital visual direction inspired by astronaut-artist Nicole Stott
          </a>
        </div>

        <div className="relative hidden min-h-64 place-items-center lg:grid" aria-hidden="true">
          <div className="absolute size-60 rounded-full border border-cyan-200/20" />
          <div className="absolute size-44 rotate-45 rounded-full border border-violet-200/25" />
          <div key={`${opportunity.id}-glow`} className={cn("launchpad-orb absolute size-28 rounded-full bg-gradient-to-br", accent.glow)} />
          <div className="absolute right-8 top-8 size-2 rounded-full bg-amber-200 shadow-[0_0_20px_rgba(253,230,138,0.9)]" />
          <OpportunityIcon
            key={`${opportunity.id}-icon`}
            className={cn("launchpad-icon absolute left-12 top-14 size-8 rotate-45", accent.icon)}
          />
        </div>
      </div>
    </section>
  );
}
