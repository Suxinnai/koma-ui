import { KomaElement, define } from '../core/element.js';

export class KomaBadge extends KomaElement {
  static observedAttributes = ['variant', 'size', 'dot'];
  protected override styles = `
    :host { display: inline-flex; vertical-align: middle; }
    .badge { display: inline-flex; align-items: center; gap: 6px; min-height: 24px; padding: 3px 9px; border: 1px solid var(--_line); border-radius: 999px; background: var(--_paper); color: var(--_ink); font-size: 11px; font-weight: 600; line-height: 1.25; }
    :host([size="sm"]) .badge { min-height: 20px; padding-inline: 7px; font-size: 10px; }
    :host([size="lg"]) .badge { min-height: 30px; padding-inline: 11px; font-size: 13px; }
    :host([variant="success"]) .badge { border-color: var(--_success); color: var(--_success); }
    :host([variant="warning"]) .badge { border-color: var(--_warning); color: var(--_warning); }
    :host([variant="danger"]) .badge { border-color: var(--_danger); color: var(--_danger); }
    :host([variant="accent"]) .badge { border-color: var(--_accent); background: var(--_accent); color: var(--_on-accent); }
    .dot { display: none; width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; background: currentColor; }
    :host([dot]) .dot { display: block; }
  `;
  protected override render(): string { return '<span class="badge" part="badge"><span class="dot" aria-hidden="true"></span><slot></slot></span>'; }
  protected override bind(): void {}
  protected override sync(): void {}
}
define('koma-badge', KomaBadge);
