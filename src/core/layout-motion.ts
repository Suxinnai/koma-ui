import { animateMotion, cancelMotion, motionEnabled, richMotion } from './motion.js';

type LayoutKind = 'space' | 'flex' | 'grid';
interface Position { target: Element; x: number; y: number; width: number; height: number }

/** Private bounded reflows; consumer nodes and inline styles are never replaced. */
export class LayoutMotion {
  private configuration?: string;
  private before?: Position[];
  private frame = 0;
  private readonly playing: Animation[] = [];
  private listeners?: AbortController;
  private policyObserver?: MutationObserver;
  private grid?: HTMLElement;
  private beforeHeight?: number;
  private resizeObserver?: ResizeObserver;
  private observedWidth?: number;

  constructor(private readonly host: HTMLElement, private readonly kind: LayoutKind) {}

  connect(): void {
    this.listeners?.abort();
    this.listeners = new AbortController();
    const options = { signal: this.listeners.signal };
    this.grid = this.kind === 'grid' ? this.host.shadowRoot?.querySelector<HTMLElement>('[part="base"]') || undefined : undefined;
    this.resizeObserver?.disconnect();
    if (this.grid) {
      this.observedWidth = undefined;
      this.resizeObserver = new ResizeObserver(entries => {
        const width = entries[0]?.contentRect.width;
        if (width === undefined) return;
        if (this.observedWidth !== undefined && Math.abs(width - this.observedWidth) > .5) this.stop();
        this.observedWidth = width;
      });
      this.resizeObserver.observe(this.host);
    }
    document.addEventListener('koma:motionchange', () => this.stop(), options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); }, options);
    this.host.shadowRoot?.querySelector('slot')?.addEventListener('slotchange', () => this.stop(), options);
    this.configuration = undefined;
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => {
      if (!this.visible() || (this.kind === 'grid' && this.playing.length > 0)) this.stop();
    });
    for (let ancestor: Element | null = this.host; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['hidden', 'data-koma-motion', 'class', 'style'] });
    }
    if (this.grid) this.policyObserver.observe(this.host, {
      attributes: true, attributeFilter: ['hidden', 'data-koma-motion', 'class', 'style'],
      childList: true, characterData: true, subtree: true,
    });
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
      this.beforeHeight = this.grid && richMotion(this.host) ? this.grid.getBoundingClientRect().height : undefined;
      // Capture the current visual pose before cancelling an interrupted reflow.
      for (const target of children) {
        const position = this.measure(target);
        if (position) this.before.push(position);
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
    const height = this.beforeHeight;
    this.beforeHeight = undefined;
    this.before = undefined;
    if (!before || !this.visible()) return;
    const full = richMotion(this.host);
    if (full && this.grid && height !== undefined && this.playGrid(before, height)) return;
    const travel = full ? this.kind === 'space' ? 20 : this.kind === 'flex' ? 48 : Infinity : 8;
    // Read every final rectangle before starting any effect. Never retain or write inline styles.
    const poses = before.map(({ target, x, y }) => {
      const rect = target.getBoundingClientRect();
      return { target, x: Math.max(-travel, Math.min(travel, x - rect.x)), y: Math.max(-travel, Math.min(travel, y - rect.y)), visible: Boolean(rect.width || rect.height) };
    });
    for (const pose of poses) {
      if (!pose.visible || !this.host.contains(pose.target) || Math.abs(pose.x) + Math.abs(pose.y) < .5) continue;
      const animation = animateMotion(this.host, pose.target, [
        { translate: `${pose.x}px ${pose.y}px` },
        { translate: '0px 0px' },
      ], {
        composite: 'add',
        duration: full ? this.kind === 'space' ? 210 : this.kind === 'flex' ? 280 : 320 : 140,
        fill: this.kind === 'grid' ? 'backwards' : 'none',
        easing: 'cubic-bezier(.22,.7,.25,1)',
      });
      if (animation) this.playing.push(animation);
    }
  }

  private measure(target: Element): Position | undefined {
    const rect = target.getBoundingClientRect();
    if (!rect.width && !rect.height) return undefined;
    let width = rect.width;
    let height = rect.height;
    if (this.kind === 'grid' && target instanceof HTMLElement) {
      const style = getComputedStyle(target);
      const contentBox = style.boxSizing !== 'border-box';
      const usedWidth = Number.parseFloat(style.width);
      const usedHeight = Number.parseFloat(style.height);
      width = Number.isFinite(usedWidth) ? usedWidth + (contentBox
        ? Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight) + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.borderRightWidth) : 0) : target.offsetWidth;
      height = Number.isFinite(usedHeight) ? usedHeight + (contentBox
        ? Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom) + Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth) : 0) : target.offsetHeight;
    }
    return { target, x: rect.x, y: rect.y, width, height };
  }

  private playGrid(before: Position[], height: number): boolean {
    const grid = this.grid!;
    const style = getComputedStyle(grid);
    if (style.writingMode !== 'horizontal-tb' || style.transform !== 'none' || style.scale !== 'none' || style.rotate !== 'none') return false;
    const rows = style.gridTemplateRows;
    const nextHeight = grid.getBoundingClientRect().height;
    const poses: { before: Position; after: Position }[] = [];
    let changed = Math.abs(height - nextHeight) > .5;
    let distance = 0;
    // Read target geometry once, before any effect changes the real boxes.
    for (const previous of before) {
      if (!this.host.contains(previous.target)) continue;
      const after = this.measure(previous.target);
      if (!after) continue;
      const dx = previous.x - after.x;
      const dy = previous.y - after.y;
      distance = Math.max(distance, Math.hypot(dx, dy));
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(previous.width - after.width) + Math.abs(previous.height - after.height) > .5) changed = true;
      poses.push({ before: previous, after });
    }
    if (!changed || !poses.length) return true;
    const options: KeyframeAnimationOptions = {
      duration: Math.min(420, 260 + distance * .22),
      easing: 'cubic-bezier(.22,.8,.3,1)', fill: 'backwards',
    };
    // Fixed target tracks keep native grid placement stable while boxes resize.
    // The surface height carries following content smoothly, without clipping it.
    const surface = animateMotion(this.host, grid, [
      { gridTemplateRows: rows, height: `${height}px`, boxSizing: 'border-box' },
      { gridTemplateRows: rows, height: `${nextHeight}px`, boxSizing: 'border-box' },
    ], options);
    if (!surface) return true;
    this.playing.push(surface);
    const prepared: { position: Position; animation: Animation; frames: Keyframe[]; translationIndex: number }[] = [];
    for (const pose of poses) {
      const sized = pose.before.target instanceof HTMLElement;
      // Property-specific composition resizes boxes without scaling their text,
      // while additive translation retains the consumer's own translate/transform.
      const frames: Keyframe[] = sized ? [
        { offset: 0, composite: 'replace', width: `${pose.before.width}px`, height: `${pose.before.height}px`, boxSizing: 'border-box', maxWidth: 'none', maxHeight: 'none' },
        { offset: 0, composite: 'add', translate: '0px 0px' },
        { offset: 1, composite: 'replace', width: `${pose.after.width}px`, height: `${pose.after.height}px`, boxSizing: 'border-box', maxWidth: 'none', maxHeight: 'none' },
        { offset: 1, composite: 'add', translate: '0px 0px' },
      ] : [
        { offset: 0, composite: 'add', translate: '0px 0px' },
        { offset: 1, composite: 'add', translate: '0px 0px' },
      ];
      const animation = animateMotion(this.host, pose.before.target, frames, options);
      if (!animation) continue;
      this.playing.push(animation);
      prepared.push({ position: pose.before, animation, frames, translationIndex: sized ? 1 : 0 });
    }
    // Read all start boxes after sizing, so RTL and consumer alignment are exact.
    // Then invert positions in one write batch; no per-frame JS or delayed semantics.
    for (const item of prepared) {
      const rect = item.position.target.getBoundingClientRect();
      item.frames[item.translationIndex]!.translate = `${item.position.x - rect.x}px ${item.position.y - rect.y}px`;
    }
    for (const item of prepared) (item.animation.effect as KeyframeEffect).setKeyframes(item.frames);
    return true;
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.before = undefined;
    this.beforeHeight = undefined;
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
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.observedWidth = undefined;
    this.grid = undefined;
    this.listeners?.abort();
    this.listeners = undefined;
    this.configuration = undefined;
  }
}
