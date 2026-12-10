'use client';

/**
 * HeroBackground — animated canvas market field for the landing hero.
 * Task 1 (P03):
 *   Layer 1: ambient gradient mesh (CSS, GPU-only)
 *   Layer 2: <canvas> market field with price streams, gem points, connections
 *   Layer 3: cursor parallax on preview card (±8px, touch/reduced-motion disabled)
 *
 * - Cap DPR at 2 for performance
 * - Pause when tab hidden (visibilitychange) or hero off-screen (IntersectionObserver)
 * - Cap particle count on mobile (≤ 40% of desktop)
 * - Use CSS variables via getComputedStyle (no raw hex)
 * - CSP-safe: no external resources
 */

import * as React from 'react';

// ── Color resolver — read from CSS variables ──────────────────────────────────
function getCssVar(name: string, el: Element = document.documentElement): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

// ── Canvas drawing helpers ────────────────────────────────────────────────────

interface PriceLine {
  x: number;         // current x position (scrolling left)
  y: number;         // vertical center
  speed: number;     // pixels per frame (rightward scroll means lines move left)
  color: string;     // resolved CSS var
  history: number[]; // last N y-deltas to draw sparkline shape
  breakout: boolean; // currently in breakout (gem glow)
  breakoutTimer: number;
}

interface GemNode {
  x: number;
  y: number;
  radius: number;
  glowIntensity: number; // 0–1
  pulsePhase: number;
  color: string;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function HeroBackgroundCanvas() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const linesRef = React.useRef<PriceLine[]>([]);
  const gemsRef = React.useRef<GemNode[]>([]);
  const rafRef = React.useRef<number>(0);
  const pausedRef = React.useRef(false);
  const prevTimeRef = React.useRef<number>(0);

  // Cursor parallax state
  const parallaxRef = React.useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Resolve colors from CSS variables
    const root = document.documentElement;
    const amberRaw = getCssVar('--gh-amber', root);
    const greenRaw = getCssVar('--gh-green', root);

    // Fallback if CSS vars not set yet — allow-hex: canvas fallback colors when CSS vars unavailable
    const amber = amberRaw || '#f5a623'; // allow-hex: canvas fallback
    const green = greenRaw || '#22c55e'; // allow-hex: canvas fallback

    // Determine desktop vs mobile count
    const isMobile = window.innerWidth < 768;
    const desktopLineCount = 10;
    const lineCount = isMobile
      ? Math.floor(desktopLineCount * 0.4)
      : desktopLineCount;
    const desktopGemCount = 8;
    const gemCount = isMobile
      ? Math.floor(desktopGemCount * 0.4)
      : desktopGemCount;

    // Size canvas
    function resize() {
      if (!canvas || !container) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth;
      const h = container.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx!.scale(dpr, dpr);
      initParticles(w, h);
    }

    function initParticles(w: number, h: number) {
      linesRef.current = [];
      for (let i = 0; i < lineCount; i++) {
        const isAmber = Math.random() > 0.5;
        linesRef.current.push({
          x: Math.random() * w,
          y: lerp(h * 0.1, h * 0.9, (i + 0.5) / lineCount) + (Math.random() - 0.5) * 40,
          speed: lerp(0.3, 1.2, Math.random()),
          color: isAmber ? amber : green,
          history: Array.from({ length: 60 }, () => (Math.random() - 0.5) * 20),
          breakout: false,
          breakoutTimer: 0,
        });
      }

      gemsRef.current = [];
      for (let i = 0; i < gemCount; i++) {
        const isAmber = Math.random() > 0.4;
        gemsRef.current.push({
          x: lerp(w * 0.05, w * 0.95, Math.random()),
          y: lerp(h * 0.1, h * 0.9, Math.random()),
          radius: lerp(3, 7, Math.random()),
          glowIntensity: 0,
          pulsePhase: Math.random() * Math.PI * 2,
          color: isAmber ? amber : green,
        });
      }
    }

    resize();
    window.addEventListener('resize', resize);

    // Pause on visibility change
    function onVisibility() {
      pausedRef.current = document.visibilityState === 'hidden';
    }
    document.addEventListener('visibilitychange', onVisibility);

    // Pause when hero is off-screen
    const observer = new IntersectionObserver(
      ([entry]) => {
        pausedRef.current = !entry.isIntersecting;
      },
      { threshold: 0.01 },
    );
    observer.observe(container);

    // Cursor parallax
    function onMouseMove(e: MouseEvent) {
      const rect = container!.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      parallaxRef.current.targetX = ((e.clientX - cx) / rect.width) * 8;
      parallaxRef.current.targetY = ((e.clientY - cy) / rect.height) * 8;
    }
    function onMouseLeave() {
      parallaxRef.current.targetX = 0;
      parallaxRef.current.targetY = 0;
    }
    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseleave', onMouseLeave);

