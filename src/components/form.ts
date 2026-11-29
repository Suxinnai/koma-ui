import { define, KomaElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

type ValidatedField = HTMLElement & {
  readonly validity?: ValidityState;
  readonly willValidate?: boolean;
  readonly validationMessage?: string;
  readonly labels?: NodeListOf<HTMLLabelElement>;
};

/** Enhances a real direct light-DOM form without owning its submission lifecycle. */
export class KomaForm extends KomaElement {
  static observedAttributes = ['error-summary', 'summary-label', 'size', 'motion'];
  private attachedForm: HTMLFormElement | null = null;
  private formListeners?: AbortController;
  private childObserver?: MutationObserver;
  private fieldObserver?: MutationObserver;
  private summaryVisible = false;
  private refreshQueued = false;
  private refreshReveal = false;
  private readonly summaryEntries = new Map<HTMLElement, HTMLLIElement>();
  private policyObserver?: MutationObserver;
  protected override styles = `
    :host { display: block; }
    .summary { position: relative; margin-block-end: var(--koma-space-5, 20px); padding: 17px 18px 16px 48px; border: 1px solid var(--_ink); border-radius: 3px 14px 4px 10px; background: var(--_paper); box-shadow: 3px 3px 0 var(--_line); overflow-wrap: anywhere; }
    .summary::before { content: ''; position: absolute; inset-block: 12px; inset-inline-start: 36px; border-inline-start: 1px dashed var(--_line); pointer-events: none; }
    .error-mark { position: absolute; inset-inline-start: 10px; top: 17px; width: 19px; height: 23px; color: var(--_danger); fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: square; stroke-linejoin: bevel; }
    .heading { position: relative; padding-block-end: 10px; margin-block-end: 10px; }
    h2 { margin: 0; font-size: .94em; font-weight: 700; letter-spacing: .015em; }
    .rule { position: absolute; inset-inline: 0; bottom: 0; width: 100%; height: 4px; color: var(--_danger); overflow: visible; }
    .rule path { fill: none; stroke: currentColor; stroke-width: 1.2; }
    ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; counter-reset: field; }
    li { display: flex; align-items: baseline; gap: 8px; counter-increment: field; }
    li::before { content: counter(field, decimal-leading-zero); color: var(--_muted); font: 500 .72em/1.5 ui-monospace, monospace; }
    button { min-width: 0; border: 0; border-radius: 2px; padding: 2px 0; text-align: start; background: transparent; color: var(--_ink); font: inherit; font-size: .88em; line-height: 1.6; text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--_danger) 45%, transparent); text-underline-offset: 4px; cursor: pointer; overflow-wrap: anywhere; }
    button:hover { text-decoration-color: var(--_danger); color: var(--_danger); }
    button:active { background: color-mix(in srgb, var(--_danger) 8%, var(--_paper)); }
    button:focus-visible { outline: 2px solid var(--_ink); outline-offset: 3px; }
    @media (max-width: 380px) { .summary { padding-inline-end: 12px; } }
  `;

  get nativeForm(): HTMLFormElement | null {
    for (const child of this.children) if (child instanceof HTMLFormElement) return child;
    return null;
  }

  checkValidity(): boolean {
    const valid = HTMLFormElement.prototype.checkValidity.call(this.requireForm());
    if (this.mounted && this.isConnected) this.renderSummary(true);
    return valid;
  }
  reportValidity(): boolean {
    const valid = HTMLFormElement.prototype.reportValidity.call(this.requireForm());
    if (this.mounted && this.isConnected) this.renderSummary(true);
    return valid;
  }
  requestSubmit(submitter?: HTMLElement): void {
    HTMLFormElement.prototype.requestSubmit.call(this.requireForm(), submitter);
  }
  reset(): void { HTMLFormElement.prototype.reset.call(this.requireForm()); }

  private requireForm(): HTMLFormElement {
    const form = this.nativeForm;
    if (!form) throw new DOMException('koma-form requires a direct light-DOM <form> child.', 'InvalidStateError');
    if (this.mounted && this.isConnected && form !== this.attachedForm) this.sync();
    return form;
  }

  protected render(): string {
    return '<section class="summary" part="summary" role="region" aria-labelledby="summary-heading" aria-live="polite" hidden><svg class="error-mark" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 3 18 20 2 20Z M10 9 10 14 M10 17 10 18"/></svg><div class="heading"><h2 id="summary-heading"></h2><svg class="rule" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 2 67 2 70 1 100 2"/></svg></div><ul></ul></section><slot></slot>';
  }

  protected override bind(): void {
    this.childObserver?.disconnect();
    this.childObserver = new MutationObserver(() => this.sync());
    this.childObserver.observe(this, { childList: true });
    this.listen(this.query('slot'), 'slotchange', () => this.sync());
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => cancelMotion(this.root));
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden'] });
    }
  }

  protected sync(): void {
    cancelMotion(this.root);
    const form = this.nativeForm;
    if (form !== this.attachedForm) {
      this.detachForm();
      this.attachedForm = form;
      this.summaryVisible = false;
      if (form) this.attachForm(form);
    }
    this.renderSummary();
  }

  private attachForm(form: HTMLFormElement): void {
    this.formListeners = new AbortController();
    const signal = this.formListeners.signal;
    form.addEventListener('invalid', () => {
      this.summaryVisible = true;
      this.queueRefresh(true);
    }, { capture: true, signal });
    for (const event of ['input', 'change']) form.addEventListener(event, () => this.queueRefresh(), { signal });
    form.addEventListener('reset', event => {
      queueMicrotask(() => {
        if (event.defaultPrevented || this.attachedForm !== form || !this.isConnected) return;
        this.summaryVisible = false;
        this.renderSummary();
      });
    }, { signal });
    form.addEventListener('submit', () => {
      queueMicrotask(() => {
        if (this.attachedForm === form && this.isConnected) this.renderSummary();
      });
      // Submission, submitter, cancellation and navigation remain wholly native.
    }, { signal });
    this.fieldObserver = new MutationObserver(() => this.queueRefresh());
    this.fieldObserver.observe(form, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['required', 'disabled', 'readonly', 'value', 'checked', 'min', 'max', 'minlength', 'maxlength', 'pattern', 'type', 'error', 'label', 'aria-label'],
    });
  }

  private queueRefresh(reveal = false): void {
    this.refreshReveal ||= reveal;
    if (this.refreshQueued) return;
    this.refreshQueued = true;
    queueMicrotask(() => {
      this.refreshQueued = false;
      const reveal = this.refreshReveal;
      this.refreshReveal = false;
      if (this.isConnected) this.renderSummary(reveal);
    });
  }

  private renderSummary(reveal = false): void {
    const summary = this.query('.summary');
    const wasHidden = summary.hidden;
    const heading = this.query('h2');
    const title = this.getAttribute('summary-label') || '请检查以下字段';
    if (heading.textContent !== title) heading.textContent = title;
    const list = this.query('ul');
    const form = this.attachedForm;
    const invalid = new Set<HTMLElement>();
    if (this.hasAttribute('error-summary') && this.summaryVisible && form) {
      // Reading validity never dispatches invalid or performs a second validation pass.
      const elements = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, 'elements')!.get!.call(form) as HTMLFormControlsCollection;
      let previous: HTMLLIElement | null = null;
      for (const element of Array.from(elements)) {
        const field = element as ValidatedField;
        if (!field.willValidate || !field.validity || field.validity.valid) continue;
        invalid.add(field);
        let item = this.summaryEntries.get(field);
        if (!item) {
          item = this.ownerDocument.createElement('li');
          const button = this.ownerDocument.createElement('button');
          button.type = 'button';
          button.addEventListener('click', () => {
            field.focus();
            if (!motionEnabled(this) || document.hidden) return;
            animateMotion(this, this.query('.error-mark'), [{ opacity: .4 }, { opacity: 1 }], { duration: 150 });
          });
          item.append(button);
          this.summaryEntries.set(field, item);
        }
        const label = field.getAttribute('aria-label') || field.getAttribute('label') || Array.from(field.labels ?? []).map(label => label.textContent?.trim()).join(' ') || field.getAttribute('name') || field.id;
        const message = `${label ? `${label}: ` : ''}${field.validationMessage || '请检查此字段。'}`;
        if (item.firstElementChild!.textContent !== message) item.firstElementChild!.textContent = message;
        const next: Element | null = previous ? previous.nextElementSibling : list.firstElementChild;
        if (next !== item) list.insertBefore(item, next);
        previous = item;
      }
    }
    for (const [field, item] of this.summaryEntries) {
      if (invalid.has(field)) continue;
      item.remove();
      this.summaryEntries.delete(field);
    }
    summary.hidden = invalid.size === 0;
    if (summary.hidden) {
      this.summaryVisible = false;
      cancelMotion(this.root);
    } else if (wasHidden && reveal && motionEnabled(this) && !document.hidden) {
      animateMotion(this, summary, richMotion(this) ? [{ opacity: .45, transform: 'translateY(-5px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: .5 }, { opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.7,.3,1)' });
      if (richMotion(this)) animateMotion(this, this.root.querySelector('.rule path')!, [{ strokeDasharray: '1', strokeDashoffset: 1 }, { strokeDasharray: '1', strokeDashoffset: 0 }], { duration: 260, easing: 'ease-out' });
    }
  }

  private detachForm(): void {
    cancelMotion(this.root);
    this.summaryEntries.clear();
    if (this.mounted) this.query('ul').replaceChildren();
    this.formListeners?.abort();
    this.fieldObserver?.disconnect();
    this.attachedForm = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.childObserver?.disconnect();
    this.policyObserver?.disconnect();
    this.detachForm();
  }
}

define('koma-form', KomaForm);
