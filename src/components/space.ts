import { KomaElement, define } from '../core/element.js';
import { LayoutMotion } from '../core/layout-motion.js';

import { layoutGaps as gaps } from '../core/layout.js';

export class KomaSpace extends KomaElement {
  static observedAttributes = ['gap', 'motion', 'hidden', 'disabled'];
  private readonly reflow = new LayoutMotion(this, 'space');
  protected override styles = `
    :host { display: inline-flex; min-inline-size: 0; max-inline-size: 100%; vertical-align: baseline; }
    .space { display: flex; flex-wrap: wrap; align-items: center; gap: var(--_gap); min-inline-size: 0; max-inline-size: 100%; overflow-wrap: anywhere; }
    slot { display: contents; }
    ::slotted(*) { min-inline-size: 0; max-inline-size: 100%; box-sizing: border-box; }
  `;
  protected override render(): string { return '<span class="space" part="base"><slot></slot></span>'; }
  protected override bind(): void { this.reflow.connect(); }
  protected override sync(): void {
    const gap = this.getAttribute('gap') || 'sm';
    const spacing = Object.prototype.hasOwnProperty.call(gaps, gap) ? gaps[gap] : gaps.sm;
    this.reflow.configure(spacing);
    this.query('.space').style.setProperty('--_gap', spacing);
  }
  override disconnectedCallback(): void {
    this.reflow.disconnect();
    super.disconnectedCallback();
  }
}

define('koma-space', KomaSpace);
