import { useEffect, useRef } from "react";

interface Ripple {
  x: number;
  y: number;
  born: number;
}

const ASCII_RAMP = " .·:-=+*#%@";
const CELL_W = 16;
const CELL_H = 20;
const RIPPLE_DURATION_MS = 1250;
const RIPPLE_SPEED_PX = 460;

export function ReactiveAsciiBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let dpr = 1;

    // Smoothed pointer state in viewport coordinates
    const pointer = {
      targetX: -9999,
      targetY: -9999,
      x: -9999,
      y: -9999,
      energy: 0,
      active: false,
    };

    let scrollOffset = window.scrollY;
    let scrollEnergy = 0;
    let ripples: Ripple[] = [];
    let rafId = 0;
    let lastFrameTime = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      cols = Math.ceil(width / CELL_W) + 1;
      rows = Math.ceil(height / CELL_H) + 1;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font =
        '600 13px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      const t = now * 0.00055;

      // Smooth pointer inertia
      if (pointer.active) {
        if (pointer.x < -1000) {
          pointer.x = pointer.targetX;
          pointer.y = pointer.targetY;
        } else {
          pointer.x += (pointer.targetX - pointer.x) * 0.16;
          pointer.y += (pointer.targetY - pointer.y) * 0.16;
        }
        pointer.energy += (1 - pointer.energy) * 0.12;
      } else {
        pointer.energy *= 0.94;
      }

      scrollEnergy *= 0.9;
      ripples = ripples.filter((r) => now - r.born < RIPPLE_DURATION_MS);

      const scrollShift = scrollOffset * 0.004;
      const influenceRadius = Math.min(width, height) * 0.28 + 80;
      const invRadius = 1 / influenceRadius;

      for (let r = 0; r < rows; r++) {
        const y = r * CELL_H + CELL_H * 0.5;
        const ny = r * 0.11 + scrollShift;

        for (let c = 0; c < cols; c++) {
          const x = c * CELL_W + CELL_W * 0.5;
          const nx = c * 0.085;

          // Subtle drifting interference field
          const wave =
            Math.sin(nx * 1.35 + t * 1.35 + Math.cos(ny * 0.9 - t * 0.75)) *
              0.5 +
            Math.cos(ny * 1.25 - t * 0.95 + Math.sin(nx * 0.75 + t * 0.55)) *
              0.5;
          let intensity = (wave + 1) * 0.31;

          // Pointer reactive halo
          let warmth = Math.max(0, (intensity - 0.52) * 0.65);
          if (pointer.energy > 0.01) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < influenceRadius) {
              const falloff = 1 - dist * invRadius;
              const boost = falloff * falloff * pointer.energy;
              intensity += boost * 0.95;
              warmth = Math.max(warmth, boost);
            }
          }

          // Click shockwave rings
          for (const rip of ripples) {
            const ageSec = (now - rip.born) / 1000;
            const ringRadius = ageSec * RIPPLE_SPEED_PX;
            const dist = Math.hypot(x - rip.x, y - rip.y);
            const band = Math.abs(dist - ringRadius);
            if (band < 54) {
              const fade = 1 - (now - rip.born) / RIPPLE_DURATION_MS;
              const ringBoost = (1 - band / 54) * fade * 1.1;
              intensity += ringBoost;
              warmth = Math.max(warmth, ringBoost);
            }
          }

          // Subtle scroll pulse
          if (scrollEnergy > 0.02) {
            intensity += Math.sin(ny * 2.1 + t * 3) * scrollEnergy * 0.18;
          }

          if (intensity < 0.12) continue;

          const clamped = Math.min(1, Math.max(0, intensity));
          const charIdx = Math.min(
            ASCII_RAMP.length - 1,
            Math.floor(clamped * (ASCII_RAMP.length - 1)),
          );
          const ch = ASCII_RAMP[charIdx];
          if (!ch || ch === " ") continue;

          if (warmth > 0.08) {
            // Signal Amber reactive glow (#f59e0b -> #fde68a)
            const alpha = Math.min(0.88, 0.24 + warmth * 0.7);
            const green = Math.round(162 + Math.min(1, warmth) * 62);
            const blue = Math.round(16 + Math.min(1, warmth) * 86);
            ctx.fillStyle = `rgba(250, ${green}, ${blue}, ${alpha.toFixed(3)})`;
          } else {
            // Crisp atmospheric slate glyphs
            const alpha = Math.min(0.36, 0.08 + clamped * 0.42);
            ctx.fillStyle = `rgba(196, 212, 236, ${alpha.toFixed(3)})`;
          }

          ctx.fillText(ch, x, y);
        }
      }
    };

    const loop = (now: number) => {
      if (reducedMotion || document.hidden) return;
      // Cap at ~30fps for calm ambiance and minimal GPU/battery overhead
      if (now - lastFrameTime >= 32) {
        lastFrameTime = now;
        drawFrame(now);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    const start = () => {
      window.cancelAnimationFrame(rafId);
      if (reducedMotion) {
        drawFrame(0);
      } else if (!document.hidden) {
        lastFrameTime = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
      if (!reducedMotion) {
        ripples.push({ x: e.clientX, y: e.clientY, born: performance.now() });
        if (ripples.length > 4) ripples.shift();
      }
    };

    const onScroll = () => {
      const delta = Math.abs(window.scrollY - scrollOffset);
      scrollOffset = window.scrollY;
      scrollEnergy = Math.min(1, scrollEnergy + delta * 0.008);
    };

    const drawStaticFrame = () => {
      pointer.active = false;
      pointer.energy = 0;
      scrollEnergy = 0;
      ripples = [];
      drawFrame(0);
    };

    const onResize = () => {
      resize();
      if (reducedMotion) {
        drawStaticFrame();
      } else if (!document.hidden) {
        drawFrame(performance.now());
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else {
        start();
      }
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        window.cancelAnimationFrame(rafId);
        drawStaticFrame();
      } else {
        start();
      }
    };

    resize();
    start();

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave, {
      passive: true,
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" className="backdrop-ascii" />
  );
}
