import { controlStyles } from './styles.js';
import { motionEnabled } from './motion.js';

export const formAttributes = ['disabled', 'required', 'name', 'value', 'label', 'aria-label', 'size', 'helper', 'error'];

export abstract class KomaElement extends HTMLElement {
  protected readonly root: ShadowRoot;
  protected mounted = false;
  protected styles = '';
  private listeners?: AbortController;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open', delegatesFocus: true });
  }

  connectedCallback(): void {
    if (!this.mounted) {
      this.root.innerHTML = `<style>${controlStyles}${this.styles}</style>${this.render()}`;
      this.mounted = true;
      for (const key of ['value', 'checked', 'selected', 'disabled', 'open', 'page', 'total', 'pageSize', 'loading', 'max']) {
        if (!Object.prototype.hasOwnProperty.call(this, key)) continue;
        const value = (this as unknown as Record<string, unknown>)[key];
        delete (this as unknown as Record<string, unknown>)[key];
        (this as unknown as Record<string, unknown>)[key] = value;
      }
    }
    this.listeners?.abort();
    this.listeners = new AbortController();
    this.bind();
    this.listen(document, 'koma:motionchange', () => {
      this.toggleAttribute('data-koma-still', !motionEnabled(this));
    });
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    this.sync();
  }

  disconnectedCallback(): void { this.listeners?.abort(); }
  attributeChangedCallback(_name?: string, _oldValue?: string | null, _newValue?: string | null): void {
    if (this.mounted) this.sync();
  }

  protected abstract render(): string;
  protected bind(): void {}
  protected abstract sync(): void;

  protected query<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing internal element: ${selector}`);
    return element;
  }

  protected listen(target: EventTarget, type: string, listener: (event: Event) => void): void {
    target.addEventListener(type, listener, { signal: this.listeners?.signal });
  }

  protected emit(type: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
  }

  protected applyAriaLabel(control: HTMLElement, fallback: string): void {
    control.setAttribute('aria-label', this.getAttribute('aria-label') || this.getAttribute('label') || fallback);
  }

  get disabled(): boolean { return this.hasAttribute('disabled'); }
  set disabled(value: boolean) { this.toggleAttribute('disabled', Boolean(value)); }
}

export abstract class KomaFormElement extends KomaElement {
  static formAssociated = true;
  protected readonly internals: ElementInternals;
  private fieldsetDisabled = false;

  constructor() {
    super();
    this.internals = this.attachInternals();
  }

  override get disabled(): boolean { return this.hasAttribute('disabled') || this.fieldsetDisabled; }
  override set disabled(value: boolean) { this.toggleAttribute('disabled', Boolean(value)); }
  get required(): boolean { return this.hasAttribute('required'); }
  set required(value: boolean) { this.toggleAttribute('required', Boolean(value)); }
  get name(): string { return this.getAttribute('name') || ''; }
  set name(value: string) { this.setAttribute('name', value); }
  get form(): HTMLFormElement | null { return this.internals.form; }
  get validity(): ValidityState { return this.internals.validity; }
  get validationMessage(): string { return this.internals.validationMessage; }
  get willValidate(): boolean { return this.internals.willValidate; }
  checkValidity(): boolean { return this.internals.checkValidity(); }
  reportValidity(): boolean { return this.internals.reportValidity(); }

  formDisabledCallback(disabled: boolean): void {
    this.fieldsetDisabled = disabled;
    if (this.mounted) this.sync();
  }

  protected formValue(value: string | null, state?: string): void {
    this.internals.setFormValue(this.disabled ? null : value, state ?? value);
  }

  protected validate(flags: ValidityStateFlags = {}, message = '', anchor?: HTMLElement): void {
    this.internals.setValidity(this.disabled ? {} : flags, this.disabled ? '' : message, anchor);
  }
}

export function define(name: string, constructor: CustomElementConstructor): void {
  if (!customElements.get(name)) customElements.define(name, constructor);
}

export function numberAttribute(element: Element, name: string, fallback: number): number {
  const value = element.getAttribute(name);
  if (value === null || value.trim() === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}
