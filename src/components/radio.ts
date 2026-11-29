import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { feedback } from '../core/motion.js';

let radioSequence = 0;

export class KomaRadio extends KomaFormElement {
  static observedAttributes = [...formAttributes];
  private currentValue: string | null | undefined;
  private currentOption?: HTMLOptionElement;
  private readonly groupName = `koma-radio-${++radioSequence}`;
  private options: HTMLOptionElement[] = [];
  private readonly rows = new Map<HTMLOptionElement, HTMLLabelElement>();
  private readonly observer = new MutationObserver((records) => {
    if (records.some((record) => record.type === 'attributes' && record.attributeName === 'selected')) {
      this.currentValue = undefined;
      this.currentOption = undefined;
    }
    this.rebuild();
    this.sync();
  });
  protected override styles = `
    :host { min-width: 0; }
    .caption { display: block; margin-bottom: 10px; font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
    .choices { display: flex; flex-wrap: wrap; gap: 10px; }
    .option { position: relative; display: flex; align-items: center; gap: 9px; min-height: var(--_height); max-width: 100%; padding: 8px 13px; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); cursor: pointer; }
    .option:has(input:checked) { background: var(--_accent); color: var(--_on-accent); box-shadow: 2px 2px 0 var(--_ink); }
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
    .dot { flex: 0 0 15px; width: 15px; height: 15px; border: 1.5px solid currentColor; border-radius: 50%; pointer-events: none; }
    input:checked + .dot { box-shadow: inset 0 0 0 3px var(--_accent); background: var(--_on-accent); }
    .option:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; }
    .text { min-width: 0; overflow-wrap: anywhere; }
    .option:has(input:disabled) { opacity: .45; cursor: not-allowed; }
    :host([disabled]) .option { opacity: 1; }
    .empty { margin: 0; min-height: 44px; display: flex; align-items: center; color: var(--_muted); }
    .empty[hidden] { display: none; }
  `;

  private selectedOption(): HTMLOptionElement | undefined {
    const options = this.mounted ? this.options : this.querySelectorAll<HTMLOptionElement>(':scope > option');
    if (this.currentOption) {
      for (const option of options) if (option === this.currentOption) return option;
    }
    const value = this.currentValue === undefined ? this.getAttribute('value') : this.currentValue;
    let selected: HTMLOptionElement | undefined;
    for (const option of options) {
      if (value !== null && option.value === value) return option;
      if (value === null && this.currentValue === undefined && option.hasAttribute('selected')) selected = option;
    }
    return selected;
  }

  get value(): string { return this.selectedOption()?.value ?? ''; }
  set value(value: string) {
    this.currentOption = undefined;
    this.currentValue = String(value);
    if (this.mounted) this.sync();
  }

  override attributeChangedCallback(name?: string): void {
    if (name === 'value') { this.currentValue = undefined; this.currentOption = undefined; }
    super.attributeChangedCallback();
  }

  protected render(): string {
    return '<div class="group" role="radiogroup" part="group" tabindex="-1"><span class="caption" part="label"></span><div class="choices"></div><p class="empty" hidden>暂无选项</p></div>';
  }

  protected override bind(): void {
    this.rebuild();
    this.observer.observe(this, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['value', 'label', 'disabled', 'selected'] });
    for (const type of ['input', 'change']) this.listen(this.root, type, (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
      event.stopPropagation();
      if (this.disabled || input.disabled) return;
      this.currentValue = input.value;
      this.currentOption = this.options.find((option) => this.rows.get(option) === input.parentElement);
      this.sync();
      this.emit(type, { value: this.value });
      if (type === 'change') feedback(this, 'pop', input.parentElement!);
    });
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    super.disconnectedCallback();
  }

  private rebuild(): void {
    this.options = Array.from(this.children).filter((child): child is HTMLOptionElement => child instanceof HTMLOptionElement);
    if (this.currentOption && !this.options.includes(this.currentOption)) {
      this.currentOption = undefined;
      this.currentValue = null;
    }
    const choices = this.query('.choices');
    for (const [option, row] of this.rows) {
      if (!this.options.includes(option)) { row.remove(); this.rows.delete(option); }
    }
    for (const [index, option] of this.options.entries()) {
      let row = this.rows.get(option);
      if (!row) {
        row = document.createElement('label');
        row.className = 'option';
        row.setAttribute('part', 'option');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = this.groupName;
        input.setAttribute('part', 'control');
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.className = 'text';
        row.append(input, dot, text);
        this.rows.set(option, row);
      }
      if (choices.children[index] !== row) choices.insertBefore(row, choices.children[index] ?? null);
      row.querySelector('.text')!.textContent = option.label;
    }
  }

  protected sync(): void {
    const group = this.query('.group');
    this.label(group, '选项');
    group.setAttribute('aria-required', String(this.required));
    group.setAttribute('aria-disabled', String(this.disabled));
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '选项';
    const selected = this.selectedOption();
    let anchor: HTMLElement = group;
    for (const option of this.options) {
      const input = this.rows.get(option)!.querySelector('input')!;
      input.value = option.value;
      input.checked = option === selected;
      input.disabled = this.disabled || option.disabled;
      input.required = this.required;
      if (anchor === group && !input.disabled) anchor = input;
    }
    this.query('.empty').hidden = this.options.length > 0;
    const successful = selected !== undefined && !selected.disabled;
    // Empty option values remain real selections; null is reserved for no selection.
    this.formValue(successful ? selected.value : null, JSON.stringify(selected ? selected.value : null));
    const missing = this.required && !successful;
    this.validate(missing ? { valueMissing: true } : {}, missing ? '请选择一个可用选项。' : '', anchor);
  }

  formResetCallback(): void {
    this.currentValue = undefined;
    this.currentOption = undefined;
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state !== 'string') return;
    try {
      const value: unknown = JSON.parse(state);
      if (value === null || typeof value === 'string') {
        this.currentValue = value;
        this.currentOption = undefined;
      }
    } catch { return; }
    if (this.mounted) this.sync();
  }
}

define('koma-radio', KomaRadio);
