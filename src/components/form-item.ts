import { define, KomaElement, KomaFormElement } from '../core/element.js';
import { activateField, FieldAttributes, fieldHasLabel, fieldTarget, fieldToken, watchField } from './label.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

let itemSequence = 0;

/** Layout and explicit metadata for one field in the same DOM root. */
export class KomaFormItem extends KomaElement {
  static observedAttributes = ['for', 'label', 'helper', 'error', 'required', 'size', 'motion'];
  private targetField: HTMLElement | null = null;
  private fieldAttributes?: FieldAttributes;
  private associationObserver?: MutationObserver;
  private readonly descriptionId = `koma-form-item-${++itemSequence}`;
  private caption?: HTMLSpanElement;
  private captionText?: HTMLSpanElement;
  private requiredCue?: HTMLSpanElement;
  private description?: HTMLSpanElement;
  private policyObserver?: MutationObserver;
  protected override styles = `
    :host { display: block; }
    .item { display: grid; gap: 7px; }
    ::slotted([slot="koma-item-label"]) { width: fit-content; max-width: 100%; font-size: .91em; line-height: 1.5; font-weight: 650; letter-spacing: .01em; cursor: pointer; overflow-wrap: anywhere; }
    ::slotted([slot="koma-item-description"]) { padding-inline-start: 9px; border-inline-start: 1px solid var(--_line); color: var(--_muted); font-size: .84em; line-height: 1.65; overflow-wrap: anywhere; }
    :host([error]) ::slotted([slot="koma-item-description"]) { color: var(--_danger); border-inline-start: 2px solid currentColor; }
    ::slotted([hidden]) { display: none !important; }
    .control { position: relative; min-width: 0; }
    ::slotted([data-koma-item-control]) { display: block; box-sizing: border-box; width: 100%; max-width: 100%; min-width: 0; min-height: var(--_height); padding: 10px 13px; border: 1px solid var(--_line); border-radius: 4px 11px 4px 8px; background: var(--_paper); color: var(--_ink); font: inherit; line-height: 1.5; accent-color: var(--_accent); box-shadow: 0 1px 0 var(--_line); }
    ::slotted([data-koma-item-control]:hover:not(:disabled)) { border-color: var(--_muted); }
    ::slotted([data-koma-item-control]:focus) { border-color: var(--_ink); box-shadow: 2px 2px 0 var(--_line); }
    ::slotted([data-koma-item-control]:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 3px; }
    ::slotted(textarea[data-koma-item-control]) { min-height: calc(var(--_height) + 64px); resize: vertical; }
    ::slotted(select[data-koma-item-control]) { appearance: none; padding-inline-end: 36px; cursor: pointer; }
    ::slotted([data-koma-item-control][readonly]) { background: color-mix(in srgb, var(--_line) 24%, var(--_paper)); color: var(--_muted); box-shadow: none; }
    ::slotted([data-koma-item-control]:disabled) { border-style: dashed; background: color-mix(in srgb, var(--_line) 28%, var(--_paper)); color: var(--_muted); opacity: .6; box-shadow: none; cursor: not-allowed; }
    ::slotted([data-koma-item-control][aria-invalid="true"]), ::slotted([data-koma-item-control]:user-invalid) { border-color: var(--_danger); background: color-mix(in srgb, var(--_danger) 3%, var(--_paper)); }
    ::slotted([data-koma-item-control][aria-invalid="true"]:focus-visible), ::slotted([data-koma-item-control]:user-invalid:focus-visible) { outline-color: var(--_danger); }
    .binding { position: absolute; inset-inline: 11px; bottom: -1px; width: calc(100% - 22px); height: 5px; color: var(--_ink); pointer-events: none; opacity: 0; overflow: visible; }
    .binding path { fill: none; stroke: currentColor; stroke-width: 1.5; }
    .control[data-native]:focus-within .binding { opacity: 1; }
    .select-mark { display: none; position: absolute; inset-inline-end: 13px; top: calc(var(--_height) / 2 - 3px); width: 11px; height: 7px; fill: none; stroke: var(--_ink); stroke-width: 1.5; pointer-events: none; }
    .control[data-select] .select-mark { display: block; }
  `;

  protected render(): string {
    return '<div class="item" part="item"><slot name="koma-item-label"></slot><div class="control" part="control"><slot></slot><svg class="select-mark" viewBox="0 0 11 7" aria-hidden="true"><path d="m1 1 4.5 4.5L10 1"/></svg><svg class="binding" viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 3 70 3 73 1 100 2"/></svg></div><slot name="koma-item-description"></slot></div>';
  }

