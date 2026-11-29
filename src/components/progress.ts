import { KomaElement, define, numberAttribute } from '../core/element.js';
import { feedback } from '../core/motion.js';

export class KomaProgress extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'value'];
  private currentValue = 0;
  private valueInitialized = false;
  private completed = false;

  protected override styles = `
    :host { display: block; width: min(100%, 420px); }
    .label { display: block; margin-bottom: 7px; font-size: 12px; font-weight: 700; }
    .track { height: 10px; overflow: hidden; border: 1px solid var(--_ink); border-radius: 999px; background: var(--_paper); }
    .fill { height: 100%; width: 0; background: var(--_accent); transition: width .2s ease; }
    .value { display: block; margin-top: 6px; color: var(--_muted); font-size: 12px; }
  `;

  protected override render(): string {
    return `<div class="label"></div><div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="fill"></div></div><span class="value"></span>`;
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
    this.label(track, name);
    track.setAttribute('aria-valuenow', String(this.currentValue));
    fill.style.width = `${this.currentValue}%`;
    valueText.textContent = `${this.currentValue}%`;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (name === 'value' && oldValue !== newValue && this.mounted) {
      const previous = this.currentValue;
      this.currentValue = this.readAttributeValue();
      super.attributeChangedCallback(name, oldValue, newValue);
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
      if (this.mounted) feedback(this, 'spark', this.query('.track'));
      this.emit('complete');
    } else if (next < 100) {
      this.completed = false;
    }
  }

  get value(): number { return this.valueInitialized ? this.currentValue : this.readAttributeValue(); }
  set value(value: number) {
    const next = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
    const previous = this.value;
    this.currentValue = next;
    this.valueInitialized = true;
    if (this.mounted) this.sync();
    this.checkComplete(previous, next);
  }

  reset(): void { this.value = 0; }
}

define('koma-progress', KomaProgress);
