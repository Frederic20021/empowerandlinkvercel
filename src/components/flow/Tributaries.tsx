"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { observeOnce } from "./observe";

type TributariesProps = {
  /** The cards (e.g. `<article class="svc rv">`), laid out in `.svc-grid`. */
  children: ReactNode;
  /** Number of cards/streams (default 4). Desktop grid gets this many columns. */
  count?: number;
  className?: string;
};

/**
 * N cards fed by one stream: a short trunk starts just below the section subtitle and splits into one
 * branch per card, each flowing down into the top of its card (SVG, from 1000px). The trunk draws first,
 * then the branches, when scrolled into view.
 */
export function Tributaries({ children, count = 4, className }: TributariesProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return observeOnce(el, () => setOn(true));
  }, []);

  const xs = Array.from({ length: count }, (_, i) => Math.round(((i + 0.5) / count) * 1000));
  return (
    <div ref={ref} className={cn("tribs", on && "in", className)} style={{ "--cols": count } as React.CSSProperties}>
      <svg className="tribs-svg" viewBox="0 0 1000 130" preserveAspectRatio="none" aria-hidden="true">
        <path className="trunk" pathLength={1} d="M500,0 L500,24" />
        {xs.map((x, k) => (
          <path key={k} className={`trib t${k % 4}`} pathLength={1} d={`M500,24 C500,84 ${x},70 ${x},130`} />
        ))}
      </svg>
      <div className="svc-grid">{children}</div>
    </div>
  );
}