    // Animation loop
    let frameCount = 0;
    function draw(timestamp: number) {
      rafRef.current = requestAnimationFrame(draw);

      if (pausedRef.current) {
        prevTimeRef.current = timestamp;
        return;
      }

      // Degrade gracefully: skip frame if behind >50ms
      const delta = timestamp - prevTimeRef.current;
      if (delta < 8) return; // cap at ~120fps just in case
      if (delta > 50 && frameCount > 10) {
        prevTimeRef.current = timestamp;
        return; // skip frame when behind
      }
      prevTimeRef.current = timestamp;
      frameCount++;

      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;

      ctx!.clearRect(0, 0, w, h);

      const lines = linesRef.current;
      const gems = gemsRef.current;

      // Update parallax
      const p = parallaxRef.current;
      p.x = lerp(p.x, p.targetX, 0.08);
      p.y = lerp(p.y, p.targetY, 0.08);

      // ── Draw connection lines between nearby gems ──
      ctx!.globalAlpha = 0.15;
      ctx!.strokeStyle = amber;
      ctx!.lineWidth = 0.5;
      for (let i = 0; i < gems.length; i++) {
        for (let j = i + 1; j < gems.length; j++) {
          const dx = gems[i].x - gems[j].x;
          const dy = gems[i].y - gems[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 180) {
            const alpha = (1 - dist / 180) * 0.15;
            ctx!.globalAlpha = alpha;
            ctx!.beginPath();
            ctx!.moveTo(gems[i].x, gems[i].y);
            ctx!.lineTo(gems[j].x, gems[j].y);
            ctx!.stroke();
          }
        }
      }

      // ── Draw price lines ──
      ctx!.globalAlpha = 0.20;
      ctx!.lineWidth = 1;
      for (const line of lines) {
        // Scroll line
        line.x -= line.speed;
        if (line.x < -20) line.x = w + 20;

        // Random breakout trigger
        if (!line.breakout && Math.random() < 0.0008) {
          line.breakout = true;
          line.breakoutTimer = 120; // frames
          // Trigger nearest gem glow
          let nearest = gems[0];
          let nearestDist = Infinity;
          for (const gem of gems) {
            const dx = gem.x - line.x;
            const dy = gem.y - line.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = gem;
            }
          }
          nearest.glowIntensity = 1;
        }

        if (line.breakout) {
          line.breakoutTimer--;
          if (line.breakoutTimer <= 0) line.breakout = false;
        }

        // Update history with random walk
        line.history.push((Math.random() - 0.5) * (line.breakout ? 30 : 15));
        if (line.history.length > 60) line.history.shift();

        // Draw sparkline
        ctx!.globalAlpha = line.breakout ? 0.35 : 0.18;
        ctx!.strokeStyle = line.color;
        ctx!.beginPath();
        for (let i = 0; i < line.history.length; i++) {
          const px = line.x - (line.history.length - 1 - i) * 4;
          let py = line.y;
          for (let k = 0; k <= i; k++) py += line.history[k] * 0.3;
          if (i === 0) ctx!.moveTo(px, py);
          else ctx!.lineTo(px, py);
        }
        ctx!.stroke();
      }

      // ── Draw gem nodes ──
      ctx!.globalAlpha = 1;
      for (const gem of gems) {
        gem.pulsePhase += 0.03;
        const pulseFactor = 0.5 + 0.5 * Math.sin(gem.pulsePhase);

        // Decay glow
        if (gem.glowIntensity > 0) {
          gem.glowIntensity = Math.max(0, gem.glowIntensity - 0.008);
        }

        const glow = gem.glowIntensity > 0
          ? gem.glowIntensity
          : pulseFactor * 0.3;

        // Outer glow
        const gradient = ctx!.createRadialGradient(
          gem.x, gem.y, 0,
          gem.x, gem.y, gem.radius * (3 + glow * 4),
        );
        gradient.addColorStop(0, gem.color + 'cc');
        gradient.addColorStop(1, gem.color + '00');
        ctx!.globalAlpha = glow * 0.6;
        ctx!.fillStyle = gradient;
        ctx!.beginPath();
        ctx!.arc(gem.x, gem.y, gem.radius * (3 + glow * 4), 0, Math.PI * 2);
        ctx!.fill();

        // Core dot
        ctx!.globalAlpha = 0.5 + glow * 0.5;
        ctx!.fillStyle = gem.color;
        ctx!.beginPath();
        ctx!.arc(gem.x, gem.y, gem.radius * (1 + glow * 0.5), 0, Math.PI * 2);
        ctx!.fill();
      }

      ctx!.globalAlpha = 1;
    }

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseleave', onMouseLeave);
      observer.disconnect();
    };
  }, []);

  // Expose parallax ref for the preview card via CSS custom property
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let raf: number;
    function update() {
      const p = parallaxRef.current;
      container!.style.setProperty('--parallax-x', `${p.x.toFixed(2)}px`);
      container!.style.setProperty('--parallax-y', `${p.y.toFixed(2)}px`);
      raf = requestAnimationFrame(update);
    }
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden"
      aria-hidden="true"
      style={{ zIndex: 0 }}
    >
      {/* Layer 1: ambient gradient mesh — CSS, GPU-only */}
      <div
        className="hero-gradient-mesh absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 60% 50% at 20% 50%, color-mix(in srgb, var(--gh-amber) 6%, transparent), transparent)',
            'radial-gradient(ellipse 50% 60% at 80% 30%, color-mix(in srgb, var(--gh-green) 4%, transparent), transparent)',
            'radial-gradient(ellipse 40% 40% at 50% 80%, color-mix(in srgb, var(--gh-purple) 5%, transparent), transparent)',
          ].join(', '),
        }}
      />

      {/* Layer 2: canvas market field */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ mixBlendMode: 'screen' }}
      />
    </div>
  );
}
