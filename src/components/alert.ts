import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

export class KomaAlert extends KomaElement {
  static observedAttributes = ['variant', 'heading', 'dismissible', 'motion', 'disabled', 'hidden'];
  private statusSnapshot?: string;
  private contentObserver?: MutationObserver;
  protected override styles = `
    :host { display: block; }
    .alert { --status: var(--_info); position: relative; display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border: 1px solid color-mix(in srgb, var(--status) 50%, var(--_line)); border-radius: var(--_radius); background: color-mix(in srgb, var(--status) 7%, var(--_paper)); color: var(--_ink); }
    .alert[data-variant="success"] { --status: var(--_success); }
    .alert[data-variant="warning"] { --status: var(--_warning); }
    .alert[data-variant="danger"] { --status: var(--_danger); }
    .rule { position: absolute; top: 10px; bottom: 10px; left: -1px; width: 4px; background: color-mix(in srgb, var(--status) 75%, var(--_ink)); clip-path: polygon(0 0, 80% 2%, 100% 98%, 18% 100%); transform-origin: center top; pointer-events: none; }
    .symbol { flex: none; width: 24px; height: 24px; fill: none; stroke: color-mix(in srgb, var(--status) 65%, var(--_ink)); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
    .symbol .frame { stroke-width: 1.1; }
    .mark { display: none; }
    .alert[data-variant="info"] .mark-info, .alert[data-variant="success"] .mark-success, .alert[data-variant="warning"] .mark-warning, .alert[data-variant="danger"] .mark-danger { display: inline; }
    .ink { stroke-dasharray: 1; }
    .content { min-width: 0; flex: 1; }
    .heading { margin: 0 0 4px; font-size: 14px; font-weight: 750; }
    .body { line-height: 1.5; }
    button { display: none; flex: none; width: 44px; height: 44px; margin: -8px -10px -8px 0; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; font-size: 20px; cursor: pointer; }
    :host([dismissible]) button { display: grid; place-items: center; }
    button:focus-visible { outline: 2px solid var(--_ink); outline-offset: 1px; }
    [hidden] { display: none !important; }
  `;
  protected override render(): string {
    return '<section class="alert" part="alert"><span class="rule" aria-hidden="true"></span><svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path class="frame" d="m4 3.5 13-.5 4 4-.5 13L4 21 3 7" /><g class="mark mark-info"><path class="ink" pathLength="1" d="M12 7v.1M10.5 11h1.8v6H14" /></g><g class="mark mark-success"><path class="ink" pathLength="1" d="m7 12 3.5 3.5 7-8" /></g><g class="mark mark-warning"><path class="ink" pathLength="1" d="m12 6.5-.3 7M11.7 17v.1" /></g><g class="mark mark-danger"><path class="ink" pathLength="1" d="m8 8 8 8m0-8-8 8" /></g></svg><div class="content"><h2 class="heading" hidden></h2><div class="body"><slot></slot></div></div><button type="button" aria-label="关闭">×</button></section>';
  }

  protected override bind(): void {
    this.listen(this.query('button'), 'click', () => this.dismiss());
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.statusSnapshot = undefined;
    this.contentObserver = new MutationObserver(() => this.sync());
    this.contentObserver.observe(this, { childList: true, characterData: true, subtree: true });
  }

  protected override sync(): void {
    const requested = this.getAttribute('variant');
    const variant = requested === 'success' || requested === 'warning' || requested === 'danger' ? requested : 'info';
    const alert = this.query<HTMLElement>('.alert');
    alert.dataset.variant = variant;
    const heading = this.query<HTMLElement>('.heading');
    heading.textContent = this.getAttribute('heading') || '';
    heading.hidden = !heading.textContent;
    alert.setAttribute('role', variant === 'warning' || variant === 'danger' ? 'alert' : 'status');
    this.query<HTMLButtonElement>('button').setAttribute('aria-hidden', String(!this.hasAttribute('dismissible')));
    const snapshot = `${variant}\0${heading.textContent}\0${(this.textContent || '').replace(/\s+/g, ' ').trim()}`;
    const changed = this.statusSnapshot !== undefined && this.statusSnapshot !== snapshot;
    this.statusSnapshot = snapshot;
    if (changed) {
      cancelMotion(this.root);
      this.reveal();
    }
  }
  override attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (this.mounted && (name === 'motion' || name === 'disabled' || name === 'hidden')) cancelMotion(this.root);
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  private reveal(): void {
    if (!this.mounted || !this.isConnected || this.hidden || this.disabled) return;
    const full = richMotion(this);
    animateMotion(this, this.query('.rule'), full ? [
      { transform: 'scaleY(.45)', opacity: .6 },
      { transform: 'scaleY(1.025)', opacity: 1, offset: .8 },
      { transform: 'none', opacity: 1 },
    ] : [{ opacity: .5 }, { opacity: 1 }], { duration: full ? 260 : 130, easing: 'ease-out' });
    animateMotion(this, this.query('.content'), full ? [
      { transform: 'translateX(5px)', opacity: .65 },
      { transform: 'none', opacity: 1 },
    ] : [{ opacity: .65 }, { opacity: 1 }], { duration: full ? 220 : 130, easing: 'ease-out' });
    const variant = this.query('.alert').dataset.variant;
    const mark = this.root.querySelector<SVGPathElement>(`.mark-${variant} .ink`);
    if (mark) animateMotion(this, mark, [
      { strokeDashoffset: '1' }, { strokeDashoffset: '0' },
    ], { duration: full ? 240 : 130, delay: full ? 35 : 0, fill: 'backwards', easing: 'ease-out' });
  }

  show(): void {
    this.hidden = false;
    if (!this.mounted) return;
    cancelMotion(this.root);
    this.statusSnapshot = undefined;
    this.sync();
    this.reveal();
  }
  dismiss(): void {
    if (!this.hasAttribute('dismissible') || this.hidden) return;
    cancelMotion(this.root);
    this.hidden = true;
    this.emit('dismiss');
  }

  override disconnectedCallback(): void {
    this.contentObserver?.disconnect();
    this.contentObserver = undefined;
    this.statusSnapshot = undefined;
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
}
define('koma-alert', KomaAlert);
