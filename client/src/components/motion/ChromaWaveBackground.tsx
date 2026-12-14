import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { useReducedMotion } from './useReducedMotion';

const colors = ['#00F2FE', '#7F00FF', '#FF007A', '#00FF87'];
const rgb = ['0,242,254', '127,0,255', '255,0,122', '0,255,135'];
type Spark = { x: number; y: number; vx: number; vy: number; age: number; color: number };

function glow(color: string, size: number) {
  const sprite = document.createElement('canvas');
  sprite.width = size; sprite.height = size;
  const context = sprite.getContext('2d')!;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgba(${color},.85)`);
  gradient.addColorStop(.18, `rgba(${color},.45)`);
  gradient.addColorStop(.48, `rgba(${color},.16)`);
  gradient.addColorStop(1, `rgba(${color},0)`);
  context.fillStyle = gradient; context.fillRect(0, 0, size, size);
  return sprite;
}

export function ChromaWaveBackground() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: -1000, y: -1000, energy: 0 });
  const reduced = useReducedMotion();
  const presenting = useLocation().pathname === '/presentation';
  useEffect(() => {
    const element = canvas.current, ctx = element?.getContext('2d', { alpha: true });
    if (!element || !ctx) return;
    element.dataset.running = 'false';
    if (presenting || reduced) return;
    const blooms = rgb.map(color => glow(color, 256));
    const dots = rgb.map(color => glow(color, 32));
    const particles = Array.from({ length: 54 }, (_, index) => ({ x: Math.random(), y: Math.random(), speed: 8 + Math.random() * 20, radius: 1.5 + Math.random() * 2, phase: index * 2.4 }));
    const sparks: Spark[] = [];
    const interval = 1 / 30;
    let width = 0, height = 0, running = false, last = 0, time = 0, emit = 0;
    let grid: HTMLCanvasElement | undefined;
    let spectrum: CanvasGradient;
    let bloomExtent = 0;
    const draw = (dt: number) => {
      time += dt;
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      blooms.forEach((sprite, index) => {
        const size = bloomExtent * (.72 + index * .07);
        const x = width * (.2 + index * .2 + Math.sin(time * .09 + index * 1.8) * .19);
        const y = height * (.38 + Math.cos(time * .08 + index * 1.7) * .32);
        ctx.globalAlpha = .28;
        ctx.drawImage(sprite, x - size / 2, y - size * .36, size, size * .72);
      });
      if (grid) { ctx.globalAlpha = 1; ctx.drawImage(grid, 0, 0, width, height); }
      const mouse = pointer.current;
      mouse.energy = mouse.energy < .015 ? 0 : mouse.energy * Math.exp(-dt * 2.8);
      ctx.strokeStyle = spectrum;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.5;
      for (let layer = 0; layer < 6; layer++) {
        const path = new Path2D();
        const band = .12 + layer * .15;
        const amplitude = Math.min(height * .18, 190) * (1 + layer * .05);
        for (let x = -24; x <= width + 24; x += 18) {
          let y = height * band + Math.sin(x / (220 + layer * 37) + time * (.34 + layer * .045) + layer * 1.7) * amplitude + Math.sin(x / 470 - time * .22 + layer) * amplitude * .55;
          if (mouse.energy >= .015) {
            const dx = x - mouse.x, dy = y - mouse.y;
            const proximity = Math.exp(-(dx * dx + dy * dy) / 48000);
            y += Math.sin(dx / 38 - time * 5) * proximity * mouse.energy * 46;
          }
          if (x === -24) path.moveTo(x, y); else path.lineTo(x, y);
        }
        ctx.globalAlpha = .55 + Math.sin(time * .45 + layer) * .15;
        ctx.stroke(path);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let index = 0; index < 10; index++) {
        const vertical = index % 3 === 0;
        const color = index % 4;
        const length = vertical ? height : width;
        const travel = ((time * (150 + index * 17) + index * 193) % (length + 140)) - 70;
        const lane = (index * 157 + 72) % (vertical ? width : height);
        const fixed = Math.floor(lane / 72) * 72;
        ctx.globalAlpha = .6;
        for (let tail = 0; tail < 7; tail++) {
          ctx.globalAlpha = (1 - tail / 7) * .6;
          const offset = travel - tail * 9;
          ctx.fillStyle = colors[color];
          ctx.fillRect(vertical ? fixed : offset, vertical ? offset : fixed, vertical ? 1.4 : 9, vertical ? 9 : 1.4);
        }
        ctx.globalAlpha = .8;
        ctx.drawImage(dots[color], (vertical ? fixed : travel) - 10, (vertical ? travel : fixed) - 10, 20, 20);
      }
      ctx.globalCompositeOperation = 'source-over';
      particles.forEach((particle, index) => {
        const y = ((particle.y * height - time * particle.speed) % height + height) % height;
        const x = particle.x * width + Math.sin(time * .45 + particle.phase) * 22;
        const color = (index + Math.floor(time * .2)) % 4;
        const size = particle.radius * 7;
        ctx.globalAlpha = .45 + Math.sin(time + particle.phase) * .2;
        ctx.drawImage(dots[color], x - size / 2, y - size / 2, size, size);
        ctx.globalAlpha = .8; ctx.fillStyle = colors[color];
        ctx.fillRect(x, y, particle.radius, particle.radius);
      });
      if (sparks.length) ctx.globalCompositeOperation = 'lighter';
      for (let index = sparks.length - 1; index >= 0; index--) {
        const spark = sparks[index]; spark.age += dt;
        if (spark.age > .65) { sparks.splice(index, 1); continue; }
        spark.x += spark.vx * dt; spark.y += spark.vy * dt;
        ctx.globalAlpha = (1 - spark.age / .65) * .9;
        ctx.drawImage(dots[spark.color], spark.x - 9, spark.y - 9, 18, 18);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    };
    const resize = () => {
      width = window.innerWidth; height = window.innerHeight;
      bloomExtent = Math.min(860, Math.max(width, height));
      element.width = Math.max(1, Math.round(width * .65));
      element.height = Math.max(1, Math.round(height * .65));
      const scaleX = element.width / Math.max(1, width);
      const scaleY = element.height / Math.max(1, height);
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      spectrum = ctx.createLinearGradient(0, 0, width, height);
      [...colors, colors[0]].forEach((color, index) => spectrum.addColorStop(index / 4, color));
      grid = document.createElement('canvas');
      grid.width = element.width; grid.height = element.height;
      const gridContext = grid.getContext('2d')!;
      gridContext.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      gridContext.strokeStyle = 'rgba(0,242,254,.06)'; gridContext.lineWidth = 1;
      gridContext.beginPath();
      for (let x = 0; x < width; x += 72) { gridContext.moveTo(x, 0); gridContext.lineTo(x, height); }
      for (let y = 0; y < height; y += 72) { gridContext.moveTo(0, y); gridContext.lineTo(width, y); }
      gridContext.stroke();
    };
    const tick = (tickerTime: number) => {
      const elapsed = tickerTime - last;
      if (elapsed + 1e-9 < interval) return;
      const frames = Math.floor((elapsed + 1e-9) / interval);
      last += frames * interval;
      if (width !== window.innerWidth || height !== window.innerHeight) resize();
      draw(Math.min(frames * interval, .1));
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointer.current = { x: event.clientX, y: event.clientY, energy: 1 };
      const now = performance.now();
      if (now - emit < 24 || sparks.length >= 36) return;
      emit = now;
      sparks.push({ x: event.clientX, y: event.clientY, vx: (Math.random() - .5) * 60, vy: -25 - Math.random() * 40, age: 0, color: Math.floor(Math.random() * 4) });
    };
    const sync = () => {
      const next = !document.hidden && !document.fullscreenElement;
      if (next === running) return;
      running = next;
      element.dataset.running = String(running);
      if (running) {
        last = gsap.ticker.time;
        gsap.ticker.add(tick);
        document.addEventListener('pointermove', move, { passive: true });
      } else {
        gsap.ticker.remove(tick);
        document.removeEventListener('pointermove', move);
        sparks.length = 0;
        pointer.current.energy = 0;
      }
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      gsap.ticker.remove(tick);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('visibilitychange', sync);
      pointer.current.energy = 0;
    };
  }, [reduced, presenting]);
  return <div className="chroma-background" aria-hidden="true"><canvas ref={canvas}/><div className="chroma-vignette"/></div>;
}
