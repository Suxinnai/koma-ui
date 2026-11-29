import { define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';
import { KomaDialog } from './dialog.js';

export type DrawerPlacement = 'start' | 'end' | 'top' | 'bottom';

/** A modal side sheet with the same native lifecycle and content contract as Dialog. */
export class KomaDrawer extends KomaDialog {
  static override observedAttributes = [...KomaDialog.observedAttributes, 'placement', 'size'];

  constructor() {
    super();
    this.styles += `
      :host { --_drawer-width: 420px; --_drawer-depth: 440px; --_sheet-pad: 26px; }
      :host([size="sm"]) { --_drawer-width: 320px; --_drawer-depth: 340px; --_sheet-pad: 20px; }
      :host([size="lg"]) { --_drawer-width: 560px; --_drawer-depth: 560px; --_sheet-pad: 32px; }
      dialog[data-placement] { position: fixed; inset: 0; margin: 0; inline-size: min(var(--_drawer-width), 100vw); max-inline-size: 100vw; block-size: 100dvh; max-block-size: 100dvh; border-radius: 0; transform-origin: center; box-shadow: 0 10px 40px rgb(0 0 0 / .14); }
      dialog[data-placement="start"] { inset-inline-end: auto; border-inline-start: 0; border-start-end-radius: 10px; border-end-end-radius: 3px; box-shadow: 4px 0 0 var(--_accent), 8px 0 0 -3px var(--_ink), 12px 0 36px rgb(0 0 0 / .12); }
      dialog[data-placement="end"] { inset-inline-start: auto; border-inline-end: 0; border-start-start-radius: 3px; border-end-start-radius: 10px; box-shadow: -4px 0 0 var(--_accent), -8px 0 0 -3px var(--_ink), -12px 0 36px rgb(0 0 0 / .12); }
      :host(:dir(rtl)) dialog[data-placement="start"] { box-shadow: -4px 0 0 var(--_accent), -8px 0 0 -3px var(--_ink), -12px 0 36px rgb(0 0 0 / .12); }
      :host(:dir(rtl)) dialog[data-placement="end"] { box-shadow: 4px 0 0 var(--_accent), 8px 0 0 -3px var(--_ink), 12px 0 36px rgb(0 0 0 / .12); }
      dialog[data-placement="top"], dialog[data-placement="bottom"] { inline-size: 100vw; block-size: min(var(--_drawer-depth), 85dvh); }
      dialog[data-placement="top"] { inset-block-end: auto; border-block-start: 0; border-radius: 0 0 12px 3px; box-shadow: 0 4px 0 var(--_accent), 0 8px 0 -3px var(--_ink), 0 12px 36px rgb(0 0 0 / .12); }
      dialog[data-placement="bottom"] { inset-block-start: auto; border-block-end: 0; border-radius: 12px 3px 0 0; box-shadow: 0 -4px 0 var(--_accent), 0 -8px 0 -3px var(--_ink), 0 -12px 36px rgb(0 0 0 / .12); }
      dialog[data-placement] .surface { block-size: 100%; max-block-size: 100%; min-block-size: 0; }
      .surface::before { inset: 18px auto 18px; inset-inline-start: 9px; inline-size: 1px; block-size: auto; background: repeating-linear-gradient(to bottom, var(--_line) 0 3px, transparent 3px 7px); }
      [data-placement="start"] .surface::before { inset-inline-start: auto; inset-inline-end: 9px; }
      .surface::after { content: ''; position: absolute; pointer-events: none; inset-block-start: 30px; inset-inline-start: 6px; inline-size: 7px; block-size: 38px; border: 1px solid var(--_ink); border-radius: 1px 3px 1px 3px; background: var(--_accent); box-shadow: 2px 2px 0 var(--_paper); }
      [data-placement="start"] .surface::after { inset-inline-start: auto; inset-inline-end: 6px; }
      [data-placement="top"] .surface::before, [data-placement="bottom"] .surface::before { inset: 10px 18px auto; inline-size: auto; block-size: 1px; background: repeating-linear-gradient(to right, var(--_line) 0 3px, transparent 3px 7px); }
      [data-placement="top"] .surface::before { inset-block-start: auto; inset-block-end: 10px; }
      [data-placement="top"] .surface::after, [data-placement="bottom"] .surface::after { inset: 7px auto auto 50%; inline-size: 40px; block-size: 6px; transform: translateX(-50%); border-radius: 1px 3px 1px 3px; }
      [data-placement="top"] .surface::after { inset-block-start: auto; inset-block-end: 7px; }
      .header, .description, .footer { flex-shrink: 0; }
      .header { align-items: center; gap: 12px; padding: 25px var(--_sheet-pad) 14px; }
      .header::before { content: ''; flex: none; inline-size: 19px; block-size: 23px; border-inline-start: 2px solid var(--_ink); border-block-start: 2px solid var(--_ink); background: linear-gradient(var(--_ink), var(--_ink)) 8px 8px / 10px 1px no-repeat, linear-gradient(var(--_ink), var(--_ink)) 12px 4px / 1px 10px no-repeat, linear-gradient(var(--_accent), var(--_accent)) 4px 16px / 14px 5px no-repeat; }
      h2 { min-inline-size: 0; padding: 0; font-size: calc(var(--_font) + 7px); line-height: 1.2; letter-spacing: -.035em; overflow-wrap: anywhere; }
      .description { padding: 0 var(--_sheet-pad) 18px; max-inline-size: 52ch; line-height: 1.65; }
      .body { flex: 1; min-inline-size: 0; padding: 16px var(--_sheet-pad) 24px; border-block-start: 1px solid var(--_line); overflow-wrap: anywhere; }
      .footer { padding: 18px var(--_sheet-pad) 22px; border-block-start: 1px dashed var(--_line); background: linear-gradient(color-mix(in srgb, var(--_accent) 9%, var(--_paper)), var(--_paper)); }
      .close { border-color: var(--_ink); color: var(--_ink); border-radius: 3px 8px 3px 8px; box-shadow: 2px 2px 0 var(--_line); }
      .close:active { transform: translate(1px, 1px); box-shadow: none; }
      @media (max-width: 480px) { :host { --_sheet-pad: 22px; } .header { padding-block: 22px 12px; gap: 9px; } h2 { font-size: calc(var(--_font) + 5px); } .description { padding-block-end: 14px; } .body { padding-block: 14px 20px; } .footer { padding-block: 14px 18px; } }
    `;
  }

  protected override sync(): void {
    cancelMotion(this.root);
    this.query('dialog').dataset.placement = this.placement;
    super.sync();
  }

  protected override present(): void {
    const full = richMotion(this);
    const distance = full ? '100%' : '8px';
    const placement = this.placement;
    const vertical = placement === 'top' || placement === 'bottom';
    const rtl = getComputedStyle(this).direction === 'rtl';
    const negative = vertical ? placement === 'top' : (placement === 'start') !== rtl;
    const axis = vertical ? 'Y' : 'X';
    const from = `translate${axis}(${negative ? '-' : ''}${distance})`;
    animateMotion(this, this.query('dialog'), full ? [
      { transform: from },
      { transform: `translate${axis}(${negative ? 1 : -1}px)`, offset: .84 },
      { transform: 'none' },
    ] : [{ transform: from, opacity: .92 }, { transform: 'none', opacity: 1 }], { duration: full ? 390 : 140, easing: 'cubic-bezier(.22,.78,.24,1)' });
    if (full) animateMotion(this, this.query('.header'), [
      { transform: `translate${axis}(${negative ? -8 : 8}px)`, opacity: .72 },
      { transform: 'none', opacity: 1 },
    ], { duration: 270, delay: 65, fill: 'backwards', easing: 'ease-out' });
  }

  get placement(): DrawerPlacement {
    const value = this.getAttribute('placement');
    return value === 'start' || value === 'top' || value === 'bottom' ? value : 'end';
  }
  set placement(value: DrawerPlacement) { this.setAttribute('placement', value); }
}

define('koma-drawer', KomaDrawer);
