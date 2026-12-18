"use client";

import { useEffect, useRef, useState } from "react";

interface BlurRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  immediate?: boolean;
}

export function BlurReveal({
  children,
  className = "",
  delay = 0,
  y = 14,
  immediate = false,
}: BlurRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(immediate);

  useEffect(() => {
    const el = ref.current;
    if (!el || immediate) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -20px 0px" }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [immediate]);

  return (
    <div
      ref={ref}
      className={className}
      style={
        immediate
          ? undefined
          : {
              opacity: visible ? 1 : 0,
              transform: visible ? "translate3d(0, 0, 0)" : `translate3d(0, ${y}px, 0)`,
              transitionProperty: "opacity, transform",
              transitionDuration: "460ms",
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              transitionDelay: `${Math.round(delay * 1000)}ms`,
            }
      }
    >
      {children}
    </div>
  );
}
