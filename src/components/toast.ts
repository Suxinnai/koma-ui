import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

export type ToastVariant = 'success' | 'info' | 'error';
export interface ToastOptions { duration?: number; variant?: ToastVariant; }

export class KomaToast extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'motion', 'disabled'];
  private timer?: ReturnType<typeof setTimeout>;
  private message = '';
  private duration = 4000;
  private variant: ToastVariant = 'info';
  private open = false;

  protected override styles = `
    :host { position: fixed; z-index: var(--koma-layer-toast, 1000); inset-inline-end: 18px; inset-block-end: 18px; display: block; max-width: min(390px, calc(100vw - 36px)); }
    .toast { --notice: var(--_info); position: relative; display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 12px; align-items: start; padding: 14px 12px 14px 16px; border: 1px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); box-shadow: 5px 5px 0 var(--_ink); transform-origin: right bottom; }
    .toast[data-variant="success"] { --notice: var(--_success); }
    .toast[data-variant="error"] { --notice: var(--_danger); }
    .toast::after { content: ''; position: absolute; top: 3px; right: 3px; width: 10px; height: 10px; border-top: 1px solid var(--_line); border-right: 1px solid var(--_line); border-radius: 0 4px 0 0; pointer-events: none; }
    .symbol { width: 28px; height: 28px; margin-top: 1px; fill: none; stroke: color-mix(in srgb, var(--notice) 65%, var(--_ink)); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
    .symbol .frame { stroke-width: 1.2; }
    .mark { display: none; }
    .toast[data-variant="info"] .mark-info, .toast[data-variant="success"] .mark-success, .toast[data-variant="error"] .mark-error { display: inline; }
    .ink { stroke-dasharray: 1; }
    .message { align-self: center; overflow-wrap: anywhere; }
    .close { width: 44px; height: 44px; margin: -8px -6px -8px 0; border: 1px solid var(--_line); border-radius: 50%; background: transparent; cursor: pointer; }
  `;

  protected override render(): string {
    return `<div class="toast" role="status" aria-live="polite" aria-atomic="true" hidden><svg class="symbol" viewBox="0 0 28 28" aria-hidden="true"><path class="frame" d="m4 3.5 17-.5 3.5 4-.5 17-20 .5Z" /><g class="mark mark-info"><path class="ink" pathLength="1" d="M14 8v.2M12.5 12h1.8v7h2" /></g><g class="mark mark-success"><path class="ink" pathLength="1" d="m8 14 4 4 8-9" /></g><g class="mark mark-error"><path class="ink" pathLength="1" d="m9.5 9.5 9 9m0-9-9 9" /></g></svg><span class="message"></span><button class="close" type="button" aria-label="关闭提示">×</button></div>`;
  }

  protected override bind(): void {
    this.listen(this.query<HTMLButtonElement>('.close'), 'click', () => this.hide());
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
  }

  protected override sync(): void {
    const toast = this.query<HTMLElement>('.toast');
    toast.hidden = !this.open;
    toast.dataset.variant = this.variant;
    toast.setAttribute('aria-live', this.variant === 'error' ? 'assertive' : 'polite');
    this.query<HTMLElement>('.message').textContent = this.message;
  }

  override attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (this.mounted && (name === 'motion' || name === 'disabled')) cancelMotion(this.root);
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  private reveal(): void {
    if (this.disabled || !this.isConnected) return;
    const full = richMotion(this);
    animateMotion(this, this.query('.toast'), full ? [
      { transform: 'translate(26px, 16px) rotate(.8deg)', opacity: 0 },
      { transform: 'translate(-4px, -2px) rotate(-.25deg)', opacity: 1, offset: .65 },
      { transform: 'translate(1px, 0) rotate(.08deg)', opacity: 1, offset: .85 },
      { transform: 'none', opacity: 1 },
    ] : [{ transform: 'translateY(4px)', opacity: .5 }, { transform: 'none', opacity: 1 }], {
      duration: full ? 360 : 140, easing: 'cubic-bezier(.22,.75,.22,1)',
    });
    const mark = this.root.querySelector<SVGPathElement>(`.mark-${this.variant} .ink`);
    if (mark) animateMotion(this, mark, [
      { strokeDashoffset: '1' }, { strokeDashoffset: '0' },
    ], { duration: full ? 250 : 130, delay: full ? 65 : 0, fill: 'backwards', easing: 'ease-out' });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.open && this.duration > 0 && this.timer === undefined) {
      this.timer = setTimeout(() => this.hide(), this.duration);
    }
  }
  show(message: string, options: ToastOptions = {}): void {
    this.clearTimer();
    if (this.mounted) cancelMotion(this.root);
    this.message = String(message);
    this.duration = options.duration === undefined ? 4000 : Math.max(0, options.duration);
    this.variant = options.variant === 'success' || options.variant === 'error' ? options.variant : 'info';
    this.open = true;
    if (this.mounted) {
      this.sync();
      this.reveal();
    }
    if (this.duration > 0 && this.isConnected) this.timer = setTimeout(() => this.hide(), this.duration);
  }

  hide(): void {
    this.clearTimer();
    if (this.mounted) cancelMotion(this.root);
    this.open = false;
    if (this.mounted) this.sync();
  }

  override disconnectedCallback(): void {
    this.clearTimer();
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
  private clearTimer(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }
}

define('koma-toast', KomaToast);
