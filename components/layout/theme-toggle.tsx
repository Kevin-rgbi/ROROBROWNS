"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => undefined, () => true, () => false);
  const dark = resolvedTheme === "dark";
  return (
    <Button variant="ghost" size="icon" aria-label={mounted ? `Switch to ${dark ? "light" : "dark"} mode` : "Toggle color theme"} onClick={() => setTheme(dark ? "light" : "dark")} disabled={!mounted}>
      {mounted && dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
