import { KomaElement, define } from '../core/element.js';
export class KomaCard extends KomaElement {
  private observer?: MutationObserver;
  static observedAttributes = ['variant'];
  protected override styles = `
    :host { display: block; }
    article { overflow: hidden; border: 1px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); }
    :host([variant="elevated"]) article { box-shadow: 2px 3px 0 color-mix(in srgb, var(--_ink) 16%, transparent); }
    .header, .footer { padding: 14px 18px; }
    .header { border-bottom: 1px solid var(--_line); font-weight: 700; }
    .body { padding: 18px; }
    .footer { border-top: 1px solid var(--_line); }
    [hidden] { display: none !important; }
  `;
  protected override render(): string { return '<article part="card"><header class="header" hidden><slot name="header"></slot></header><div class="body"><slot></slot></div><footer class="footer" hidden><slot name="footer"></slot></footer></article>'; }
  protected override bind(): void {
    this.observer?.disconnect();
    this.observer = new MutationObserver(() => this.updateSlots());
    this.observer.observe(this, { childList: true, attributes: true, attributeFilter: ['slot'] });
    this.listen(this.query('slot[name="header"]'), 'slotchange', () => this.updateSlots());
    this.listen(this.query('slot[name="footer"]'), 'slotchange', () => this.updateSlots());
  }
  override disconnectedCallback(): void { super.disconnectedCallback(); this.observer?.disconnect(); }
  protected override sync(): void { this.updateSlots(); }
  private updateSlots(): void {
    for (const [selector, name] of [['.header', 'header'], ['.footer', 'footer']]) {
      const slot = this.query<HTMLSlotElement>(`slot[name="${name}"]`);
      this.query<HTMLElement>(selector).hidden = slot.assignedNodes({ flatten: true }).length === 0;
    }
  }
}
define('koma-card', KomaCard);
