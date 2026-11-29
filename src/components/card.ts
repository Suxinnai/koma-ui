import { KomaElement, define } from '../core/element.js';
export class KomaCard extends KomaElement {
  static observedAttributes = ['variant', 'motion'];
  protected override styles = `
    :host { display: block; }
    article { position: relative; overflow: hidden; border: 1px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); transition: border-color 160ms ease, box-shadow 160ms ease; }
    :host([variant="elevated"]) article { box-shadow: 3px 4px 0 color-mix(in srgb, var(--_ink) 14%, transparent); }
    :host([variant="elevated"]) article::after { content: ''; position: absolute; top: 0; inset-inline-end: 0; width: 14px; height: 14px; background: linear-gradient(45deg, color-mix(in srgb, var(--_accent) 42%, var(--_paper)) 50%, transparent 51%); pointer-events: none; }
    article:focus-within { border-color: var(--_ink); box-shadow: 0 0 0 1px var(--_ink); }
    .header, .footer { padding: 14px 18px; }
    .header { border-bottom: 1px solid var(--_line); background: color-mix(in srgb, var(--_line) 8%, var(--_paper)); font-weight: 650; }
    .body { padding: 18px; line-height: 1.75; }
    .footer { border-top: 1px dashed var(--_line); color: var(--_muted); }
    [hidden] { display: none !important; }
  `;
  protected override render(): string { return '<article part="card"><header class="header" hidden><slot name="header"></slot></header><div class="body"><slot></slot></div><footer class="footer" hidden><slot name="footer"></slot></footer></article>'; }
  protected override bind(): void {
    this.listen(this.query('slot[name="header"]'), 'slotchange', () => this.updateSlots());
    this.listen(this.query('slot[name="footer"]'), 'slotchange', () => this.updateSlots());
  }
  protected override sync(): void { this.updateSlots(); }
  private updateSlots(): void {
    for (const [selector, name] of [['.header', 'header'], ['.footer', 'footer']]) {
      const slot = this.query<HTMLSlotElement>(`slot[name="${name}"]`);
      this.query<HTMLElement>(selector).hidden = !slot.assignedNodes({ flatten: true }).some(node => node.nodeType === Node.ELEMENT_NODE || Boolean(node.textContent?.trim()));
    }
  }
}
define('koma-card', KomaCard);
