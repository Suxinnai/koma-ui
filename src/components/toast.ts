import { KomaElement, define } from '../core/element.js';
import { feedback } from '../core/motion.js';

export type ToastVariant = 'success' | 'info' | 'error';
export interface ToastOptions { duration?: number; variant?: ToastVariant; }

export class KomaToast extends KomaElement {
  static observedAttributes = ['label', 'aria-label'];
  private timer?: ReturnType<typeof setTimeout>;
  private message = '';
  private duration = 4000;
  private variant: ToastVariant = 'info';
  private open = false;

  protected override styles = `
    :host { position: fixed; z-index: 1000; right: 18px; bottom: 18px; display: block; max-width: min(390px, calc(100vw - 36px)); }
    .toast { display: grid; grid-template-columns: 1fr auto; gap: 14px; align-items: start; padding: 14px 16px; border: 1px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); box-shadow: 5px 5px 0 var(--_ink); }
    .toast[data-variant="success"] { border-color: #3c6b38; }
    .toast[data-variant="error"] { border-color: #a44535; }
    .message { overflow-wrap: anywhere; }
    .close { width: 44px; height: 44px; border: 1px solid var(--_line); border-radius: 50%; background: transparent; cursor: pointer; }
  `;

  protected override render(): string {
    return `<div class="toast" role="status" aria-live="polite" aria-atomic="true" hidden><span class="message"></span><button class="close" type="button" aria-label="关闭提示">×</button></div>`;
  }

  protected override bind(): void {
    this.listen(this.query<HTMLButtonElement>('.close'), 'click', () => this.hide());
  }

  protected override sync(): void {
    const toast = this.query<HTMLElement>('.toast');
    toast.hidden = !this.open;
    toast.dataset.variant = this.variant;
    toast.setAttribute('aria-live', this.variant === 'error' ? 'assertive' : 'polite');
    this.query<HTMLElement>('.message').textContent = this.message;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.open && this.duration > 0 && this.timer === undefined) {
      this.timer = setTimeout(() => this.hide(), this.duration);
    }
  }
  show(message: string, options: ToastOptions = {}): void {
    this.clearTimer();
    this.message = String(message);
    this.duration = options.duration === undefined ? 4000 : Math.max(0, options.duration);
    this.variant = options.variant === 'success' || options.variant === 'error' ? options.variant : 'info';
    this.open = true;
    if (this.mounted) {
      this.sync();
      if (this.isConnected) feedback(this, 'sweep', this.query('.toast'));
    }
    if (this.duration > 0 && this.isConnected) this.timer = setTimeout(() => this.hide(), this.duration);
  }

  hide(): void {
    this.clearTimer();
    this.open = false;
    if (this.mounted) this.sync();
  }

  override disconnectedCallback(): void {
    this.clearTimer();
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
