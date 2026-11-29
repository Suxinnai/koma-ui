export type MotionLevel = 'full' | 'subtle' | 'off';

let level: MotionLevel = 'full';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const animations = new Set<Animation>();

export function getMotion(): MotionLevel { return level; }

export function motionEnabled(host?: HTMLElement): boolean {
  return level !== 'off' && !reduced.matches && host?.getAttribute('motion') !== 'off'
    && !host?.closest('[data-koma-motion="off"]');
}

export function richMotion(host: HTMLElement): boolean {
  return motionEnabled(host) && level === 'full' && host.getAttribute('motion') !== 'subtle';
}

export function motionRate(host: HTMLElement): number {
  const rate = Number.parseFloat(getComputedStyle(host).getPropertyValue('--koma-motion-rate'));
  return Number.isFinite(rate) ? Math.min(2, Math.max(.15, rate)) : 1;
}

/** Cancel a component's decorative animations without changing its value or events. */
export function cancelMotion(root: Element | ShadowRoot): void {
  for (const animation of animations) {
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
    if (effect.target === root || root.contains(effect.target) || (root instanceof Element && root.shadowRoot?.contains(effect.target))) {
      animation.cancel();
      animations.delete(animation);
    }
  }
}

/** Component-owned keyframes share cancellation and the system reduced-motion policy. */
export function animateMotion(host: HTMLElement, target: Element, keyframes: Keyframe[] | PropertyIndexedKeyframes, options: KeyframeAnimationOptions): Animation | undefined {
  if (!motionEnabled(host) || !host.isConnected || !target.isConnected) return;
  for (const previous of animations) {
    const effect = previous.effect;
    if (effect instanceof KeyframeEffect && effect.target === target) {
      previous.cancel();
      animations.delete(previous);
    }
  }
  const animation = target.animate(keyframes, options);
  animation.playbackRate = motionRate(host);
  animations.add(animation);
  const release = () => animations.delete(animation);
  // A held press may retain its last frame; keep it cancellable until release or disconnect.
  if (options.fill !== 'forwards' && options.fill !== 'both') animation.addEventListener('finish', release, { once: true });
  animation.addEventListener('cancel', release, { once: true });
  return animation;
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

function stop(): void {
  for (const animation of animations) animation.cancel();
  animations.clear();
}

