import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { feedback } from '../core/motion.js';

const optionAttributes = ['value', 'label', 'disabled', 'selected', 'hidden', 'title'];

export class KomaSelect extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'placeholder'];

  private readonly control = document.createElement('select');
  private readonly placeholderOption = document.createElement('option');
  private readonly optionCopies = new Map<HTMLOptionElement, HTMLOptionElement>();
  private readonly groupCopies = new Map<HTMLOptGroupElement, HTMLOptGroupElement>();
  private readonly optionObserver = new MutationObserver(() => {
    this.observeOptions();
    if (this.mounted) this.sync();
  });
  private defaultsPending = true;
  private pendingValue?: string;

  protected override styles = `
    :host { width: 280px; }
    .caption { display: block; margin-bottom: 8px; font-size: .92em; font-weight: 650; overflow-wrap: anywhere; }
    .field { position: relative; display: flex; align-items: center; min-width: 0; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: box-shadow 140ms, border-color 140ms; }
    select { appearance: none; width: 100%; min-width: 0; min-height: var(--_height); padding: 9px 38px 9px 13px; border: 0; border-radius: inherit; background: transparent; color: var(--_ink); font: inherit; cursor: pointer; }
    option, optgroup { color: var(--_ink); background: var(--_paper); }
    select:focus { outline: none; }
    .field:has(select:focus-visible), .field:has(select:open) { outline: 2px solid var(--_ink); outline-offset: 2px; border-color: var(--_ink); }
    .field:has(select:not(:disabled)):not(:focus-within):hover { border-color: var(--_muted); }
    .field:has(select[aria-invalid="true"]) { border-color: var(--_danger); }
    .field:has(select[aria-invalid="true"]:focus-visible) { outline-color: var(--_danger); }
    .field:has(select:disabled) { opacity: .5; }
    :host([disabled]) .field { opacity: 1; }
    select:disabled { cursor: not-allowed; }
    .chevron { position: absolute; inset-inline-end: 14px; width: 10px; height: 10px; border-inline-end: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: translateY(-3px) rotate(45deg); transition: transform 160ms ease; pointer-events: none; }
    @supports (appearance: base-select) {
      select, select::picker(select) { appearance: base-select; }
      select::picker-icon { display: none; }
      select:open + .chevron { transform: translateY(2px) rotate(225deg); }
      select::picker(select) { min-inline-size: anchor-size(width); max-inline-size: calc(100vw - 24px); max-block-size: min(320px, 45dvh); margin-block: 6px; padding: 5px; border: 1px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 0 8px 24px color-mix(in srgb, var(--_ink) 14%, transparent); overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
      option { min-block-size: var(--_height); padding: 9px 12px; gap: 12px; border-radius: max(4px, calc(var(--_radius) - 4px)); background: transparent; font-weight: 500; cursor: pointer; outline: none; }
      option:checked { background: color-mix(in srgb, var(--_accent) 20%, var(--_paper)); font-weight: 650; }
      option:not(:disabled):is(:hover, :focus) { background: color-mix(in srgb, var(--_accent) 30%, var(--_paper)); color: var(--_ink); }
      option:disabled { color: var(--_muted); cursor: not-allowed; }
      option::checkmark { order: 1; margin-inline-start: auto; color: var(--_ink); }
      optgroup { padding-block: 4px; }
    }
    .helper, .error { margin: 7px 0 0; font-size: .85em; line-height: 1.5; overflow-wrap: anywhere; }
    .helper { color: var(--_muted); }
    .error { color: var(--_danger); }
  `;

  constructor() {
    super();
    this.control.id = 'control';
    this.control.setAttribute('part', 'control');
    this.placeholderOption.value = '';
  }

  get value(): string {
    this.prepareControl();
    return this.control.value;
  }

  set value(value: string) {
    this.pendingValue = String(value);
    if (this.mounted) this.sync();
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    if (name === 'value' && oldValue !== newValue) {
      this.defaultsPending = true;
      this.pendingValue = undefined;
    }
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observeOptions();
  }

  override disconnectedCallback(): void {
    this.optionObserver.disconnect();
    super.disconnectedCallback();
  }

  protected render(): string {
    return '<label class="caption" part="label" for="control"></label><div class="field" part="field"><span class="chevron" aria-hidden="true"></span></div><p id="helper" class="helper" part="helper" hidden></p><p id="error" class="error" part="error" role="alert" hidden></p>';
  }

  protected override bind(): void {
    const field = this.query('.field');
    if (this.control.parentElement !== field) field.prepend(this.control);
    for (const type of ['input', 'change']) {
      this.listen(this.control, type, (event) => {
        event.stopPropagation();
        if (this.disabled) return;
        this.sync();
        this.emit(type, { value: this.control.value });
        if (type === 'change') feedback(this, 'sweep', field);
      });
    }
  }

  protected sync(): void {
    const field = this.query('.field');
    if (this.control.parentElement !== field) field.prepend(this.control);
    this.prepareControl();
    const control = this.control;
    control.disabled = this.disabled;
    control.required = this.required;
    control.name = this.name;
    this.label(control, '选择选项');
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '选择选项';

    const helper = this.getAttribute('helper') || '';
    const error = this.getAttribute('error') || '';
    const helperElement = this.query('#helper');
    const errorElement = this.query('#error');
    if (helperElement.textContent !== helper) helperElement.textContent = helper;
    if (errorElement.textContent !== error) errorElement.textContent = error;
    helperElement.hidden = !helper;
    errorElement.hidden = !error;
    const descriptions = [helper ? 'helper' : '', error ? 'error' : ''].filter(Boolean).join(' ');
    if (descriptions) control.setAttribute('aria-describedby', descriptions);
    else control.removeAttribute('aria-describedby');
    control.setCustomValidity(error);
    control.setAttribute('aria-invalid', String(!this.disabled && !control.validity.valid));

    const selected = control.selectedOptions[0];
    const unavailable = !selected || selected.disabled || (selected.parentElement instanceof HTMLOptGroupElement && selected.parentElement.disabled);
    this.formValue(unavailable ? null : control.value, control.value);
    this.validate(control.validity, control.validationMessage, control);
  }

  private prepareControl(): void {
    this.reconcileOptions();
    if (this.defaultsPending) {
      let index = -1;
      for (let i = 0; i < this.control.options.length; i++) {
        if (this.control.options[i].defaultSelected) index = i;
      }
      if (index < 0) {
        for (let i = 0; i < this.control.options.length; i++) {
          const option = this.control.options[i];
          if (!option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled)) {
            index = i;
            break;
          }
        }
      }
      this.control.selectedIndex = index;
      const defaultValue = this.getAttribute('value');
      if (defaultValue !== null) this.control.value = defaultValue;
    }
    if (this.pendingValue !== undefined) this.control.value = this.pendingValue;
    if (this.mounted) {
      this.defaultsPending = false;
      this.pendingValue = undefined;
    }
  }

  private reconcileOptions(): void {
    const options = new Set<HTMLOptionElement>();
    const groups = new Set<HTMLOptGroupElement>();
    const desired: HTMLElement[] = [];
    if (this.hasAttribute('placeholder')) {
      const placeholder = this.getAttribute('placeholder') || '';
      if (this.placeholderOption.textContent !== placeholder) this.placeholderOption.textContent = placeholder;
      desired.push(this.placeholderOption);
    }
    const copyOption = (source: HTMLOptionElement): HTMLOptionElement => {
      options.add(source);
      let copy = this.optionCopies.get(source);
      if (!copy) {
        copy = document.createElement('option');
        this.optionCopies.set(source, copy);
      }
      this.copyAttributes(source, copy, optionAttributes);
      if (copy.textContent !== source.textContent) copy.textContent = source.textContent;
      return copy;
    };
    for (const child of this.children) {
      if (child instanceof HTMLOptionElement) desired.push(copyOption(child));
      else if (child instanceof HTMLOptGroupElement) {
        groups.add(child);
        let group = this.groupCopies.get(child);
        if (!group) {
          group = document.createElement('optgroup');
          this.groupCopies.set(child, group);
        }
        this.copyAttributes(child, group, ['label', 'disabled', 'hidden', 'title']);
        const groupOptions: HTMLElement[] = [];
        for (const option of child.children) {
          if (option instanceof HTMLOptionElement) groupOptions.push(copyOption(option));
        }
        this.reconcileChildren(group, groupOptions);
        desired.push(group);
      }
    }
    this.reconcileChildren(this.control, desired);
    for (const source of this.optionCopies.keys()) {
      if (!options.has(source)) this.optionCopies.delete(source);
    }
    for (const source of this.groupCopies.keys()) {
      if (!groups.has(source)) this.groupCopies.delete(source);
    }
  }

  private copyAttributes(source: Element, target: Element, attributes: string[]): void {
    for (const name of attributes) {
      const value = source.getAttribute(name);
      if (value === null) {
        if (target.hasAttribute(name)) target.removeAttribute(name);
      } else if (target.getAttribute(name) !== value) target.setAttribute(name, value);
    }
  }

  private reconcileChildren(parent: HTMLElement, desired: HTMLElement[]): void {
    for (let index = 0; index < desired.length; index++) {
      const child = desired[index];
      if (parent.children[index] !== child) parent.insertBefore(child, parent.children[index] || null);
    }
    while (parent.children.length > desired.length) parent.lastElementChild?.remove();
  }

  private observeOptions(): void {
    this.optionObserver.disconnect();
    this.optionObserver.observe(this, { childList: true });
    const observeOption = (option: HTMLOptionElement): void => {
      this.optionObserver.observe(option, { attributes: true, attributeFilter: optionAttributes, childList: true });
      for (const node of option.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) this.optionObserver.observe(node, { characterData: true });
      }
    };
    for (const child of this.children) {
      if (child instanceof HTMLOptionElement) observeOption(child);
      else if (child instanceof HTMLOptGroupElement) {
        this.optionObserver.observe(child, { attributes: true, attributeFilter: ['label', 'disabled', 'hidden', 'title'], childList: true });
        for (const option of child.children) {
          if (option instanceof HTMLOptionElement) observeOption(option);
        }
      }
    }
  }

  formResetCallback(): void {
    this.pendingValue = undefined;
    this.defaultsPending = true;
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }
}

define('koma-select', KomaSelect);
