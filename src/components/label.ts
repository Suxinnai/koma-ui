import { define, KomaElement, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

/** Association helpers shared by the two presentation-only field components. */
export function fieldTarget(host: HTMLElement): HTMLElement | null {
  const id = host.getAttribute('for');
  const root = host.getRootNode();
  const target = id && (root instanceof Document || root instanceof ShadowRoot) ? root.getElementById(id) : null;
  return target instanceof HTMLElement && target !== host ? target : null;
}

export function watchField(host: HTMLElement, refresh: () => void): MutationObserver {
  const observer = new MutationObserver(refresh);
  const parent = host.parentElement;
  const scope = parent && parent !== host.ownerDocument.body && parent !== host.ownerDocument.documentElement ? parent : host;
  observer.observe(scope, {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['id', 'for', 'required', 'disabled', 'readonly', 'type', 'aria-label', 'aria-labelledby'],
  });
  return observer;
}

export class FieldAttributes {
  private readonly entries = new Map<string, { original: string | null; applied: string | null }>();
  constructor(private readonly target: HTMLElement) {}

  set(name: string, value: string | null): void {
    const current = this.target.getAttribute(name);
    let entry = this.entries.get(name);
    if (!entry) {
      entry = { original: current, applied: current };
      this.entries.set(name, entry);
    } else if (current !== entry.applied) entry.original = current;
    if (current !== value) {
      if (value === null) this.target.removeAttribute(name);
      else this.target.setAttribute(name, value);
    }
    entry.applied = value;
  }

  restore(name?: string): void {
    for (const [key, entry] of this.entries) {
      if (name !== undefined && name !== key) continue;
      if (this.target.getAttribute(key) === entry.applied) {
        if (entry.original === null) this.target.removeAttribute(key);
        else this.target.setAttribute(key, entry.original);
      }
      this.entries.delete(key);
    }
  }
}

export function fieldHasLabel(target: HTMLElement, ownedId: string): boolean {
  return !!target.getAttribute('aria-label') || !!target.getAttribute('aria-labelledby')?.split(/\s+/).some(id => id !== ownedId)
    || !!(target as HTMLInputElement).labels?.length;
}

export function fieldToken(target: HTMLElement, attribute: string, id: string, enabled: boolean): void {
  const tokens = (target.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean).filter(token => token !== id);
  if (enabled) tokens.push(id);
  const value = tokens.join(' ');
  if (value === target.getAttribute(attribute)) return;
  if (value) target.setAttribute(attribute, value);
  else target.removeAttribute(attribute);
}

export function activateField(target: HTMLElement): void {
  if (target.hasAttribute('disabled') || (target as HTMLInputElement).disabled || target.matches(':disabled')) return;
  const control = target instanceof KomaFormElement
    ? target.shadowRoot?.querySelector<HTMLElement>('input, select, textarea, button, [tabindex="0"]') ?? target
    : target;
  control.focus();
  control.click();
}

let labelSequence = 0;

/** An explicit, non-wrapping field caption; consumer-provided accessible names win. */
export class KomaLabel extends KomaElement {
  static observedAttributes = ['for', 'required', 'size', 'motion'];
  private targetField: HTMLElement | null = null;
  private fieldAttributes?: FieldAttributes;
  private associationObserver?: MutationObserver;
  private readonly associationId = `koma-label-${++labelSequence}`;
  private assignedId = false;
  private targetListeners?: AbortController;
  private policyObserver?: MutationObserver;
  protected override styles = `
    :host { display: inline-block; max-width: 100%; vertical-align: baseline; }
    .caption { position: relative; display: inline; padding-block: 2px 3px; font-size: .93em; font-weight: 650; line-height: 1.65; letter-spacing: .012em; overflow-wrap: anywhere; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
    .caption[data-bound] { cursor: pointer; }
    .required { display: inline-block; color: var(--_danger); margin-inline-start: 5px; font: 700 .8em/1 ui-monospace, monospace; vertical-align: super; }
    .underline { position: absolute; inset-inline: 0; bottom: -3px; width: 100%; height: 5px; fill: none; stroke: var(--_ink); stroke-width: 1.4; pointer-events: none; opacity: 0; overflow: visible; }
    .caption[data-bound]:hover .underline { opacity: .3; }
    .caption[data-focused] .underline { opacity: 1; }
    .caption[data-pressed] { background: var(--_accent); color: var(--_on-accent); }
    .caption[data-pressed] .underline { stroke-width: 2; opacity: 1; }
    .caption[data-disabled] { color: var(--_muted); cursor: not-allowed; opacity: .6; }
    .caption[data-disabled] .underline { opacity: 0; }
  `;
  private labelledId = '';

  protected render(): string { return '<span class="caption" part="label"><slot></slot><span class="required" aria-hidden="true" hidden>*</span><svg class="underline" viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 3 66 3 70 1 100 2"/></svg></span>'; }

  protected override bind(): void {
    this.associationObserver?.disconnect();
    this.associationObserver = watchField(this, () => this.sync());
    this.listen(this, 'click', event => {
      if (event.defaultPrevented || (event.target as Element).closest('a, button, input, select, textarea')) return;
      const selection = this.ownerDocument.getSelection();
      if (selection && !selection.isCollapsed) return;
      if (this.targetField) activateField(this.targetField);
    });
    this.listen(this.query('slot'), 'slotchange', () => this.sync());
    this.listen(this, 'pointerdown', () => {
      if (this.targetField && !this.targetDisabled(this.targetField)) this.query('.caption').setAttribute('data-pressed', '');
    });
    this.listen(this, 'pointerup', () => this.query('.caption').removeAttribute('data-pressed'));
    this.listen(this, 'pointercancel', () => this.query('.caption').removeAttribute('data-pressed'));
    this.listen(document, 'pointerup', () => this.query('.caption').removeAttribute('data-pressed'));
    this.listen(document, 'pointercancel', () => this.query('.caption').removeAttribute('data-pressed'));
    this.listen(document, 'koma:motionchange', () => this.stopFeedback());
    this.listen(document, 'visibilitychange', () => { if (document.hidden) this.stopFeedback(); });
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => this.stopFeedback());
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden'] });
    }
  }

  private labelReferenceAdded = false;

  protected sync(): void {
    this.stopFeedback();
    const target = fieldTarget(this);
    if (target !== this.targetField) {
      this.releaseField();
      this.targetField = target;
      if (target) this.fieldAttributes = new FieldAttributes(target);
      if (target) this.bindTarget(target);
    }
    const caption = this.query('.caption');
    caption.toggleAttribute('data-bound', !!target);
    caption.toggleAttribute('data-disabled', !!target && this.targetDisabled(target));
    caption.toggleAttribute('data-focused', !!target?.matches(':focus-within'));
    this.query('.required').hidden = !this.hasAttribute('required') && !target?.hasAttribute('required');
    if (!target) return;
    if (target instanceof KomaFormElement) {
      // Existing controls own their internal accessible label; never point into another shadow root.
      if (!target.hasAttribute('aria-label')) this.fieldAttributes?.set('label', this.textContent?.trim() ?? '');
      else this.fieldAttributes?.restore('label');
    } else {
      if (!this.id) { this.id = this.associationId; this.assignedId = true; }
      if (this.labelledId !== this.id) {
        if (this.labelReferenceAdded) fieldToken(target, 'aria-labelledby', this.labelledId, false);
        this.labelReferenceAdded = false;
        this.labelledId = this.id;
      }
      if (fieldHasLabel(target, this.labelledId)) {
        if (this.labelReferenceAdded) fieldToken(target, 'aria-labelledby', this.labelledId, false);
        this.labelReferenceAdded = false;
      } else if (!(target.getAttribute('aria-labelledby') ?? '').split(/\s+/).includes(this.labelledId)) {
        fieldToken(target, 'aria-labelledby', this.labelledId, true);
        this.labelReferenceAdded = true;
      }
    }
  }

  private targetDisabled(target: HTMLElement): boolean {
    return target.hasAttribute('disabled') || target.matches(':disabled');
  }

  private bindTarget(target: HTMLElement): void {
    this.targetListeners = new AbortController();
    const signal = this.targetListeners.signal;
    const caption = this.query('.caption');
    target.addEventListener('focusin', () => {
      if (this.targetDisabled(target)) return;
      caption.setAttribute('data-focused', '');
      if (!motionEnabled(this) || document.hidden) return;
      animateMotion(this, this.root.querySelector('.underline path')!, richMotion(this) ? [{ strokeDasharray: '1', strokeDashoffset: 1 }, { strokeDasharray: '1', strokeDashoffset: 0 }] : [{ opacity: .3 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
    }, { signal });
    target.addEventListener('focusout', event => {
      if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
      caption.removeAttribute('data-focused');
      this.stopFeedback();
    }, { signal });
    target.addEventListener('pointerdown', () => {
      if (!this.targetDisabled(target)) caption.setAttribute('data-pressed', '');
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(type, () => caption.removeAttribute('data-pressed'), { signal });
    // Release outside the field must never leave a held ink highlight behind.
    this.ownerDocument.addEventListener('pointerup', () => caption.removeAttribute('data-pressed'), { signal });
    const form = (target as HTMLInputElement).form ?? target.closest('form');
    form?.addEventListener('reset', () => this.stopFeedback(), { signal });
    this.ownerDocument.addEventListener('pointercancel', () => caption.removeAttribute('data-pressed'), { signal });
  }

  private stopFeedback(): void {
    cancelMotion(this.root);
    this.root.querySelector('.caption')?.removeAttribute('data-pressed');
  }

  private releaseField(): void {
    this.stopFeedback();
    this.targetListeners?.abort();
    this.targetListeners = undefined;
    if (this.targetField && !(this.targetField instanceof KomaFormElement) && this.labelReferenceAdded) fieldToken(this.targetField, 'aria-labelledby', this.labelledId, false);
    this.labelledId = '';
    this.labelReferenceAdded = false;
    this.fieldAttributes?.restore();
    this.fieldAttributes = undefined;
    this.targetField = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.associationObserver?.disconnect();
    this.policyObserver?.disconnect();
    this.releaseField();
    if (this.assignedId && this.id === this.associationId) this.removeAttribute('id');
    this.assignedId = false;
  }
}

define('koma-label', KomaLabel);
