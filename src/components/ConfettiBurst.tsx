import { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  trigger: number;
  epic?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  opacity: number;
  shape: 'rect' | 'circle' | 'star';
}

const FESTIVE_COLORS = [
  '#FF4B2B',
  '#FFC21A',
  '#2B4BFF',
  '#6FD9AE',
  '#FF9ECB',
  '#FFFBF1',
];

export function ConfettiBurst({ trigger, epic = false }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (trigger <= 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    const particles: Particle[] = [];

    const pushBurst = (
      originX: number,
      originY: number,
      count: number,
      baseAngle: number,
      spread: number,
      minSpeed: number,
      maxSpeed: number,
    ) => {
      for (let i = 0; i < count; i += 1) {
        const angle = baseAngle + (Math.random() - 0.5) * spread;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const roll = Math.random();
        particles.push({
          x: originX + (Math.random() - 0.5) * 24,
          y: originY + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 6 + Math.random() * 7,
          color: FESTIVE_COLORS[Math.floor(Math.random() * FESTIVE_COLORS.length)] ?? '#FFC21A',
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.3,
          opacity: 1,
          shape: roll > 0.78 ? 'star' : roll > 0.3 ? 'rect' : 'circle',
        });
      }
    };

    if (epic) {
      // Doble cañón lateral + explosión central
      pushBurst(width * 0.08, height * 0.72, 55, -Math.PI * 0.33, 0.65, 11, 21);
      pushBurst(width * 0.92, height * 0.72, 55, -Math.PI * 0.67, 0.65, 11, 21);
      pushBurst(width * 0.5, height * 0.42, 65, -Math.PI / 2, Math.PI * 1.6, 7, 16);
    } else {
      pushBurst(width / 2, Math.min(height * 0.45, 380), 85, -Math.PI / 2, Math.PI * 1.25, 6, 17);
    }

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.vx *= 0.988;
        p.rotation += p.vRot;
        p.opacity -= epic ? 0.0065 : 0.0085;

        if (p.opacity <= 0 || p.y > height + 40) continue;
        alive += 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const r = p.size * 0.65;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.28, -r * 0.28);
          ctx.lineTo(r, 0);
          ctx.lineTo(r * 0.28, r * 0.28);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.28, r * 0.28);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-r * 0.28, -r * 0.28);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [trigger, epic]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70]"
    />
  );
}
