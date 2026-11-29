import { KomaElement, define } from '../core/element.js';

export class KomaAlert extends KomaElement {
  static observedAttributes = ['variant', 'heading', 'dismissible'];
  protected override styles = `
    :host { display: block; }
    .alert { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border: 1px solid var(--_info); border-radius: var(--_radius); background: color-mix(in srgb, var(--_info) 7%, var(--_paper)); color: var(--_ink); }
    :host([variant="success"]) .alert { border-color: var(--_success); background: color-mix(in srgb, var(--_success) 7%, var(--_paper)); }
    :host([variant="warning"]) .alert { border-color: var(--_warning); background: color-mix(in srgb, var(--_warning) 8%, var(--_paper)); }
    :host([variant="danger"]) .alert { border-color: var(--_danger); background: color-mix(in srgb, var(--_danger) 7%, var(--_paper)); }
    .symbol { flex: none; font-weight: 800; }
    .content { min-width: 0; flex: 1; }
    .heading { margin: 0 0 4px; font-size: 14px; font-weight: 750; }
    .body { line-height: 1.5; }
    button { display: none; flex: none; width: 44px; height: 44px; margin: -8px -10px -8px 0; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; font-size: 20px; cursor: pointer; }
    :host([dismissible]) button { display: grid; place-items: center; }
    button:focus-visible { outline: 2px solid var(--_ink); outline-offset: 1px; }
    [hidden] { display: none !important; }
  `;
  protected override render(): string { return '<section class="alert" part="alert"><span class="symbol" aria-hidden="true"></span><div class="content"><h2 class="heading" hidden></h2><div class="body"><slot></slot></div></div><button type="button" aria-label="关闭">×</button></section>'; }
  protected override bind(): void { this.listen(this.query('button'), 'click', () => this.dismiss()); }
  protected override sync(): void {
    const variant = this.getAttribute('variant') || 'info';
    const symbols: Record<string, string> = { info: 'i', success: '✓', warning: '!', danger: '×' };
    this.query<HTMLElement>('.symbol').textContent = symbols[variant] || symbols.info;
    const heading = this.query<HTMLElement>('.heading');
    heading.textContent = this.getAttribute('heading') || '';
    heading.hidden = !heading.textContent;
    this.query<HTMLElement>('.alert').setAttribute('role', variant === 'warning' || variant === 'danger' ? 'alert' : 'status');
    this.query<HTMLButtonElement>('button').setAttribute('aria-hidden', String(!this.hasAttribute('dismissible')));
  }
  show(): void { this.hidden = false; }
  dismiss(): void {
    if (!this.hasAttribute('dismissible') || this.hidden) return;
    this.hidden = true;
    this.emit('dismiss');
  }
}
define('koma-alert', KomaAlert);
