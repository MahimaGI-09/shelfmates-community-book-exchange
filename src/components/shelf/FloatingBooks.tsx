import { useEffect, useRef, type CSSProperties } from "react";

import bookCoral from "@/assets/book-coral.webp.asset.json";
import bookStack from "@/assets/book-stack.webp.asset.json";
import duckReader from "@/assets/duck-reader.webp.asset.json";
import { cn } from "@/lib/utils";

const ITEMS = [
  {
    src: bookStack.url,
    alt: "A stack of three books floating in the pool",
    className: "left-[4%] bottom-[-9%] w-[34%] sm:left-[14%] sm:w-[23%] sm:bottom-[-14%]",
    depth: 26,
    style: { "--tilt": "-14deg", "--bob": "7s", "--delay": "0.15s" },
  },
  {
    src: duckReader.url,
    alt: "A rubber duck wearing glasses, reading a book",
    className: "left-[36%] bottom-[-6%] w-[30%] sm:left-[41%] sm:w-[17%] sm:bottom-[-9%]",
    depth: 14,
    style: { "--tilt": "6deg", "--bob": "5.2s", "--delay": "0.35s" },
  },
  {
    src: bookCoral.url,
    alt: "A coral book floating in the pool",
    className: "right-[2%] bottom-[-10%] w-[32%] sm:right-[8%] sm:w-[20%] sm:bottom-[-16%]",
    depth: 34,
    style: { "--tilt": "12deg", "--bob": "6.4s", "--delay": "0.55s" },
  },
] as const;

/** Books (and one well-read duck) bobbing at the edge of the pool, leaning away from the pointer. */
export function FloatingBooks() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const apply = () => {
      frame = 0;
      el.style.setProperty("--px", px.toFixed(3));
      el.style.setProperty("--py", py.toFixed(3));
      el.style.setProperty("--sy", String(Math.min(window.scrollY, 900)));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onPointer = (event: PointerEvent) => {
      px = event.clientX / window.innerWidth - 0.5;
      py = event.clientY / window.innerHeight - 0.5;
      queue();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", queue);
    };
  }, []);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-10">
      {ITEMS.map((item, index) => (
        <div
          key={item.src}
          className={cn("absolute aspect-square", item.className)}
          style={{
            transform: `translate3d(calc(var(--px, 0) * ${-item.depth}px), calc(var(--py, 0) * ${-item.depth}px + var(--sy, 0) * ${(-0.05 - index * 0.04).toFixed(2)}px), 0)`,
            transition: "transform .6s cubic-bezier(.2,.8,.2,1)",
          }}
        >
          <div className="splash-in h-full w-full" style={item.style as CSSProperties}>
            <img
              src={item.src}
              alt={item.alt}
              width={640}
              height={640}
              loading="eager"
              draggable={false}
              className="floaty pointer-events-auto h-full w-full object-contain drop-shadow-(--shadow-float) transition-[scale] duration-500 hover:scale-108"
              style={item.style as CSSProperties}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
