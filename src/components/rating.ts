import { define, formAttributes, KomaFormElement, numberAttribute } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

let ratingSequence = 0;

export class KomaRating extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'max', 'motion'];
  private currentValue?: number;
  private cadenceFrom = 0;
  private readonly groupName = `koma-rating-${++ratingSequence}`;
  private inputs: HTMLInputElement[] = [];
  protected override styles = `
    .caption { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
    .row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    .choices { display: flex; flex-wrap: wrap; gap: 2px; max-width: 100%; }
    .star { position: relative; display: grid; place-items: center; width: var(--_height); height: var(--_height); border: 1px solid transparent; border-radius: 8px; cursor: pointer; }
    .star:has(input:not(:disabled)):hover { border-color: var(--_muted); background: color-mix(in srgb, var(--_accent) 12%, var(--_paper)); }
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
    .shape { position: relative; width: 30px; height: 30px; background: color-mix(in srgb, var(--_muted) 75%, var(--_ink)); clip-path: polygon(50% 0, 62% 32%, 97% 35%, 71% 57%, 79% 93%, 50% 74%, 21% 93%, 29% 57%, 3% 35%, 38% 32%); transform-origin: 50% 70%; pointer-events: none; }
    .shape::after, .fill { position: absolute; inset: 0; display: block; background: var(--_paper); clip-path: inherit; transform: scale(.8); }
    .shape::after { content: ''; }
    .fill { z-index: 1; background: var(--_accent); opacity: 0; }
    .star[data-filled] .shape { background: var(--_ink); }
    .star[data-filled] .fill { opacity: 1; }
    .glint { position: absolute; inset-block-start: 2px; inset-inline-end: 2px; width: 9px; height: 13px; background: var(--_ink); clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%); opacity: 0; pointer-events: none; }
    .star:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; }
    input:focus-visible { outline: none; }
    output { min-width: 3ch; font-variant-numeric: tabular-nums; font-size: 12px; color: color-mix(in srgb, var(--_ink) 75%, var(--_muted)); }
    button { min-height: var(--_height); padding: 8px; border: 0; border-radius: 6px; background: transparent; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
    button:not(:disabled):hover { color: var(--_ink); background: color-mix(in srgb, var(--_accent) 18%, var(--_paper)); }
    button:disabled { opacity: .5; cursor: not-allowed; }
    .group[aria-disabled='true'] { opacity: .58; }
    .group[aria-disabled='true'] .star { cursor: not-allowed; }
    :host([disabled]) .group { opacity: 1; }
    @media (forced-colors: active) { .shape { background: CanvasText; } .star[data-filled] { border-color: Highlight; } }
  `;

  get max(): number { return Math.max(1, Math.floor(numberAttribute(this, 'max', 5))); }
  set max(value: number) { this.setAttribute('max', String(value)); }
  get value(): number {
    const value = this.currentValue ?? numberAttribute(this, 'value', 0);
    return Math.min(this.max, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
  }
  set value(value: number) { this.currentValue = Number(value); if (this.mounted) this.sync(); }

  override attributeChangedCallback(name?: string): void {
    if (name === 'value') this.currentValue = undefined;
    super.attributeChangedCallback();
  }

  protected render(): string {
    return '<div class="group" part="group" role="radiogroup"><span class="caption" part="label"></span><div class="row"><div class="choices"></div><output part="value" aria-hidden="true"></output><button type="button" part="clear" aria-label="清除评分">清除</button></div></div>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    for (const type of ['input', 'change']) this.listen(this.root, type, (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
      event.stopPropagation();
      if (this.disabled) return;
      if (type === 'input') this.cadenceFrom = this.value;
      this.currentValue = Number(input.value);
      this.sync();
      if (type === 'change') this.resolveStars(this.cadenceFrom);
      this.emit(type, { value: this.value });
    });
    this.listen(this.query('button'), 'click', () => this.selectFromUser(0, true));
    this.listen(this.query('.choices'), 'keydown', (event) => {
      const key = event as KeyboardEvent;
      if (this.disabled || key.altKey || key.ctrlKey || key.metaKey) return;
      let value: number;
      if (key.key === 'Home') value = 1;
      else if (key.key === 'End') value = this.max;
      else if (key.key === 'Delete' || key.key === 'Backspace' || key.key === '0') value = 0;
      else return; // Arrow keys, Space and Tab retain native radio behavior.
      key.preventDefault();
      this.selectFromUser(value, value !== 0);
    });
  }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }

  private resolveStars(previous: number): void {
    const value = this.value;
    if (value === previous) return;
    const full = richMotion(this);
    const growing = value > previous;
    const low = Math.min(previous, value);
    const high = Math.max(previous, value);
    for (let index = low; index < high; index++) {
      const fill = this.inputs[index]?.parentElement?.querySelector('.fill');
      if (!fill) continue;
      const order = growing ? index - low : high - index - 1;
      animateMotion(this, fill, growing ? [
        { opacity: 0, transform: full ? 'translateY(5px) scale(.8)' : 'scale(.8)' },
        { opacity: 1, transform: 'scale(.8)' },
      ] : [
        { opacity: 1, transform: 'scale(.8)' },
        { opacity: 0, transform: full ? 'translateY(2px) scale(.76)' : 'scale(.8)' },
      ], { duration: growing ? 170 : 115, delay: full ? Math.min(order * 24, 120) : 0, fill: 'backwards', easing: 'ease-out' });
    }
    const selected = this.inputs[value - 1]?.parentElement;
    const shape = selected?.querySelector('.shape');
    if (shape && full && growing) animateMotion(this, shape, [
      { transform: 'rotate(-10deg) translateY(-2px)' },
      { transform: 'rotate(3deg)', offset: .6 },
      { transform: 'none' },
    ], { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' });
    const glint = selected?.querySelector('.glint');
    if (glint && full && value === this.max) animateMotion(this, glint, [
      { opacity: 0, transform: 'rotate(-12deg) scale(.5)' },
      { opacity: .9, transform: 'rotate(0deg) scale(1)', offset: .45 },
      { opacity: 0, transform: 'rotate(8deg) scale(.65)' },
    ], { duration: 300, delay: 90, fill: 'backwards', easing: 'ease-out' });
  }

  private selectFromUser(value: number, focus: boolean): void {
    if (this.disabled) return;
    const previous = this.value;
    const changed = previous !== value;
    this.currentValue = value;
    this.sync();
    if (focus) this.inputs[Math.max(0, this.value - 1)]?.focus();
    if (!changed) return;
    this.resolveStars(previous);
    this.emit('input', { value: this.value });
    this.emit('change', { value: this.value });
  }

  private rebuild(): void {
    const choices = this.query('.choices');
    while (this.inputs.length > this.max) this.inputs.pop()!.parentElement!.remove();
    while (this.inputs.length < this.max) {
      const index = this.inputs.length + 1;
      const label = document.createElement('label');
      label.className = 'star';
      label.setAttribute('part', 'star');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = this.groupName;
      input.value = String(index);
      input.setAttribute('part', 'control');
      const shape = document.createElement('span');
      shape.className = 'shape';
      shape.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.className = 'fill';
      shape.append(fill);
      const glint = document.createElement('span');
      glint.className = 'glint';
      glint.setAttribute('aria-hidden', 'true');
      label.append(input, shape, glint);
      choices.append(label);
      this.inputs.push(input);
    }
  }

  protected sync(): void {
    cancelMotion(this.root);
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    this.rebuild();
    this.currentValue = this.value;
    const group = this.query('.group');
    this.applyAriaLabel(group, '评分');
    group.setAttribute('aria-required', String(this.required));
    group.setAttribute('aria-disabled', String(this.disabled));
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '评分';
    for (const [index, input] of this.inputs.entries()) {
      const value = index + 1;
      input.checked = value === this.value;
      input.disabled = this.disabled;
      input.required = this.required;
      input.setAttribute('aria-label', `${value} / ${this.max}`);
      input.parentElement!.toggleAttribute('data-filled', value <= this.value);
    }
    this.query('output').textContent = `${this.value} / ${this.max}`;
    this.query<HTMLButtonElement>('button').disabled = this.disabled || this.value === 0;
    this.formValue(this.value > 0 ? String(this.value) : null, String(this.value));
    const missing = this.required && this.value === 0;
    this.validate(missing ? { valueMissing: true } : {}, missing ? '请选择评分。' : '', this.inputs[0]);
  }

  formResetCallback(): void { this.currentValue = undefined; if (this.mounted) this.sync(); }
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = Number(state);
  }
}

define('koma-rating', KomaRating);
