export type MotionLevel = 'full' | 'subtle' | 'off';
export type EffectKind = 'impact' | 'pop' | 'sweep' | 'spark';

let level: MotionLevel = 'full';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const animations = new Set<Animation>();

export function getMotion(): MotionLevel { return level; }

export function motionEnabled(host?: HTMLElement): boolean {
  return level !== 'off' && !reduced.matches && host?.getAttribute('motion') !== 'off'
    && !host?.closest('[data-koma-motion="off"]');
}

export function setMotion(value: MotionLevel): void {
  level = value;
  document.documentElement.dataset.komaMotion = value;
  if (!motionEnabled()) stop();
  document.dispatchEvent(new CustomEvent('koma:motionchange', { detail: value }));
}

reduced.addEventListener('change', () => {
  if (reduced.matches) stop();
  document.dispatchEvent(new CustomEvent('koma:motionchange', { detail: level }));
});

// Sample a damped oscillator once. Reciprocal x/y scales keep the squash's area stable.
function springFrames(strength: number): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const y = i === 30 ? 1 : 1 - strength * Math.exp(-7 * t) * (Math.cos(19 * t) + 7 / 19 * Math.sin(19 * t));
    frames.push({ transform: `scale(${1 / y}, ${y})`, offset: t });
  }
  return frames;
}

const springProfiles = {
  impact: { frames: springFrames(.16), duration: 380 },
  pop: { frames: springFrames(.055), duration: 240 },
  sweep: { frames: springFrames(.025), duration: 210 },
  spark: { frames: springFrames(.035), duration: 240 },
};
const smallSpring = springFrames(.035);

type Mark = 'ray' | 'spark' | 'word';
interface Particle {
  mark: Mark;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  life: number;
  born: number;
  scrollX: number;
  scrollY: number;
  ink: string;
  accent: string;
  paper: string;
}

const particles: Particle[] = [];
const maxParticles = 90;
let canvas: HTMLCanvasElement | undefined;
let context: CanvasRenderingContext2D | null = null;
let frame = 0;
let dpr = 1;
let width = 0;
let height = 0;

function ensureCanvas(): boolean {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'koma-effects';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:var(--koma-fx-z,1000);';
    context = canvas.getContext('2d');
  }
  if (!canvas.isConnected) document.body.append(canvas);
  resize();
  return context !== null;
}

function resize(): void {
  if (!canvas) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  if (width === innerWidth && height === innerHeight && ratio === dpr) return;
  width = innerWidth;
  height = innerHeight;
  dpr = ratio;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}

function stop(): void {
  cancelAnimationFrame(frame);
  frame = 0;
  particles.length = 0;
  if (context && canvas) context.clearRect(0, 0, canvas.width, canvas.height);
  for (const animation of animations) animation.cancel();
  animations.clear();
}

function draw(now: number): void {
  frame = 0;
  if (!context || !canvas) return;
  resize();
  const ctx = context;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    const t = (now - p.born) / p.life;
    if (t >= 1) {
      particles[i] = particles[particles.length - 1];
      particles.pop();
      continue;
    }
    const seconds = (now - p.born) / 1000;
    const grow = Math.min(1, t * 7);
    const shrink = 1 - Math.pow(Math.max(0, (t - .45) / .55), 2);
    const size = p.radius * grow * shrink;
    const x = p.x + p.vx * seconds - (scrollX - p.scrollX);
    const y = p.y + p.vy * seconds - (scrollY - p.scrollY);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = p.ink;
    ctx.fillStyle = p.accent;
    ctx.lineWidth = 1.5;
    if (p.mark === 'ray') {
      ctx.beginPath();
      ctx.moveTo(-size * .8, 0);
      ctx.lineTo(size * .8, -size * .18);
      ctx.lineTo(size * 1.2, 0);
      ctx.lineTo(size * .8, size * .18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.mark === 'spark') {
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.quadraticCurveTo(size * .18, -size * .18, size * .65, 0);
      ctx.quadraticCurveTo(size * .18, size * .18, 0, size);
      ctx.quadraticCurveTo(-size * .18, size * .18, -size * .65, 0);
      ctx.quadraticCurveTo(-size * .18, -size * .18, 0, -size);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.scale(grow * shrink, grow * shrink);
      ctx.font = 'italic 900 21px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = p.paper;
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = p.ink;
      ctx.fillText('!', 0, 0);
    }
    ctx.restore();
  }
  if (particles.length) frame = requestAnimationFrame(draw);
}

/** Decorate an already-committed interaction. Never gates state or form submission. */
export function feedback(host: HTMLElement, kind: EffectKind = 'pop', anchor: HTMLElement = host): void {
  if (!motionEnabled(host) || !anchor.isConnected) return;
  const subtle = level === 'subtle' || host.getAttribute('motion') === 'subtle';
  // Cancel the previous decorative transform on this target before replaying it.
  for (const animation of animations) {
    if ((animation.effect as KeyframeEffect | null)?.target === anchor) {
      animation.cancel();
      animations.delete(animation);
    }
  }
  const profile = springProfiles[kind];
  const animation = anchor.animate(subtle ? smallSpring : profile.frames, { duration: subtle ? 220 : profile.duration, easing: 'linear' });
  animations.add(animation);
  const release = () => animations.delete(animation);
  animation.addEventListener('finish', release, { once: true });
  animation.addEventListener('cancel', release, { once: true });
  if (subtle || !ensureCanvas()) return;

  const rect = anchor.getBoundingClientRect();
  const style = getComputedStyle(host);
  const ink = style.getPropertyValue('--koma-ink').trim() || '#202820';
  const accent = style.getPropertyValue('--koma-accent').trim() || '#d5f36b';
  const paper = style.getPropertyValue('--koma-paper').trim() || '#fffef8';
  const born = performance.now();
  const add = (mark: Mark, x: number, y: number, angle: number, radius: number, speed = 40) => {
    if (particles.length >= maxParticles) return;
    particles.push({ mark, x, y, angle, radius, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: mark === 'word' ? 650 : 380 + Math.random() * 220, born, scrollX, scrollY, ink, accent, paper });
  };
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  if (kind === 'impact') {
    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2 + .15;
      add('ray', cx + Math.cos(angle) * (rect.width / 2 + 14), cy + Math.sin(angle) * (rect.height / 2 + 14), angle, 9 + Math.random() * 7, 52);
    }
    add('word', cx + rect.width * .25, rect.top - 17, -.15, 1, 0);
  } else if (kind === 'sweep') {
    for (let i = 0; i < 3; i++) add('ray', rect.left - 12 - i * 5, cy - 9 + i * 9, Math.PI, 13 - i * 2, 48);
    add('spark', rect.right + 9, rect.top + 2, -.2, 10, 8);
  } else if (kind === 'spark') {
    add('spark', rect.right + 8, rect.top - 3, .18, 12, 12);
    add('spark', rect.left - 9, rect.bottom + 3, -.3, 7, -10);
  } else {
    add('ray', rect.right + 8, rect.top + 2, -.6, 9, 25);
    add('ray', rect.right + 4, rect.top - 10, -1.05, 6, 28);
  }
  if (!frame) frame = requestAnimationFrame(draw);
}
