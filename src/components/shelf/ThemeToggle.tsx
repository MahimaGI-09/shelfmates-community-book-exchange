import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

export function ThemeToggle({ night, onChange }: { night: boolean; onChange: (night: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={night}
      aria-label="Night mode"
      onClick={() => onChange(!night)}
      className="neu-inset relative h-9 w-[4.25rem] cursor-pointer rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={cn(
          "neu-raised-sm absolute top-1 left-1 grid size-7 place-items-center rounded-full transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
          night && "translate-x-8",
        )}
      >
        <Sun
          className={cn(
            "absolute size-4 transition-all duration-500",
            night ? "scale-50 rotate-90 opacity-0" : "opacity-100",
          )}
        />
        <Moon
          className={cn(
            "absolute size-4 transition-all duration-500",
            night ? "opacity-100" : "scale-50 -rotate-90 opacity-0",
          )}
        />
      </span>
    </button>
  );
}
