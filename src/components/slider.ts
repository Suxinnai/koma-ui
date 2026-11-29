import { define, formAttributes, KomaFormElement, numberAttribute } from '../core/element.js';
import { cancelMotion, motionEnabled, motionRate, richMotion } from '../core/motion.js';

export class KomaSlider extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'min', 'max', 'step', 'unit', 'motion'];
  private currentValue?: number;
  private control?: HTMLInputElement;
  private runway!: HTMLElement;
  private thumb!: HTMLElement;
  private bubble!: HTMLOutputElement;
  private tip?: HTMLElement;
  private fill!: HTMLElement;
  private ink!: SVGSVGElement;
  private wake!: SVGPathElement;
  private streaks!: SVGPathElement;
  private resizeObserver?: ResizeObserver;
  private frame = 0;
  private frameTime = 0;
  private width = 280;
  private bubbleWidth = 50;
  private position = 0;
  private target = 0;
  private velocity = 0;
  private tailLength = 0;
  private braking = false;
  private direction = 1;
  private speed = 1;
  private dragging = false;
  private pointerId?: number;
  private userEditing = false;

  protected override styles = `
    :host { width: 280px; }
    .heading { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; }
    label { min-width: 0; overflow-wrap: anywhere; font-size: 13px; font-weight: 650; }
    .limits { display: flex; gap: 12px; color: var(--_muted); font-size: 10px; font-variant-numeric: tabular-nums; }
    .runway { position: relative; height: var(--_height); margin-top: 44px; border-radius: 12px; }
    .track { position: absolute; inset-inline: 14px; top: calc(50% - 4px); height: 8px; border: 1.5px solid var(--_ink); border-radius: 6px; background: var(--_line); overflow: hidden; }
    .fill { display: block; height: 100%; background: var(--_accent); }
    .ink { position: absolute; top: calc(50% - 35px); left: 0; width: 100%; height: 70px; pointer-events: none; overflow: hidden; }
    .wake { fill: var(--_accent); stroke: var(--_ink); stroke-width: 1; stroke-linejoin: round; opacity: 0; }
    .streaks { fill: none; stroke: var(--_ink); stroke-width: 1.1; stroke-linecap: round; opacity: 0; }
    .thumb-wrap { position: absolute; top: 50%; width: 28px; height: 28px; transform: translate(-50%, -50%); pointer-events: none; }
    .thumb { display: grid; place-items: center; width: 100%; height: 100%; border: 1.7px solid var(--_ink); border-radius: 11px 12px 10px 12px; background: var(--_paper); color: var(--_ink); box-shadow: 2px 3px 0 var(--_ink); }
    .thumb::before, .thumb::after { content: ''; position: absolute; width: 2px; height: 9px; border-radius: 2px; background: currentColor; transform: rotate(16deg); }
    .thumb::before { margin-inline-start: -5px; }.thumb::after { margin-inline-start: 5px; }
    output { position: absolute; top: -39px; min-width: 46px; max-width: 100%; padding: 3px 8px; border: 1.5px solid var(--_ink); border-radius: 8px 9px 7px 8px; background: var(--_accent); color: var(--_on-accent); font-size: 12px; font-weight: 750; line-height: 1.5; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: clip; transform: translateX(-50%); transform-origin: 50% 145%; box-shadow: 2px 2px 0 var(--_ink); pointer-events: none; }
    .bubble-tip { position: absolute; top: -12px; width: 7px; height: 7px; border-inline-end: 1.5px solid var(--_ink); border-bottom: 1.5px solid var(--_ink); background: var(--_accent); transform: translateX(-50%) rotate(45deg); pointer-events: none; }
    input { position: absolute; inset: 0; display: block; appearance: none; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; }
    input::-webkit-slider-runnable-track { height: 8px; background: transparent; }
    input::-webkit-slider-thumb { appearance: none; width: 28px; height: 28px; margin-top: -10px; }
    input::-moz-range-track { height: 8px; background: transparent; }
    input::-moz-range-thumb { width: 28px; height: 28px; border: 0; }
    .runway:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 5px; }
    .field:has(input:disabled) { opacity: .55; }
    :host([disabled]) .field { opacity: 1; }
    input:disabled { cursor: not-allowed; }
    @media (forced-colors: active) { .thumb { background: Canvas; border-color: CanvasText; }.track { border-color: CanvasText; }.fill { background: Highlight; } output { background: Canvas; color: CanvasText; } }
  `;

  get value(): number {
    const min = numberAttribute(this, 'min', 0);
    const max = Math.max(min, numberAttribute(this, 'max', 100));
    const value = this.currentValue ?? numberAttribute(this, 'value', min + (max - min) / 2);
    let result = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min + (max - min) / 2));
    if (this.getAttribute('step') !== 'any') {
      const suppliedStep = numberAttribute(this, 'step', 1);
      const step = suppliedStep > 0 ? suppliedStep : 1;
      const base = this.hasAttribute('min') ? min : numberAttribute(this, 'value', 0);
      const lower = Math.ceil((min - base) / step);
      const upper = Math.floor((max - base) / step);
      if (lower <= upper) result = base + Math.min(upper, Math.max(lower, Math.round((result - base) / step))) * step;
    }
    return Number(result.toPrecision(15));
  }

  set value(value: number) { this.currentValue = Number(value); if (this.mounted) this.sync(); }

  override attributeChangedCallback(name?: string): void {
    if (name === 'value') this.currentValue = undefined;
    super.attributeChangedCallback();
  }

  protected render(): string {
    return `<div class="field" part="field"><div class="heading"><label for="range" part="label"></label><span class="limits" aria-hidden="true"><span class="minimum"></span><span class="maximum"></span></span></div><div class="runway" part="runway"><div class="track" part="track"><span class="fill" part="fill"></span></div><svg class="ink" viewBox="0 0 280 70" preserveAspectRatio="none" aria-hidden="true"><path class="wake"></path><path class="streaks"></path></svg><span class="thumb-wrap" aria-hidden="true"><span class="thumb" part="thumb"></span></span><output for="range" part="value"></output><span class="bubble-tip" aria-hidden="true"></span><input id="range" part="control" type="range"></div></div>`;
  }

  private cacheElements(): void {
    this.control = this.query<HTMLInputElement>('input');
    this.runway = this.query('.runway');
    this.thumb = this.query('.thumb');
    this.bubble = this.query<HTMLOutputElement>('output');
    this.fill = this.query('.fill');
    this.ink = this.root.querySelector<SVGSVGElement>('.ink')!;
    this.wake = this.root.querySelector<SVGPathElement>('.wake')!;
    this.streaks = this.root.querySelector<SVGPathElement>('.streaks')!;
  }

  protected override bind(): void {
    this.cacheElements();
    const input = this.control!;
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(() => this.measure());
    this.resizeObserver.observe(this.runway);
    this.resizeObserver.observe(this.bubble);
    this.measure();
    this.listen(input, 'pointerdown', event => {
      if (!(event instanceof PointerEvent) || !event.isPrimary || event.button !== 0 || this.disabled) return;
      this.pointerId = event.pointerId;
      this.dragging = true;
      this.braking = false;
      this.tailLength = 0;
      this.speed = motionRate(this);
      cancelMotion(this.root);
    });
    this.listen(document, 'pointerup', event => {
      if (!(event instanceof PointerEvent) || event.pointerId !== this.pointerId) return;
      this.pointerId = undefined;
      this.dragging = false;
    });
    this.listen(document, 'pointercancel', event => {
      if (!(event instanceof PointerEvent) || event.pointerId !== this.pointerId) return;
      this.snap();
    });
    this.listen(window, 'blur', () => this.snap());
    this.listen(document, 'koma:motionchange', () => this.snap());
    this.listen(input, 'keydown', event => {
      if (!(event instanceof KeyboardEvent) || !(event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End' || event.key.startsWith('Page'))) return;
      this.braking = false;
      this.tailLength = 0;
      this.speed = motionRate(this);
      cancelMotion(this.root);
    });
    for (const type of ['input', 'change']) this.listen(input, type, event => {
      event.stopPropagation();
      if (this.disabled) return;
      const previous = this.target;
      this.currentValue = input.valueAsNumber;
      this.userEditing = true;
      try { this.sync(); } finally { this.userEditing = false; }
      if (type === 'input') {
        const delta = this.target - previous;
        if (delta) this.direction = Math.sign(delta);
        this.speed = motionRate(this);
        if (motionEnabled(this)) this.startFrame();
        else this.snap();
      } else {
        this.dragging = false;
        // Keep the same attached stroke: release only shortens it, never spawns new artwork.
        this.braking = this.tailLength > .3 && richMotion(this);
        if (this.braking) this.startFrame();
      }
      this.emit(type, { value: this.value });
    });
  }

  protected sync(): void {
    if (!this.control) this.cacheElements();
    const input = this.control!;
    for (const name of ['min', 'max', 'step']) {
      const value = this.getAttribute(name);
      if (value === null) input.removeAttribute(name);
      else input.setAttribute(name, value);
    }
    // The native default value also defines the step base, not the current value.
    const defaultValue = this.getAttribute('value');
    if (defaultValue === null) input.removeAttribute('value');
    else input.setAttribute('value', defaultValue);
    input.value = String(this.value);
    this.currentValue = input.valueAsNumber;
    input.disabled = this.disabled;
    this.applyAriaLabel(input, '数值');
    const formatted = `${input.value}${this.getAttribute('unit') || ''}`;
    input.setAttribute('aria-valuetext', formatted);
    this.query('label').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '数值';
    this.bubble.textContent = formatted;
    const min = numberAttribute(this, 'min', 0);
    const max = Math.max(min, numberAttribute(this, 'max', 100));
    this.query('.minimum').textContent = String(min);
    this.query('.maximum').textContent = String(max);
    this.target = max === min ? 0 : (input.valueAsNumber - min) / (max - min);
    this.formValue(input.value, input.value);
    this.validate(input.validity, input.validationMessage, input);
    if (!this.userEditing || this.disabled || !motionEnabled(this)) this.snap();
  }

  private measure(): void {
    this.width = Math.max(28, this.runway.clientWidth);
    this.bubbleWidth = this.bubble.offsetWidth;
    this.ink.setAttribute('viewBox', `0 0 ${this.width} 70`);
    this.paint();
  }

  private snap(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.frameTime = 0;
    this.velocity = 0;
    this.tailLength = 0;
    this.braking = false;
    this.dragging = false;
    this.pointerId = undefined;
    this.position = this.target;
    if (!this.control) return;
    cancelMotion(this.root);
    this.paint();
  }

  private startFrame(): void {
    if (this.frame || !this.isConnected) return;
    this.frameTime = performance.now();
    this.frame = requestAnimationFrame(this.stepFrame);
  }

  private readonly stepFrame = (now: number): void => {
    this.frame = 0;
    if (!this.isConnected || this.disabled || !motionEnabled(this)) { this.snap(); return; }
    const elapsed = Math.min(.032, Math.max(0, (now - this.frameTime) / 1000)) * this.speed;
    this.frameTime = now;
    const steps = Math.max(1, Math.ceil(elapsed / .008));
    const dt = elapsed / steps;
    for (let step = 0; step < steps; step++) {
      this.velocity += ((this.target - this.position) * 460 - this.velocity * 29) * dt;
      this.position += this.velocity * dt;
    }
    if (this.braking) {
      this.tailLength *= Math.exp(-elapsed * 12);
      if (this.tailLength < .3) { this.tailLength = 0; this.braking = false; }
    }
    if (Math.abs(this.position - this.target) < .0001 && Math.abs(this.velocity) < .003 && !this.braking) {
      this.position = this.target;
      this.velocity = 0;
      this.paint();
      return;
    }
    this.paint();
    this.frame = requestAnimationFrame(this.stepFrame);
  };

  private paint(): void {
    const travel = this.width - 28;
    const x = 14 + this.position * travel;
    const rich = richMotion(this);
    const magnitude = Math.abs(this.velocity);
    const direction = this.direction;
    const stretch = 1 + Math.min(rich ? .48 : .1, magnitude * (rich ? .14 : .025));
    const lean = Math.max(-12, Math.min(12, -this.velocity * (rich ? 4 : 1)));
    this.thumb.parentElement!.style.left = `${x}px`;
    this.thumb.style.transformOrigin = direction > 0 ? '75% 50%' : '25% 50%';
    this.thumb.style.transform = `rotate(${-lean * .45}deg) scale(${stretch}, ${1 / Math.sqrt(stretch)})`;
    const halfBubble = Math.min(this.width / 2, this.bubbleWidth / 2 + 2);
    const bubbleX = Math.max(halfBubble, Math.min(this.width - halfBubble, x));
    this.bubble.style.left = `${bubbleX}px`;
    this.bubble.style.transform = `translateX(-50%) rotate(${lean}deg)`;
    this.tip ??= this.query('.bubble-tip');
    this.tip.style.left = `${Math.max(8, Math.min(this.width - 8, x))}px`;
    this.fill.style.width = `${Math.max(0, Math.min(1, this.position)) * 100}%`;
    if (!this.braking) this.tailLength = rich && this.dragging ? Math.min(72, magnitude * travel * .07) : 0;
    const length = Math.max(0, Math.min(this.tailLength, direction > 0 ? x - 2 : this.width - x - 2));
    const tail = x - direction * length;
    const opacity = rich ? Math.min(.8, Math.max(0, (length - 1) / 20)) : 0;
    this.wake.style.opacity = String(opacity);
    this.streaks.style.opacity = String(opacity * Math.min(1, Math.max(0, (length - 24) / 24)) * .65);
    if (opacity) {
      this.wake.setAttribute('d', `M${x} 29C${x - direction * length * .28} 27 ${tail + direction * length * .4} 34 ${tail} 35Q${tail + direction * length * .55} 39 ${x} 41Z`);
      this.streaks.setAttribute('d', `M${tail + direction * 3} 24L${x - direction * 20} 24M${tail + direction * 12} 46L${x - direction * 12} 46`);
    }
  }


  formResetCallback(): void { this.currentValue = undefined; if (this.mounted) this.sync(); }
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = Number(state);
  }

  override disconnectedCallback(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.snap();
    super.disconnectedCallback();
  }
}

define('koma-slider', KomaSlider);
