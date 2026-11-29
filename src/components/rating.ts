import { define, formAttributes, KomaFormElement, numberAttribute } from '../core/element.js';
import { feedback } from '../core/motion.js';

let ratingSequence = 0;

export class KomaRating extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'max'];
  private currentValue?: number;
  private readonly groupName = `koma-rating-${++ratingSequence}`;
  private inputs: HTMLInputElement[] = [];
  protected override styles = `
    .caption { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
    .row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    .choices { display: flex; flex-wrap: wrap; gap: 2px; max-width: 100%; }
    .star { position: relative; display: grid; place-items: center; width: var(--_height); height: var(--_height); border: 1px solid transparent; border-radius: 8px; cursor: pointer; }
    .star:hover { border-color: var(--_line); background: var(--_paper); }
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
    .shape { width: 30px; height: 30px; background: var(--_muted); clip-path: polygon(50% 0, 62% 32%, 97% 35%, 71% 57%, 79% 93%, 50% 74%, 21% 93%, 29% 57%, 3% 35%, 38% 32%); pointer-events: none; }
    .shape::after { content: ''; display: block; width: 100%; height: 100%; background: var(--_paper); clip-path: inherit; transform: scale(.8); }
    .star[data-filled] .shape { background: var(--_ink); }
    .star[data-filled] .shape::after { background: var(--_accent); }
    .star:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; }
    input:focus-visible { outline: none; }
    output { min-width: 3ch; font-variant-numeric: tabular-nums; font-size: 12px; color: var(--_muted); }
    button { min-height: var(--_height); padding: 8px; border: 0; border-radius: 6px; background: transparent; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
    button:disabled { opacity: .4; }
    .group[aria-disabled='true'] { opacity: .5; }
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
    for (const type of ['input', 'change']) this.listen(this.root, type, (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
      event.stopPropagation();
      if (this.disabled) return;
      this.currentValue = Number(input.value);
      this.sync();
      this.emit(type, { value: this.value });
      if (type === 'change') feedback(this, 'spark', input.parentElement!);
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

  private selectFromUser(value: number, focus: boolean): void {
    if (this.disabled) return;
    const changed = this.value !== value;
    this.currentValue = value;
    this.sync();
    if (focus) this.inputs[Math.max(0, this.value - 1)]?.focus();
    if (!changed) return;
    this.emit('input', { value: this.value });
    this.emit('change', { value: this.value });
    feedback(this, 'spark', this.query('.choices'));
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
      label.append(input, shape);
      choices.append(label);
      this.inputs.push(input);
    }
  }

  protected sync(): void {
    this.rebuild();
    this.currentValue = this.value;
    const group = this.query('.group');
    this.label(group, '评分');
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
