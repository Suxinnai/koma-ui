import { KomaElement, define, numberAttribute } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

export class KomaProgress extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'value', 'motion', 'disabled'];
  private currentValue = 0;
  private valueInitialized = false;
  private completed = false;

  protected override styles = `
    :host { display: block; width: min(100%, 420px); }
    .label { display: block; margin-bottom: 7px; font-size: 12px; font-weight: 700; }
    .track { height: 10px; overflow: hidden; border: 1px solid var(--_ink); border-radius: 999px; background: var(--_paper); }
    .fill { position: relative; height: 100%; width: 0; overflow: hidden; border-radius: inherit; background: var(--_accent); }
    .nib { position: absolute; inset: 0 0 0 auto; width: 7px; background: var(--_on-accent); opacity: .8; clip-path: polygon(35% 0, 100% 0, 65% 100%, 0 100%); }
    .strokes { position: absolute; top: 0; right: 9px; width: 25px; height: 8px; fill: none; stroke: var(--_on-accent); stroke-width: 1; stroke-linecap: round; opacity: 0; pointer-events: none; }
    .reading { display: flex; align-items: center; gap: 5px; margin-top: 6px; }
    .value { color: var(--_muted); font-size: 12px; font-variant-numeric: tabular-nums; }
    .lock { width: 22px; height: 18px; visibility: hidden; fill: none; stroke: var(--_ink); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
    .lock[data-complete] { visibility: visible; }
    .lock-check, .lock-line { stroke-dasharray: 1; }
  `;

  protected override render(): string {
    return `<div class="label"></div><div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="fill"><span class="nib" aria-hidden="true"></span><svg class="strokes" viewBox="0 0 25 8" aria-hidden="true"><path d="M2 2.5 11 2M8 5.5 21 5" /></svg></div></div><div class="reading"><span class="value"></span><svg class="lock" viewBox="0 0 22 18" aria-hidden="true"><path class="lock-check" pathLength="1" d="m5 6 3.5 3.5L16 3" /><path class="lock-line" pathLength="1" d="m3 14 15-1" /></svg></div>`;
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
  }

  protected override sync(): void {
    if (!this.valueInitialized) {
      this.currentValue = this.readAttributeValue();
      this.valueInitialized = true;
    }
    const track = this.query<HTMLElement>('.track');
    const fill = this.query<HTMLElement>('.fill');
    const label = this.query<HTMLElement>('.label');
    const valueText = this.query<HTMLElement>('.value');
    const name = this.getAttribute('label') || this.getAttribute('aria-label') || 'Progress';
    label.textContent = this.getAttribute('label') || '';
    label.hidden = !label.textContent;
    this.applyAriaLabel(track, name);
    track.setAttribute('aria-valuenow', String(this.currentValue));
    fill.style.width = `${this.currentValue}%`;
    valueText.textContent = `${this.currentValue}%`;
    this.query<HTMLElement>('.nib').hidden = this.currentValue <= 0 || this.currentValue >= 100;
    this.root.querySelector('.lock')?.toggleAttribute('data-complete', this.currentValue >= 100);
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (this.mounted && (name === 'motion' || name === 'disabled')) cancelMotion(this.root);
    if (name === 'value' && this.mounted) {
      cancelMotion(this.root);
      const previous = this.currentValue;
      this.currentValue = this.readAttributeValue();
      super.attributeChangedCallback(name, oldValue, newValue);
      this.animateAdvance(previous, this.currentValue);
      this.checkComplete(previous, this.currentValue);
      return;
    }
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  private readAttributeValue(): number {
    return Math.max(0, Math.min(100, numberAttribute(this, 'value', 0)));
  }

  private checkComplete(previous: number, next: number): void {
    if (previous < 100 && next >= 100 && !this.completed) {
      this.completed = true;
      // Completion is committed synchronously, independently of the ink decoration.
      this.emit('complete');
    } else if (next < 100) {
      this.completed = false;
    }
  }

  private animateAdvance(previous: number, next: number): void {
    if (!this.mounted || this.disabled || next <= previous || !this.isConnected) return;
    const full = richMotion(this);
    if (next >= 100) {
      const check = this.root.querySelector<SVGPathElement>('.lock-check');
      const line = this.root.querySelector<SVGPathElement>('.lock-line');
      if (check) animateMotion(this, check, [
        { strokeDashoffset: '1', opacity: .4 },
        { strokeDashoffset: '0', opacity: 1 },
      ], { duration: full ? 240 : 130, easing: 'ease-out' });
      if (line && full) animateMotion(this, line, [
        { strokeDashoffset: '1' }, { strokeDashoffset: '0' },
      ], { duration: 160, delay: 100, fill: 'backwards', easing: 'ease-out' });
      return;
    }
    animateMotion(this, this.query('.nib'), full ? [
      { transform: 'translateX(-3px) skewX(-12deg)', opacity: .45 },
      { transform: 'translateX(0) skewX(3deg)', opacity: 1, offset: .65 },
      { transform: 'none', opacity: .8 },
    ] : [{ opacity: .45 }, { opacity: .8 }], { duration: full ? 220 : 120, easing: 'ease-out' });
    const strokes = this.root.querySelector<SVGSVGElement>('.strokes');
    if (full && strokes) animateMotion(this, strokes, [
      { transform: 'translateX(-5px)', opacity: 0 },
      { transform: 'translateX(-1px)', opacity: .5, offset: .3 },
      { transform: 'translateX(0)', opacity: 0 },
    ], { duration: 260, easing: 'ease-out' });
  }

  get value(): number { return this.valueInitialized ? this.currentValue : this.readAttributeValue(); }
  set value(value: number) {
    const next = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
    const previous = this.value;
    if (this.mounted) cancelMotion(this.root);
    this.currentValue = next;
    this.valueInitialized = true;
    if (this.mounted) {
      this.sync();
      this.animateAdvance(previous, next);
    }
    this.checkComplete(previous, next);
  }

  reset(): void { this.value = 0; }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
}

define('koma-progress', KomaProgress);
