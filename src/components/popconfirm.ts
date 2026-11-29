import { define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';
import { KomaPopover } from './popover.js';

let confirmationSequence = 0;

/** Requests a decision. The caller, never this component, performs the operation. */
export class KomaPopconfirm extends KomaPopover {
  static override observedAttributes = [...KomaPopover.observedAttributes, 'heading', 'description', 'confirm-label', 'cancel-label', 'danger', 'loading'];
  private readonly confirmationHeadingId = `koma-confirm-heading-${++confirmationSequence}`;
  private readonly confirmationDescriptionId = `koma-confirm-description-${confirmationSequence}`;

  constructor() {
    super();
    this.styles += `
      .trigger, ::slotted(button[slot="trigger"]) { min-block-size: var(--_height); max-inline-size: 100%; padding: 9px 14px; border: 1px solid var(--_ink); border-radius: 4px 8px 4px 7px; background: var(--_paper); color: var(--_ink); box-shadow: 2px 2px 0 var(--_ink); font: inherit; font-weight: 650; line-height: 1.5; text-align: start; cursor: pointer; }
      .trigger:hover:not(:disabled), ::slotted(button[slot="trigger"]:hover:not(:disabled)) { background: color-mix(in srgb, var(--_accent) 25%, var(--_paper)); }
      .trigger:active:not(:disabled), ::slotted(button[slot="trigger"]:active:not(:disabled)) { box-shadow: inset 1px 1px 0 var(--_ink); }
      .trigger:focus-visible, ::slotted(button[slot="trigger"]:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 3px; }
      :host([disabled]) .trigger, :host([disabled]) ::slotted(button[slot="trigger"]) { box-shadow: none; cursor: not-allowed; }
      .surface { inline-size: min(360px, calc(100vw - 24px)); padding: 18px 18px 16px; border-radius: 3px 12px 12px 12px; }
      .surface[data-above] { border-radius: 12px 12px 3px 12px; }
      .surface::before { inset-inline-start: 14px; inset-inline-end: 14px; block-size: 2px; background: linear-gradient(90deg, var(--_accent) 0 32px, var(--_line) 32px 100%); }
      h2 { display: flex; align-items: center; gap: 11px; min-inline-size: 0; margin: 0; font-size: calc(var(--_font) + 2px); line-height: 1.35; letter-spacing: -.025em; overflow-wrap: anywhere; }
      h2 span { min-inline-size: 0; }
      .decision-mark { display: block; flex: none; inline-size: 30px; block-size: 30px; color: var(--_ink); }
      .decision-mark .paper { fill: var(--_accent); stroke: var(--_ink); stroke-width: 1.3; stroke-linejoin: bevel; }
      .decision-mark .stroke { fill: none; stroke: var(--_on-accent); stroke-width: 1.7; stroke-linecap: square; stroke-linejoin: miter; }
      .decision-mark .warning { display: none; }
      :host([danger]) .decision-mark .paper { fill: var(--_paper); stroke: var(--_danger); }
      :host([danger]) .decision-mark .stroke { stroke: var(--_danger); }
      :host([danger]) .decision-mark .decision { display: none; }
      :host([danger]) .decision-mark .warning { display: block; }
      .description { margin: 9px 0 0; margin-inline-start: 41px; color: var(--_muted); line-height: 1.6; overflow-wrap: anywhere; }
      .content { margin-block-start: 12px; padding-block-start: 11px; border-block-start: 1px dashed var(--_line); overflow-wrap: anywhere; }
      .actions { display: flex; flex-wrap: wrap; gap: 9px; justify-content: flex-end; margin-block-start: 16px; padding-block-start: 12px; border-block-start: 1px solid var(--_line); }
      .actions button { position: relative; min-block-size: var(--_height); min-inline-size: 82px; max-inline-size: 100%; padding: 8px 14px; border: 1px solid var(--_ink); border-radius: 3px 8px 3px 8px; background: var(--_paper); color: var(--_ink); box-shadow: 2px 2px 0 var(--_line); cursor: pointer; font-weight: 600; overflow-wrap: anywhere; }
      .actions .cancel:hover:not(:disabled) { background: color-mix(in srgb, var(--_accent) 22%, var(--_paper)); box-shadow: 3px 3px 0 var(--_ink); }
      .actions .confirm { background: var(--_accent); color: var(--_on-accent); font-weight: 700; box-shadow: 3px 3px 0 var(--_ink); }
      .actions .confirm:hover:not(:disabled) { box-shadow: 4px 4px 0 var(--_ink); }
      :host([danger]) .actions .confirm { background: var(--_danger); border-color: var(--_danger); color: var(--koma-danger-ink, #fff); box-shadow: 3px 3px 0 color-mix(in srgb, var(--_danger) 55%, var(--_ink)); }
      :host([danger]) .actions .confirm:hover:not(:disabled) { box-shadow: 4px 4px 0 color-mix(in srgb, var(--_danger) 55%, var(--_ink)); }
      .actions button:active:not(:disabled) { transform: translate(1px, 1px); box-shadow: inset 1px 1px 0 currentColor; }
      .actions button:focus-visible { outline-offset: 2px; }
      .actions button:disabled { box-shadow: none; opacity: .52; cursor: not-allowed; }
      .press-ink { position: absolute; pointer-events: none; inset-inline: 9px; inset-block-end: 3px; inline-size: calc(100% - 18px); block-size: 4px; opacity: 0; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-dasharray: 1; stroke-dashoffset: 1; }
      :host([loading]) .confirm { cursor: progress; }
      :host([size="sm"]) .surface { inline-size: min(320px, calc(100vw - 24px)); padding: 15px 14px 13px; }
      :host([size="sm"]) .description { margin-inline-start: 0; }
      @media (max-width: 480px) { .surface { padding: 17px 15px 14px; } .description { margin-inline-start: 0; } .actions button { min-block-size: max(42px, var(--_height)); } }
    `;
  }

  protected override renderSurface(): string {
    return `<h2 id="${this.confirmationHeadingId}" part="heading"><svg class="decision-mark" viewBox="0 0 30 30" aria-hidden="true"><path class="paper" d="M3 3h19l5 5v19H3z"/><path class="stroke decision" d="M15 7v6M9 22v-5h12v5M8 21l1 1 2-2M19 20l3 3m0-3-3 3"/><path class="stroke warning" d="M15 9v8m0 4v.5"/></svg><span></span></h2><p class="description" id="${this.confirmationDescriptionId}" part="description" hidden></p><div class="content"><slot></slot></div><div class="actions" part="actions"><button class="cancel" part="cancel" type="button"><span></span><svg class="press-ink" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M1 2.5 38 1.5 65 2 99 1"/></svg></button><button class="confirm" part="confirm" type="button"><span></span><svg class="press-ink" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M1 2.5 38 1.5 65 2 99 1"/></svg></button></div>`;
  }

  protected override bind(): void {
    super.bind();
    this.listen(this.query('.content slot'), 'slotchange', () => this.sync());
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('.actions button')) {
      const press = () => {
        if (!this.open || button.disabled) return;
        const full = richMotion(this);
        animateMotion(this, button.querySelector('.press-ink')!, full ? [
          { strokeDashoffset: 1, opacity: 0 },
          { strokeDashoffset: 0, opacity: .7, offset: .55 },
          { strokeDashoffset: 0, opacity: 0 },
        ] : [{ strokeDashoffset: 0, opacity: .45 }, { strokeDashoffset: 0, opacity: 0 }], { duration: full ? 230 : 120, easing: 'ease-out' });
      };
      this.listen(button, 'pointerdown', event => { if ((event as PointerEvent).button === 0) press(); });
      this.listen(button, 'keydown', event => {
        const keyboard = event as KeyboardEvent;
        if (!keyboard.repeat && (keyboard.key === 'Enter' || keyboard.key === ' ')) press();
      });
    }
    this.listen(this.query('.confirm'), 'click', () => {
      if (!this.open || this.disabled || this.loading) return;
      const confirmation = new CustomEvent('confirm', { bubbles: true, composed: true, cancelable: true });
      if (this.dispatchEvent(confirmation)) {
        this.hide();
        if (this.isConnected) this.focusTrigger();
      }
    });
    this.listen(this.query('.cancel'), 'click', () => {
      if (!this.open || this.disabled) return;
      this.hide();
      if (this.isConnected) this.focusTrigger();
      this.emit('cancel');
    });
  }

  protected override sync(): void {
    cancelMotion(this.root);
    this.query('h2 span').textContent = this.getAttribute('heading') || '确认此操作？';
    const description = this.query('.description');
    description.textContent = this.getAttribute('description') || '';
    description.hidden = !description.textContent;
    const confirm = this.query<HTMLButtonElement>('.confirm');
    this.query('.confirm span').textContent = this.getAttribute('confirm-label') || '确认';
    confirm.disabled = this.disabled || this.loading;
    const cancel = this.query<HTMLButtonElement>('.cancel');
    this.query('.cancel span').textContent = this.getAttribute('cancel-label') || '取消';
    cancel.disabled = this.disabled;
    this.query('.content').hidden = !this.query<HTMLSlotElement>('.content slot').assignedNodes({ flatten: true }).some(node => node.nodeType === Node.ELEMENT_NODE || Boolean(node.textContent?.trim()));
    this.query<HTMLButtonElement>('.trigger').disabled = this.disabled;
    const surface = this.query('.surface');
    surface.setAttribute('aria-busy', String(this.loading));
    if (!this.hasAttribute('aria-label')) surface.setAttribute('aria-labelledby', this.confirmationHeadingId);
    else surface.removeAttribute('aria-labelledby');
    if (description.textContent) surface.setAttribute('aria-describedby', this.confirmationDescriptionId);
    else surface.removeAttribute('aria-describedby');
    super.sync();
  }

  protected override focusContent(): void {
    const preferred = this.query<HTMLButtonElement>(this.danger || this.loading ? '.cancel' : '.confirm');
    if (!preferred.disabled) preferred.focus();
    else this.query('.surface').focus();
  }

  protected override present(): void {
    const surface = this.query('.surface');
    const above = surface.hasAttribute('data-above');
    const full = richMotion(this);
    const direction = above ? -1 : 1;
    const anchor = surface.style.getPropertyValue('--_fold-anchor');
    const left = `max(0px, calc(${anchor} - 14px))`;
    const right = `min(100%, calc(${anchor} + 14px))`;
    const closed = above
      ? `polygon(${left} 92%, ${right} 92%, ${right} 100%, ${left} 100%)`
      : `polygon(${left} 0, ${right} 0, ${right} 8%, ${left} 8%)`;
    animateMotion(this, surface, full ? [
      { clipPath: closed, transform: `translateY(${direction * 5}px)`, opacity: .85 },
      { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)', transform: `translateY(${-direction}px)`, opacity: 1, offset: .82 },
      { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)', transform: 'none', opacity: 1 },
    ] : [{ transform: `translateY(${direction}px)`, opacity: .9 }, { transform: 'none', opacity: 1 }], { duration: full ? 240 : 110, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }

  get loading(): boolean { return this.hasAttribute('loading'); }
  set loading(value: boolean) { this.toggleAttribute('loading', Boolean(value)); }
  get danger(): boolean { return this.hasAttribute('danger'); }
  set danger(value: boolean) { this.toggleAttribute('danger', Boolean(value)); }
}

define('koma-popconfirm', KomaPopconfirm);
