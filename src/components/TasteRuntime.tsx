"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __arFxMounted?: boolean;
  }
}

/**
 * Loads the tasteskill 2.5.1 runtime modules cleanly in the browser:
 * - motion.js (hero entrance + button/link/card micro-interactions)
 * - system.js (nav menu sheet, keyboard focus helpers)
 * - moments.js (counter-rolls + pinned-chapters)
 * - diagrams/mount.js (pulsing lanes-agent diagram)
 * - effects/fx.js (quiet grain-gradient shader in hero frame only; CSS fallback underneath)
 */
export function TasteRuntime() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    let cancelled = false;

    const loadScript = (src: string, type?: string) =>
      new Promise<void>((resolve) => {
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing) {
          resolve();
          return;
        }
        const s = document.createElement("script");
        s.src = src;
        if (type) s.type = type;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.body.appendChild(s);
      });

    (async () => {
      // Hero entrance reveal immediately so text never hangs invisible
      document.documentElement.classList.add("m-enter-done");

      // Load kit scripts sequentially where order matters
      await loadScript("/assets/motion/motion.js", "module");
      await loadScript("/assets/system.js", "module");
      await loadScript("/assets/moments/moments.js", "module");
      await loadScript("/assets/diagrams/mount.js", "module");

      if (cancelled) return;

      // Mount grain-gradient strictly inside the single hero visual frame (1 WebGL context)
      const heroFrame = document.querySelector<HTMLElement>("[data-ar-fx='grain-gradient']");
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (heroFrame && !reduced && !cancelled) {
        try {
          const fxUrl = "/assets/effects/fx.js";
          const fxMod = (await import(/* webpackIgnore: true */ fxUrl)) as {
            mount?: (
              el: HTMLElement,
              id: string,
              opts: Record<string, unknown>
            ) => Promise<{ destroy?: () => void }>;
            default?: {
              mount?: (
                el: HTMLElement,
                id: string,
                opts: Record<string, unknown>
              ) => Promise<{ destroy?: () => void }>;
            };
          };
          const mountFn = fxMod.mount || fxMod.default?.mount;
          if (mountFn && !cancelled) {
            const inst = await mountFn(heroFrame, "grain-gradient", {
              palette: {
                bg: "#0a0d14",
                surface: "#131824",
                ink: "#e9edf3",
                muted: "#8891a1",
                accent: "#5ab9fc",
                c0: "#0a0d14",
                c1: "#142238",
                c2: "#21446b",
                c3: "#5ab9fc",
              },
              seed: 7,
              params: { speed: 0.22 },
            });
            if (inst && typeof inst.destroy === "function") {
              cleanups.push(() => inst.destroy?.());
            }
          }
        } catch {
          // Graceful CSS radial fallback remains visible behind the window
        }
      }

      // Mount hero step loop cleanly inside the product window
      const stepsRoot = document.querySelector<HTMLElement>("[data-ar-steps]");
      if (stepsRoot && !reduced) {
        const items = [...stepsRoot.querySelectorAll<HTMLElement>("[data-step]")];
        if (items.length > 0) {
          let i = 0;
          const reset = () => items.forEach((el) => el.classList.remove("is-shown"));
          const showAll = () => items.forEach((el) => el.classList.add("is-shown"));
          showAll();
          const tick = () => {
            if (cancelled) return;
            if (i === 0) reset();
            items[i]?.classList.add("is-shown");
            i += 1;
            if (i >= items.length) {
              i = 0;
              const t = window.setTimeout(tick, 2800);
              cleanups.push(() => window.clearTimeout(t));
            } else {
              const t = window.setTimeout(tick, 850);
              cleanups.push(() => window.clearTimeout(t));
            }
          };
          const init = window.setTimeout(tick, 1800);
          cleanups.push(() => window.clearTimeout(init));
        }
      }
    })();

    return () => {
      cancelled = true;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
