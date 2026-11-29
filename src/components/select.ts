import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

const optionAttributes = ['value', 'label', 'disabled', 'selected', 'hidden', 'title'];

export class KomaSelect extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'placeholder', 'motion'];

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
  private pickerEscape?: AbortController;
  private pickerEscapeTimer?: number;

  protected override styles = `
    :host { width: 280px; }
    .caption { display: block; margin-bottom: 8px; font-size: .92em; font-weight: 650; overflow-wrap: anywhere; }
    .field { position: relative; display: flex; align-items: center; min-width: 0; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: box-shadow calc(140ms / var(--koma-motion-rate, 1)), border-color calc(140ms / var(--koma-motion-rate, 1)); }
    select { appearance: none; width: 100%; min-width: 0; min-height: var(--_height); padding: 9px 54px 9px 13px; border: 0; border-radius: inherit; background: transparent; color: var(--_ink); font: inherit; cursor: pointer; }
    option, optgroup { color: var(--_ink); background: var(--_paper); }
    select:focus { outline: none; }
    .field:has(select:focus-visible), .field:has(select:open) { outline: 2px solid var(--_ink); outline-offset: 2px; border-color: var(--_ink); }
    .field:has(select:not(:disabled)):not(:focus-within):hover { border-color: var(--_muted); }
    .field:has(select[aria-invalid="true"]) { border-color: var(--_danger); background: color-mix(in srgb, var(--_danger) 3%, var(--_paper)); }
    .field:has(select[aria-invalid="true"]:focus-visible) { outline-color: var(--_danger); }
    .field:has(select:disabled) { opacity: .58; border-style: dashed; box-shadow: none; }
    :host([disabled]) .field { opacity: 1; }
    select:disabled { cursor: not-allowed; }
    .chevron { position: absolute; inset-inline-end: 14px; width: 10px; height: 10px; border-inline-end: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: translateY(-3px) rotate(45deg); transition: transform calc(160ms / var(--koma-motion-rate, 1)) ease; pointer-events: none; }
    .chosen { position: absolute; inset-inline-end: 32px; width: 14px; height: 14px; overflow: visible; pointer-events: none; }
    .chosen path { fill: none; stroke: var(--_ink); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 0; opacity: 0; }
    @supports (appearance: base-select) {
      select, select::picker(select) { appearance: base-select; }
      select::picker-icon { display: none; }
      .field:has(select:open) .chevron { transform: translateY(2px) rotate(225deg); }
      select::picker(select) { min-inline-size: anchor-size(width); max-inline-size: calc(100vw - 24px); max-block-size: min(320px, 45dvh); margin-block: 7px; padding: 5px; border: 1.5px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 3px 4px 0 color-mix(in srgb, var(--_ink) 18%, transparent), 0 9px 22px color-mix(in srgb, var(--_ink) 8%, transparent); overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; opacity: 1; transform: none; transform-origin: 50% 0; transition: opacity calc(130ms / var(--koma-motion-rate, 1)), transform calc(160ms / var(--koma-motion-rate, 1)) cubic-bezier(.2,.7,.2,1); }
      @starting-style { select:open::picker(select) { opacity: .25; transform: translateY(-3px); } }
      option { min-block-size: var(--_height); padding: 9px 12px; gap: 12px; border: 1px solid transparent; border-radius: max(4px, calc(var(--_radius) - 4px)); background: transparent; font-weight: 500; cursor: pointer; outline: none; }
      option:checked { background: color-mix(in srgb, var(--_accent) 27%, var(--_paper)); border-color: color-mix(in srgb, var(--_ink) 24%, transparent); font-weight: 650; }
      option:not(:disabled):is(:hover, :focus) { background: color-mix(in srgb, var(--_accent) 38%, var(--_paper)); border-color: var(--_muted); color: var(--_ink); }
      option:disabled { color: var(--_muted); cursor: not-allowed; }
      option::checkmark { content: ''; order: 1; flex: 0 0 6px; width: 6px; height: 10px; margin-inline: auto 3px; border-inline-end: 2px solid var(--_ink); border-bottom: 2px solid var(--_ink); transform: rotate(42deg); opacity: 0; }
      option:checked::checkmark { opacity: 1; }
      optgroup { padding-block: 4px; }
    }
    .helper, .error { margin: 7px 0 0; font-size: .85em; line-height: 1.5; overflow-wrap: anywhere; }
    .helper { color: color-mix(in srgb, var(--_ink) 65%, var(--_muted)); }
    .error { color: var(--_danger); padding-inline-start: 8px; border-inline-start: 2px solid currentColor; }
    :host([data-koma-still]) select::picker(select), :host([motion="off"]) select::picker(select) { transition: none; }
    @media (prefers-reduced-motion: reduce) { select::picker(select) { transition: none; } }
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
    cancelMotion(this.root);
    this.clearPickerEscape();
    this.optionObserver.disconnect();
    super.disconnectedCallback();
  }

  protected render(): string {
    return '<label class="caption" part="label" for="control"></label><div class="field" part="field"><svg class="chosen" viewBox="0 0 14 14" aria-hidden="true"><path pathLength="1" d="m2.2 7.2 3.1 3L12 3.5"/></svg><span class="chevron" aria-hidden="true"></span></div><p id="helper" class="helper" part="helper" hidden></p><p id="error" class="error" part="error" role="alert" hidden></p>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => {
      cancelMotion(this.root);
      for (const animation of this.control.getAnimations({ subtree: true })) animation.cancel();
    });
    const field = this.query('.field');
    if (this.control.parentElement !== field) field.prepend(this.control);
    for (const type of ['input', 'change']) {
      this.listen(this.control, type, (event) => {
        event.stopPropagation();
        if (this.disabled) return;
        this.sync();
        if (type === 'change') {
          const tick = this.root.querySelector('.chosen path');
          if (tick) animateMotion(this, tick, [
            { opacity: 0, strokeDashoffset: richMotion(this) ? '1' : '0' },
            { opacity: 1, strokeDashoffset: '0', offset: .45 },
            { opacity: 0, strokeDashoffset: '0' },
          ], { duration: richMotion(this) ? 380 : 180, easing: 'ease-out' });
        }
        this.emit(type, { value: this.control.value });
      });
    }
    this.listen(this.control, 'keydown', event => {
      const key = event as KeyboardEvent;
      if (key.key !== 'Escape' || !CSS.supports('selector(select:open)') || !this.control.matches(':open')) return;
      // Preserve the native picker's Escape default, but not an enclosing modal's cancel.
      key.stopPropagation();
      this.clearPickerEscape();
      const guard = new AbortController();
      this.pickerEscape = guard;
      let node: Node | null = this;
      while (node) {
        if (node instanceof HTMLDialogElement) node.addEventListener('cancel', cancel => {
          cancel.preventDefault();
          cancel.stopImmediatePropagation();
        }, { capture: true, signal: guard.signal });
        node = node instanceof Element && node.assignedSlot ? node.assignedSlot
          : node.parentNode ?? (node instanceof ShadowRoot ? node.host : null);
      }
      this.pickerEscapeTimer = window.setTimeout(() => this.clearPickerEscape(), 0);
    });
  }

  private clearPickerEscape(): void {
    this.pickerEscape?.abort();
    this.pickerEscape = undefined;
    clearTimeout(this.pickerEscapeTimer);
    this.pickerEscapeTimer = undefined;
  }

  protected sync(): void {
    cancelMotion(this.root);
    for (const animation of this.control.getAnimations({ subtree: true })) animation.cancel();
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    const field = this.query('.field');
    if (this.control.parentElement !== field) field.prepend(this.control);
    this.prepareControl();
    const control = this.control;
    control.disabled = this.disabled;
    control.required = this.required;
    control.name = this.name;
    this.applyAriaLabel(control, '选择选项');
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
