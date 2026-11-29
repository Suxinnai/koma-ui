import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { feedback } from '../core/motion.js';

export class KomaSwitch extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'checked'];
  private currentChecked?: boolean;
  private currentValue?: string;
  protected override styles = `
    label { display: inline-flex; align-items: center; gap: 10px; min-height: var(--_height); cursor: pointer; }
    .toggle { position: relative; display: inline-flex; flex: 0 0 52px; width: 52px; height: 30px; }
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
    .track { width: 100%; border: 1.5px solid var(--_ink); border-radius: 99px; background: var(--_line); box-shadow: 2px 2px 0 var(--_ink); pointer-events: none; }
    .track::after { content: ''; display: block; width: 20px; height: 20px; margin: 3.5px; border: 1px solid var(--_ink); border-radius: 50%; background: var(--_paper); transition: transform 160ms ease; }
    input:checked + .track { background: var(--_accent); }
    input:checked + .track::after { transform: translateX(21px); background: var(--_ink); }
    input:focus-visible + .track { outline: 2px solid var(--_ink); outline-offset: 3px; }
    label:has(input:disabled) { cursor: not-allowed; opacity: .55; }
    :host([disabled]) label { opacity: 1; }
    :host([motion='off']) .track::after { transition: none; }
  `;

  get checked(): boolean { return this.currentChecked ?? this.hasAttribute('checked'); }
  set checked(value: boolean) { this.currentChecked = Boolean(value); if (this.mounted) this.sync(); }
  get value(): string { return this.currentValue ?? this.getAttribute('value') ?? 'on'; }
  set value(value: string) { this.currentValue = String(value); if (this.mounted) this.sync(); }

  override attributeChangedCallback(name?: string): void {
    if (name === 'checked') this.currentChecked = this.hasAttribute('checked');
    if (name === 'value') this.currentValue = this.getAttribute('value') ?? 'on';
    super.attributeChangedCallback();
  }

  protected render(): string {
    return '<label part="label"><span class="toggle"><input part="control" type="checkbox" role="switch"><span class="track" part="track"></span></span><span class="text" part="text"></span></label>';
  }

  protected override bind(): void {
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      this.currentChecked = input.checked;
      this.sync();
      this.emit(type, { checked: this.checked, value: this.value });
      if (type === 'change') feedback(this, 'pop', this.query('.toggle'));
    });
  }

  protected sync(): void {
    const input = this.query<HTMLInputElement>('input');
    input.checked = this.checked;
    input.value = this.value;
    input.disabled = this.disabled;
    input.required = this.required;
    this.label(input, '开关');
    this.query('.text').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '开关';
    this.formValue(this.checked ? this.value : null, this.checked ? 'checked' : 'unchecked');
    this.validate(input.validity, input.validationMessage, input);
  }

  formResetCallback(): void {
    this.currentChecked = this.hasAttribute('checked');
    this.currentValue = this.getAttribute('value') ?? 'on';
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.checked = state === 'checked';
  }
}

define('koma-switch', KomaSwitch);
