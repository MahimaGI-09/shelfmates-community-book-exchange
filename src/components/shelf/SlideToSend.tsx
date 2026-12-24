import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { cn } from "@/lib/utils";

type Status = "idle" | "sending" | "done";

const KNOB = 60;
const PAD = 6;

/** A coral track: drag the knob to the end (or press Enter on it) to send. */
export function SlideToSend({
  status,
  onSend,
  label = "Slide to send",
}: {
  status: Status;
  onSend: () => void;
  label?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; max: number } | null>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [max, setMax] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => setMax(track.clientWidth - KNOB - PAD * 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  const locked = status !== "idle";
  const position = locked ? max : x;
  const progress = max > 0 ? position / max : 0;

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (locked) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX - x, max };
    setDragging(true);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    setX(Math.min(drag.current.max, Math.max(0, event.clientX - drag.current.startX)));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const reached = x >= drag.current.max * 0.9;
    drag.current = null;
    setDragging(false);
    setX(0);
    if (reached) onSend();
  };

  return (
    <div
      ref={trackRef}
      className={cn(
        "relative h-[72px] w-full max-w-[520px] overflow-hidden rounded-full bg-coral select-none",
        "shadow-(--shadow-coral)",
      )}
    >
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-full bg-foreground/10"
        style={{
          width: position + KNOB + PAD * 2,
          transition: dragging ? "none" : "width .5s cubic-bezier(.2,.8,.2,1)",
        }}
      />
      <div
        aria-live="polite"
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center gap-2.5 font-display text-xl font-semibold tracking-wide text-coral-foreground sm:text-[22px]",
          !locked && "pl-14",
        )}
        style={{ opacity: locked ? 1 : 1 - Math.min(1, progress * 1.6) }}
      >
        {status === "done" ? (
          <>
            <Check className="size-7" strokeWidth={2.5} /> Sent
          </>
        ) : status === "sending" ? (
          "Sending…"
        ) : (
          <>
            {label}
            <ArrowRight className="nudge size-5" />
          </>
        )}
      </div>
      <button
        type="button"
        aria-label={label}
        disabled={locked}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={(event) => {
          // Keyboard and assistive tech activate without dragging
          if (event.detail === 0 && !locked) onSend();
        }}
        className={cn(
          "absolute top-1.5 left-1.5 grid size-[60px] touch-none place-items-center rounded-full bg-background text-foreground outline-hidden",
          "shadow-[0_6px_14px_oklch(0_0_0/0.22)] focus-visible:ring-3 focus-visible:ring-foreground",
          locked ? "cursor-default opacity-0" : "cursor-grab active:cursor-grabbing",
        )}
        style={{
          transform: `translateX(${position}px)`,
          transition: dragging
            ? "none"
            : "transform .5s cubic-bezier(.2,.8,.2,1), opacity .3s ease",
        }}
      >
        {status === "sending" ? (
          <LoaderCircle className="size-6 animate-spin" />
        ) : (
          <ArrowRight className="size-6" strokeWidth={2.5} />
        )}
      </button>
    </div>
  );
}
