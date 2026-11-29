import { animateMotion, cancelMotion, motionEnabled, richMotion } from './motion.js';

type LayoutKind = 'space' | 'flex' | 'grid';
interface Position { target: Element; x: number; y: number }

/** Private, position-only FLIP. Layout and consumer-owned styles are always authoritative. */
export class LayoutMotion {
  private configuration?: string;
  private before?: Position[];
  private frame = 0;
  private readonly playing: Animation[] = [];
  private listeners?: AbortController;
  private policyObserver?: MutationObserver;

  constructor(private readonly host: HTMLElement, private readonly kind: LayoutKind) {}

  connect(): void {
    this.listeners?.abort();
    this.listeners = new AbortController();
    const options = { signal: this.listeners.signal };
    document.addEventListener('koma:motionchange', () => this.stop(), options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); }, options);
    this.host.shadowRoot?.querySelector('slot')?.addEventListener('slotchange', () => this.stop(), options);
    this.configuration = undefined;
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => { if (!this.visible()) this.stop(); });
    for (let ancestor: Element | null = this.host; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['hidden', 'data-koma-motion', 'class', 'style'] });
    }
  }

  /** Call before applying validated layout styles; changes in one task share one snapshot. */
  configure(configuration: string): void {
    const changed = this.configuration !== undefined && this.configuration !== configuration;
    this.configuration = configuration;
    if (!changed || !this.visible() || this.host.childElementCount > 24) {
      this.stop();
      return;
    }
    if (!this.before) {
      const children = this.host.shadowRoot?.querySelector('slot')?.assignedElements() || [];
      this.before = [];
      // Capture the current visual pose before cancelling an interrupted reflow.
      for (const target of children) {
        const rect = target.getBoundingClientRect();
        if (rect.width || rect.height) this.before.push({ target, x: rect.x, y: rect.y });
      }
      this.cancelAnimations();
    }
    if (!this.frame) this.frame = requestAnimationFrame(() => this.play());
  }

  private visible(): boolean {
    return this.host.isConnected && !document.hidden && !this.host.hidden && !this.host.hasAttribute('disabled')
      && motionEnabled(this.host) && this.host.getClientRects().length > 0
      && getComputedStyle(this.host).visibility === 'visible';
  }

  private play(): void {
    this.frame = 0;
    const before = this.before;
    this.before = undefined;
    if (!before || !this.visible()) return;
    const full = richMotion(this.host);
    const travel = full ? this.kind === 'space' ? 20 : this.kind === 'flex' ? 48 : 32 : 8;
    // Read every final rectangle before starting any effect. Never retain or write inline styles.
    const poses = before.map(({ target, x, y }) => {
      const rect = target.getBoundingClientRect();
      return { target, x: Math.max(-travel, Math.min(travel, x - rect.x)), y: Math.max(-travel, Math.min(travel, y - rect.y)), visible: Boolean(rect.width || rect.height) };
    });
    for (const [index, pose] of poses.entries()) {
      if (!pose.visible || !this.host.contains(pose.target) || Math.abs(pose.x) + Math.abs(pose.y) < .5) continue;
      const animation = animateMotion(this.host, pose.target, [
        { translate: `${pose.x}px ${pose.y}px` },
        { translate: '0px 0px' },
      ], {
        composite: 'add',
        duration: full ? this.kind === 'space' ? 210 : this.kind === 'flex' ? 280 : 250 : 140,
        delay: full && this.kind === 'grid' ? Math.min(index * 5, 35) : 0,
        easing: 'cubic-bezier(.22,.7,.25,1)',
      });
      if (animation) this.playing.push(animation);
    }
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.before = undefined;
    // The animated targets are slotted light-DOM nodes, not descendants of the shadow root.
    this.cancelAnimations();
  }

  private cancelAnimations(): void {
    // A removed slotted node no longer belongs to host scope, but its effect is still ours.
    for (const animation of this.playing) animation.cancel();
    this.playing.length = 0;
    cancelMotion(this.host);
  }

  disconnect(): void {
    this.stop();
    this.policyObserver?.disconnect();
    this.policyObserver = undefined;
    this.listeners?.abort();
    this.listeners = undefined;
    this.configuration = undefined;
  }
}
