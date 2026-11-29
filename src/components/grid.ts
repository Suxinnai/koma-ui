import { KomaElement, define } from '../core/element.js';
import { LayoutMotion } from '../core/layout-motion.js';

import { layoutGaps as gaps } from '../core/layout.js';

export class KomaGrid extends KomaElement {
  static observedAttributes = ['columns', 'min-width', 'gap', 'motion', 'hidden', 'disabled'];
  private readonly reflow = new LayoutMotion(this, 'grid');
  protected override styles = `
    :host { display: block; min-inline-size: 0; }
    .grid { display: grid; min-inline-size: 0; max-inline-size: 100%; gap: var(--_gap); overflow-wrap: anywhere; }
    slot { display: contents; }
    ::slotted(*) { min-inline-size: 0; max-inline-size: 100%; box-sizing: border-box; }
  `;
  protected override render(): string { return '<div class="grid" part="base"><slot></slot></div>'; }
  protected override bind(): void { this.reflow.connect(); }
  protected override sync(): void {
    const style = this.query('.grid').style;
    const gap = this.getAttribute('gap') || 'md';
    const minimum = this.getAttribute('min-width')?.trim() || '';
    // Only positive CSS lengths are accepted. Complex expressions belong in the CSS token.
    const validMinimum = /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|ch|vw|vi|%)$/.test(minimum) && Number.parseFloat(minimum) > 0;
    const requested = this.getAttribute('columns') || '';
    const columns = /^(?:[1-9]|1[0-2])$/.test(requested) ? Number(requested) : 0;
    const min = validMinimum ? minimum : 'var(--koma-grid-min-width, 14rem)';
    const spacing = Object.prototype.hasOwnProperty.call(gaps, gap) ? gaps[gap] : gaps.md;
    this.reflow.configure(`${columns}:${min}:${spacing}`);
    style.setProperty('--_grid-min', min);
    style.setProperty('--_gap', spacing);
    // columns is a maximum, not a forced track count: narrow containers still collapse to one.
    const minimumTrack = columns
      ? `max(var(--_grid-min), calc((100% - ${columns - 1} * var(--_gap)) / ${columns}))`
      : 'var(--_grid-min)';
    style.gridTemplateColumns = `repeat(auto-fit, minmax(min(100%, ${minimumTrack}), 1fr))`;
  }
  override disconnectedCallback(): void {
    this.reflow.disconnect();
    super.disconnectedCallback();
  }
}

define('koma-grid', KomaGrid);
