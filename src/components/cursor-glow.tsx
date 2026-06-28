"use client";

import { useEffect, useState } from "react";

/** Halo doré / rouge qui suit le pointeur (inspiration sites clubs pro). */
export function CursorGlow() {
  const [enabled, setEnabled] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    setEnabled(fine);
    if (!fine) return;

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      setVisible(true);
    };
    const onLeave = () => setVisible(false);
    window.addEventListener("mousemove", onMove);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] overflow-hidden" aria-hidden>
      <div
        className="absolute h-[min(420px,55vw)] w-[min(420px,55vw)] -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-multiply transition-opacity duration-300 dark:mix-blend-screen"
        style={{
          left: pos.x,
          top: pos.y,
          opacity: visible ? 0.5 : 0,
          background:
            "radial-gradient(circle, rgba(212,175,55,0.35) 0%, rgba(185,28,28,0.12) 45%, transparent 70%)",
        }}
      />
    </div>
  );
}