  protected override bind(): void {
    this.ensureDescriptions();
    this.associationObserver?.disconnect();
    this.associationObserver = watchField(this, () => this.sync());
    this.listen(this.query('slot:not([name])'), 'slotchange', () => this.sync());
    this.listen(this, 'focusin', event => {
      if (event.target !== this.targetField || !this.query('.control').hasAttribute('data-native') || !motionEnabled(this) || document.hidden) return;
      const rule = this.root.querySelector('.binding path')!;
      animateMotion(this, rule, richMotion(this) ? [{ strokeDasharray: '1', strokeDashoffset: 1 }, { strokeDasharray: '1', strokeDashoffset: 0 }] : [{ opacity: .35 }, { opacity: 1 }], { duration: 190, easing: 'ease-out' });
    });
    this.listen(this, 'focusout', () => cancelMotion(this.root));
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => cancelMotion(this.root));
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden'] });
    }
    this.listen(this, 'click', event => {
      if (!event.defaultPrevented && this.caption?.contains(event.target as Node) && this.targetField) activateField(this.targetField);
    });
  }

  private ensureDescriptions(): void {
    if (!this.caption) {
      this.caption = this.ownerDocument.createElement('span');
      this.caption.slot = 'koma-item-label';
      this.caption.id = `${this.descriptionId}-label`;
      this.captionText = this.ownerDocument.createElement('span');
      this.requiredCue = this.ownerDocument.createElement('span');
      this.requiredCue.textContent = '*';
      this.requiredCue.setAttribute('aria-hidden', 'true');
      this.requiredCue.style.cssText = 'color:var(--_danger);font:700 .85em/1 ui-monospace,monospace;vertical-align:super;margin-inline-start:4px';
      this.caption.append(this.captionText, this.requiredCue);
      this.description = this.ownerDocument.createElement('span');
      this.description.slot = 'koma-item-description';
      this.description.id = `${this.descriptionId}-description`;
    }
    if (this.caption.parentElement !== this) this.append(this.caption);
    if (this.description!.parentElement !== this) this.append(this.description!);
  }

  protected sync(): void {
    cancelMotion(this.root);
    this.ensureDescriptions();
    const target = fieldTarget(this);
    if (target !== this.targetField) {
      this.releaseField();
      this.targetField = target;
      if (target) this.fieldAttributes = new FieldAttributes(target);
    }
    const custom = target instanceof KomaFormElement;
    const label = this.getAttribute('label') ?? '';
    const message = this.getAttribute('error') ?? this.getAttribute('helper') ?? '';
    if (this.captionText!.textContent !== label) this.captionText!.textContent = label;
    this.requiredCue!.hidden = !this.hasAttribute('required');
    if (this.description!.textContent !== message) this.description!.textContent = message;
    this.caption!.hidden = custom || !label || !!target && fieldHasLabel(target, this.caption!.id);
    this.description!.hidden = custom || !message;
    const native = !!target && target.parentElement === this && !target.getAttribute('slot') && target.matches('textarea, select, input:not([type]), input:is([type="text"], [type="email"], [type="password"], [type="search"], [type="url"], [type="tel"], [type="number"])');
    this.query('.control').toggleAttribute('data-native', native);
    this.query('.control').toggleAttribute('data-select', native && target instanceof HTMLSelectElement);
    if (native) this.fieldAttributes?.set('data-koma-item-control', this.descriptionId);
    else this.fieldAttributes?.restore('data-koma-item-control');
    if (!target) return;
    if (custom) {
      for (const name of ['label', 'helper', 'error', 'required']) {
        if (this.hasAttribute(name)) this.fieldAttributes?.set(name, this.getAttribute(name));
        else this.fieldAttributes?.restore(name);
      }
    } else {
      fieldToken(target, 'aria-labelledby', this.caption!.id, !!label && !fieldHasLabel(target, this.caption!.id));
      fieldToken(target, 'aria-describedby', this.description!.id, !!message);
      if (this.hasAttribute('required')) this.fieldAttributes?.set('required', '');
      else this.fieldAttributes?.restore('required');
      if (this.hasAttribute('error')) this.fieldAttributes?.set('aria-invalid', 'true');
      else this.fieldAttributes?.restore('aria-invalid');
    }
  }

  private releaseField(): void {
    cancelMotion(this.root);
    if (this.targetField && !(this.targetField instanceof KomaFormElement)) {
      if (this.caption) fieldToken(this.targetField, 'aria-labelledby', this.caption.id, false);
      if (this.description) fieldToken(this.targetField, 'aria-describedby', this.description.id, false);
    }
    this.fieldAttributes?.restore();
    this.fieldAttributes = undefined;
    this.targetField = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.associationObserver?.disconnect();
    this.policyObserver?.disconnect();
    this.releaseField();
  }
}

define('koma-form-item', KomaFormItem);
