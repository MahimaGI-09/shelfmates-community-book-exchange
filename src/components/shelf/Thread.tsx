import { useEffect, useRef, useState } from "react";

/** A looping line down the side of the survey that draws itself as you scroll. */
export function Thread() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => setHeight(Math.round(svg.clientHeight));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const path = pathRef.current;
    if (!svg || !path) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      path.style.strokeDashoffset = "0";
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = svg.getBoundingClientRect();
      const reach = window.innerHeight * 0.62 - rect.top;
      const progress = Math.min(1, Math.max(0, reach / Math.max(1, rect.height)));
      path.style.strokeDashoffset = String(1 - progress);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  const total = Math.max(height, 1);
  const waves = Math.max(2, Math.round(total / 380));
  const step = total / waves;
  let d = "M 32 0";
  for (let i = 0; i < waves; i++) {
    const y = i * step;
    const side = i % 2 === 0 ? 62 : 2;
    d += ` C ${side} ${y + step * 0.3}, ${side} ${y + step * 0.7}, 32 ${y + step}`;
  }

  return (
    <svg
      ref={svgRef}
      aria-hidden
      viewBox={`0 0 64 ${total}`}
      className="pointer-events-none absolute top-0 left-0 hidden h-full w-16 overflow-visible md:block"
    >
      <path
        d={d}
        fill="none"
        className="stroke-foreground/10"
        strokeWidth={3}
        strokeLinecap="round"
      />
      <path
        ref={pathRef}
        d={d}
        fill="none"
        pathLength={1}
        strokeDasharray="1 1"
        className="stroke-accent"
        strokeWidth={3}
        strokeLinecap="round"
        style={{ strokeDashoffset: 1 }}
      />
    </svg>
  );
}
