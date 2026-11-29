import { formAttributes, KomaFormElement } from './element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from './motion.js';

/** Native segmented editing and form plumbing, with a component-owned paper picker. */
export abstract class KomaTemporalControl extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'min', 'max', 'step', 'readonly', 'autocomplete', 'motion'];
  private currentValue?: string;
  private readonly probe: HTMLInputElement;
  private motionObserver?: MutationObserver;
  private pickerEvents?: AbortController;
  private pickerResize?: ResizeObserver;

  protected override styles = `
    :host { width: 280px; }
    .caption { display: block; margin-block-end: 8px; font-size: 13px; font-weight: 700; letter-spacing: .015em; overflow-wrap: anywhere; }
    .field { position: relative; display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: stretch; min-height: var(--_height); overflow: hidden; border: 1.5px solid var(--_line); border-radius: 4px var(--_radius) 4px var(--_radius); background: linear-gradient(110deg, color-mix(in srgb, var(--_accent) 24%, var(--_paper)), var(--_paper) 38%); box-shadow: 3px 3px 0 color-mix(in srgb, var(--_ink) 76%, transparent); transition: border-color 170ms, box-shadow 170ms, background-color 170ms; }
    .field[data-kind="time"] { border-radius: var(--_radius) 4px var(--_radius) 4px; background: var(--_paper); }
    .field[data-kind="time"] .ornament { background: color-mix(in srgb, var(--_ink) 5%, var(--_paper)); }
    .field::after { position: absolute; inset-block: 0; inset-inline-start: 46px; border-inline-start: 1px dashed color-mix(in srgb, var(--_ink) 24%, transparent); content: ''; pointer-events: none; }
    .field:has(input:not(:disabled)):hover { border-color: var(--_ink); box-shadow: 4px 4px 0 var(--_ink); }
    .field:focus-within { border-color: var(--_ink); box-shadow: 4px 4px 0 var(--_ink); }
    .field:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 3px; }
    .field[data-invalid] { border-color: var(--_danger); box-shadow: 3px 3px 0 var(--_danger); }
    .ornament { display: grid; place-items: center; padding: 8px 11px; color: var(--_ink); }
    svg { width: 24px; height: 24px; overflow: visible; }
    .frame, .detail, .commit { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: bevel; }
    .detail { stroke-width: 1; opacity: .55; }
    .commit { stroke: var(--_ink); stroke-width: 2.5; stroke-dasharray: 1; stroke-dashoffset: 1; }
    input { display: block; align-self: center; width: 100%; min-width: 0; min-height: var(--_height); padding: 8px 46px 8px 15px; border: 0; border-radius: 0; outline: none; background: transparent; color: var(--_ink); font: 650 var(--_font)/1.25 var(--koma-font-family, ui-sans-serif, system-ui, sans-serif); }
    input:focus-visible { outline: none; }
    input:disabled { opacity: .58; }
    input:read-only { color: color-mix(in srgb, var(--_ink) 70%, var(--_muted)); cursor: default; }
    input::-webkit-calendar-picker-indicator { display: none; }
    .picker-trigger { position: absolute; inset-inline-end: 6px; top: calc(50% - 17px); display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 1px solid var(--_ink); border-radius: 3px 7px 3px 5px; background: var(--_accent); color: var(--_on-accent); box-shadow: 1px 1px 0 var(--_ink); cursor: pointer; }
    .picker-trigger svg { width: 12px; height: 8px; fill: none; stroke: currentColor; stroke-width: 1.7; }
    .picker-trigger:hover:not(:disabled) { box-shadow: 2px 2px 0 var(--_ink); }
    .picker-trigger:active:not(:disabled) { box-shadow: inset 1px 1px 0 var(--_ink); }
    .picker-trigger:disabled { opacity: .45; box-shadow: none; cursor: not-allowed; }
    .picker-panel { position: fixed; inset: auto; margin: 0; width: 328px; max-width: calc(100vw - 24px); max-height: calc(100dvh - 24px); padding: 14px; border: 1.5px solid var(--_ink); border-radius: 4px 12px 5px 9px; background: var(--_paper); color: var(--_ink); box-shadow: 3px 4px 0 var(--_accent), 0 12px 30px rgb(0 0 0 / .1); overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
    .picker-panel::backdrop { background: transparent; }
    .picker-panel button { font: inherit; color: inherit; cursor: pointer; }
    .picker-panel button:disabled { cursor: not-allowed; }
    .field:has(input:disabled) { box-shadow: 1px 1px 0 var(--_muted); background: color-mix(in srgb, var(--_paper) 90%, var(--_line)); }
    .field:has(input:disabled) .ornament { opacity: .5; }
    p { margin: 7px 0 0; font-size: 12px; overflow-wrap: anywhere; }
    .helper { color: var(--_muted); }
    .error { color: var(--_danger); padding-inline-start: 8px; border-inline-start: 2px solid currentColor; }
  `;

  protected constructor(private readonly nativeType: 'date' | 'time', private readonly fallbackLabel: string) {
    super();
    this.probe = document.createElement('input');
    this.probe.type = nativeType;
  }

  /** The native ISO date or HH:mm[:ss[.sss]] value, never localized display text. */
  get value(): string {
    if (this.mounted) return this.query<HTMLInputElement>('input').value;
    this.probe.value = this.currentValue ?? this.getAttribute('value') ?? '';
    return this.probe.value;
  }

  set value(value: string) {
    this.probe.value = String(value);
    this.currentValue = this.probe.value;
    if (this.mounted) {
      cancelMotion(this.root);
      this.closePicker(false);
      this.query<HTMLInputElement>('input').value = this.currentValue;
      this.sync();
    }
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    if (name === 'value' && oldValue !== newValue) {
      this.value = this.getAttribute('value') ?? '';
      return;
    }
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  protected render(): string {
    const symbol = this.nativeType === 'date'
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="frame" d="M4.5 6.5h15v14h-15zM7.5 3.5v6M16.5 3.5v6M4.5 10.5h15"/><path class="detail" d="M8 14h2m3 0h2m-7 3h2m3 0h2"/><path class="commit" pathLength="1" d="M8 14h2m3 0h2"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="frame" d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5A8.5 8.5 0 0 0 12 3.5zM12 3.5v2M20.5 12h-2"/><path class="detail" d="M12 7v5l3.5 2"/><path class="commit" pathLength="1" d="M12 7v5l3.5 2"/></svg>';
    return `<label class="caption" part="label" for="control"></label><div class="field" part="field" data-kind="${this.nativeType}"><span class="ornament" aria-hidden="true">${symbol}</span><input id="control" type="${this.nativeType}" part="control"><button class="picker-trigger" part="picker-trigger" type="button" aria-controls="picker-panel" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg></button></div><p id="helper" class="helper" part="helper" hidden></p><p id="error" class="error" part="error" role="alert" hidden></p><div id="picker-panel" class="picker-panel" part="picker-panel" popover="auto" role="dialog" tabindex="-1">${this.renderPickerContents()}</div>`;
  }

  protected abstract renderPickerContents(): string;
  protected abstract bindPickerContents(): void;
  protected abstract syncPickerContents(opening: boolean): void;
  protected abstract focusPickerContents(): void;

  protected get pickerPanel(): HTMLElement { return this.query('.picker-panel'); }
  protected get pickerControl(): HTMLInputElement { return this.query<HTMLInputElement>('#control'); }
  protected get pickerOpen(): boolean { return this.mounted && this.pickerPanel.matches(':popover-open'); }

  /** Native range/step rules decide allowed choices; external custom errors never lock editing. */
  protected pickerValueAllowed(value: string): boolean {
    this.probe.value = value;
    const validity = this.probe.validity;
    return Boolean(this.probe.value) && !validity.badInput && !validity.typeMismatch && !validity.rangeUnderflow && !validity.rangeOverflow && !validity.stepMismatch;
  }

  /** One explicit picker choice is one immediate input/change pair. */
  protected commitPickerValue(value: string): boolean {
    if (!this.isConnected || !this.pickerOpen || this.disabled || this.hasAttribute('readonly') || (value !== '' && !this.pickerValueAllowed(value))) return false;
    const previous = this.value;
    const incomplete = this.pickerControl.validity.badInput;
    this.value = value;
    this.closePicker(true);
    if (this.value !== previous || incomplete) {
      this.markCommitted();
      this.emit('input', { value: this.value });
      this.emit('change', { value: this.value });
    }
    return true;
  }

  protected closePicker(restoreFocus = false): void {
    if (!this.mounted) return;
    if (this.pickerOpen) this.pickerPanel.hidePopover();
    this.query('.picker-trigger').setAttribute('aria-expanded', 'false');
    this.stopPickerTracking();
    cancelMotion(this.pickerPanel);
    if (restoreFocus && this.isConnected && !this.disabled && !this.hasAttribute('readonly')) this.query('.picker-trigger').focus();
  }

  private openPicker(): void {
    if (!this.isConnected || this.disabled || this.hasAttribute('readonly') || this.closest('[hidden]') || document.hidden) return;
    if (!this.pickerOpen) {
      this.syncPickerContents(true);
      this.pickerPanel.showPopover();
      this.query('.picker-trigger').setAttribute('aria-expanded', 'true');
      this.trackPicker();
      this.positionPicker();
      animateMotion(this, this.pickerPanel, richMotion(this) ? [
        { transform: 'translateY(4px)', opacity: .82, clipPath: 'inset(0 0 12% 0)' },
        { transform: 'none', opacity: 1, clipPath: 'inset(0)' },
      ] : [{ opacity: .75 }, { opacity: 1 }], { duration: richMotion(this) ? 210 : 110, easing: 'cubic-bezier(.2,.75,.25,1)' });
    }
    this.focusPickerContents();
  }

  private positionPicker(): void {
    if (!this.pickerOpen) return;
    const panel = this.pickerPanel;
    const scrollTop = panel.scrollTop;
    const scrollLeft = panel.scrollLeft;
    const viewport = window.visualViewport;
    const leftEdge = (viewport?.offsetLeft || 0) + 12;
    const topEdge = (viewport?.offsetTop || 0) + 12;
    const rightEdge = leftEdge + (viewport?.width || innerWidth) - 24;
    const bottomEdge = topEdge + (viewport?.height || innerHeight) - 24;
    const anchor = this.query('.field').getBoundingClientRect();
    panel.style.maxWidth = `${Math.max(0, rightEdge - leftEdge)}px`;
    panel.style.maxHeight = `${Math.max(0, bottomEdge - topEdge)}px`;
    const bounds = panel.getBoundingClientRect();
    const below = bottomEdge - anchor.bottom - 8;
    const above = anchor.top - topEdge - 8;
    const flip = bounds.height > below && above > below;
    const available = Math.max(0, flip ? above : below);
    panel.style.maxHeight = `${available}px`;
    panel.style.left = `${Math.max(leftEdge, Math.min(anchor.left, rightEdge - bounds.width))}px`;
    panel.style.top = `${Math.max(topEdge, flip ? anchor.top - Math.min(bounds.height, available) - 8 : anchor.bottom + 8)}px`;
    panel.toggleAttribute('data-above', flip);
    panel.style.transformOrigin = flip ? '50% 100%' : '50% 0';
    if (panel.scrollTop !== scrollTop) panel.scrollTop = scrollTop;
    if (panel.scrollLeft !== scrollLeft) panel.scrollLeft = scrollLeft;
  }

  private trackPicker(): void {
    this.stopPickerTracking();
    this.pickerEvents = new AbortController();
    const options = { signal: this.pickerEvents.signal, passive: true };
    window.addEventListener('resize', () => this.positionPicker(), options);
    window.addEventListener('scroll', () => this.positionPicker(), { ...options, capture: true });
    window.visualViewport?.addEventListener('resize', () => this.positionPicker(), options);
    window.visualViewport?.addEventListener('scroll', () => this.positionPicker(), options);
    this.pickerResize = new ResizeObserver(() => this.positionPicker());
    this.pickerResize.observe(this.pickerPanel);
    this.pickerResize.observe(this.query('.field'));
  }

  private stopPickerTracking(): void {
    this.pickerEvents?.abort();
    this.pickerEvents = undefined;
    this.pickerResize?.disconnect();
    this.pickerResize = undefined;
  }

  protected override bind(): void {
    const control = this.query<HTMLInputElement>('input');
    this.bindPickerContents();
    this.listen(this.query('.picker-trigger'), 'click', () => {
      if (this.pickerOpen) this.closePicker(false);
      else this.openPicker();
    });
    this.listen(this.query('.picker-trigger'), 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      if (!keyboard.defaultPrevented && keyboard.key === 'ArrowDown') { keyboard.preventDefault(); this.openPicker(); }
    });
    this.listen(this.root, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      if (!keyboard.defaultPrevented && keyboard.key === 'Escape' && this.pickerOpen) {
        keyboard.preventDefault();
        keyboard.stopPropagation();
        this.closePicker(true);
      }
    });
    this.listen(this.pickerPanel, 'click', event => {
      const target = event.target instanceof Element ? event.target.closest('[data-picker-close]') : null;
      if (target && !event.defaultPrevented) this.closePicker(true);
    });
    this.listen(this.pickerPanel, 'beforetoggle', event => {
      if ((event as ToggleEvent).newState === 'closed') {
        this.query('.picker-trigger').setAttribute('aria-expanded', 'false');
        this.stopPickerTracking();
        cancelMotion(this.pickerPanel);
      }
    });
    for (const type of ['input', 'change']) this.listen(control, type, event => {
      event.stopPropagation();
      if (this.disabled || control.readOnly) return;
      this.currentValue = control.value;
      this.sync();
      if (type === 'change') this.markCommitted();
      this.emit(type, { value: this.value });
    });
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) { cancelMotion(this.root); this.closePicker(false); }
    });
    this.motionObserver?.disconnect();
    this.motionObserver = new MutationObserver(() => {
      cancelMotion(this.root);
      this.toggleAttribute('data-koma-still', !motionEnabled(this));
      if (this.closest('[hidden]') || this.getClientRects().length === 0) this.closePicker(false);
    });
    for (let ancestor: Element | null = this; ancestor; ancestor = ancestor.parentElement) {
      this.motionObserver.observe(ancestor, { attributes: true, attributeFilter: ['motion', 'data-koma-motion', 'hidden', 'class', 'style', 'open'] });
    }
    this.listen(control, 'focus', () => {
      if (!control.disabled && !control.readOnly && !document.hidden && richMotion(this)) {
        const ornament = this.query('.ornament');
        animateMotion(this, ornament, this.nativeType === 'date'
          ? [{ transform: 'translateY(2px)' }, { transform: 'translateY(0)' }]
          : [{ opacity: .5 }, { opacity: 1 }], { duration: 190, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    });
    this.listen(control, 'blur', () => cancelMotion(this.root));
    this.listen(control, 'keydown', event => {
      const key = event as KeyboardEvent;
      if (!key.defaultPrevented && (key.key === 'F4' || (key.altKey && key.key === 'ArrowDown'))) {
        key.preventDefault();
        this.openPicker();
        return;
      }
      if (key.key !== 'Enter' || key.isComposing || this.disabled) return;
      // The shadow input has no outer form owner. Consumers can still cancel Enter.
      setTimeout(() => {
        const form = this.form;
        if (!key.defaultPrevented && this.isConnected && !this.disabled && form) HTMLFormElement.prototype.requestSubmit.call(form);
      }, 0);
    });
  }

  protected sync(): void {
    cancelMotion(this.root);
    const control = this.query<HTMLInputElement>('input');
    for (const name of ['min', 'max', 'step', 'value', 'autocomplete']) {
      const value = this.getAttribute(name);
      if (value === null) {
        if (control.hasAttribute(name)) control.removeAttribute(name);
      } else if (control.getAttribute(name) !== value) control.setAttribute(name, value);
      if (name !== 'autocomplete') {
        if (value === null) this.probe.removeAttribute(name);
        else if (this.probe.getAttribute(name) !== value) this.probe.setAttribute(name, value);
      }
    }
    control.disabled = this.disabled;
    control.required = this.required;
    control.readOnly = this.hasAttribute('readonly');
    control.name = this.name;
    const value = this.currentValue ?? this.getAttribute('value') ?? '';
    // An empty value can be an unfinished native segment. Do not erase badInput.
    if (control.value !== value) control.value = value;
    this.currentValue = control.value;
    this.applyAriaLabel(control, this.fallbackLabel);
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || this.fallbackLabel;
    const helper = this.getAttribute('helper') || '';
    const error = this.hasAttribute('error') ? this.getAttribute('error') || '请检查此字段。' : '';
    this.query('#helper').textContent = helper;
    this.query('#helper').hidden = !helper;
    this.query('#error').textContent = error;
    this.query('#error').hidden = !error;
    const descriptions = [helper ? 'helper' : '', error ? 'error' : ''].filter(Boolean).join(' ');
    if (descriptions) control.setAttribute('aria-describedby', descriptions);
    else control.removeAttribute('aria-describedby');
    control.setCustomValidity(error);
    const invalid = control.willValidate && !control.validity.valid;
    control.setAttribute('aria-invalid', String(invalid));
    this.query('.field').toggleAttribute('data-invalid', invalid);
    this.formValue(control.value, control.value);
    this.validate(control.willValidate ? control.validity : {}, control.willValidate ? control.validationMessage : '', control);
    const trigger = this.query<HTMLButtonElement>('.picker-trigger');
    trigger.disabled = this.disabled || control.readOnly;
    trigger.setAttribute('aria-label', `打开${control.getAttribute('aria-label') || this.fallbackLabel}选择面板`);
    this.pickerPanel.setAttribute('aria-label', `选择${control.getAttribute('aria-label') || this.fallbackLabel}`);
    if (trigger.disabled) this.closePicker(false);
    this.syncPickerContents(false);
  }

  formResetCallback(): void { cancelMotion(this.root); this.value = this.getAttribute('value') ?? ''; }
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }
  private markCommitted(): void {
    const control = this.query<HTMLInputElement>('input');
    if (this.disabled || control.readOnly || !control.value || !control.validity.valid || document.hidden || !motionEnabled(this)) return;
    const mark = this.root.querySelector<SVGPathElement>('.commit')!;
    animateMotion(this, mark, [
      { strokeDashoffset: '1', opacity: 1 },
      { strokeDashoffset: '0', opacity: 1, offset: .65 },
      { strokeDashoffset: '0', opacity: 0 },
    ], { duration: richMotion(this) ? 420 : 200, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }

  override disconnectedCallback(): void {
    this.motionObserver?.disconnect();
    this.closePicker(false);
    cancelMotion(this.root);
    super.disconnectedCallback();
  }

}
