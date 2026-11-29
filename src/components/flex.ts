import { KomaElement, define } from '../core/element.js';
import { LayoutMotion } from '../core/layout-motion.js';

import { layoutGaps as gaps } from '../core/layout.js';

const alignment: Readonly<Record<string, string>> = { start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch', baseline: 'baseline' };
const justification: Readonly<Record<string, string>> = { start: 'flex-start', end: 'flex-end', center: 'center', between: 'space-between', around: 'space-around', evenly: 'space-evenly' };

export class KomaFlex extends KomaElement {
  static observedAttributes = ['direction', 'wrap', 'align', 'justify', 'gap', 'motion', 'hidden', 'disabled'];
  private readonly reflow = new LayoutMotion(this, 'flex');
  protected override styles = `
    :host { display: block; min-inline-size: 0; }
    .flex { display: flex; min-inline-size: 0; max-inline-size: 100%; overflow-wrap: anywhere; }
    slot { display: contents; }
    ::slotted(*) { min-inline-size: 0; max-inline-size: 100%; box-sizing: border-box; }
  `;
  protected override render(): string { return '<div class="flex" part="base"><slot></slot></div>'; }
  protected override bind(): void { this.reflow.connect(); }
  protected override sync(): void {
    const style = this.query('.flex').style;
    const direction = this.getAttribute('direction') || 'row';
    const wrap = this.getAttribute('wrap') || 'nowrap';
    const align = this.getAttribute('align') || 'stretch';
    const justify = this.getAttribute('justify') || 'start';
    const gap = this.getAttribute('gap') || 'md';
    const flow = ['row', 'row-reverse', 'column', 'column-reverse'].includes(direction) ? direction : 'row';
    const wrapping = ['nowrap', 'wrap', 'wrap-reverse'].includes(wrap) ? wrap : 'nowrap';
    const items = Object.prototype.hasOwnProperty.call(alignment, align) ? alignment[align] : alignment.stretch;
    const content = Object.prototype.hasOwnProperty.call(justification, justify) ? justification[justify] : justification.start;
    const spacing = Object.prototype.hasOwnProperty.call(gaps, gap) ? gaps[gap] : gaps.md;
    this.reflow.configure(`${flow}:${wrapping}:${items}:${content}:${spacing}`);
    style.flexDirection = flow;
    style.flexWrap = wrapping;
    style.alignItems = items;
    style.justifyContent = content;
    style.gap = spacing;
  }
  override disconnectedCallback(): void {
    this.reflow.disconnect();
    super.disconnectedCallback();
  }
}

define('koma-flex', KomaFlex);
