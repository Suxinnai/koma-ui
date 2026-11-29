import { KomaElement, define } from '../core/element.js';
import { feedback } from '../core/motion.js';

let tooltipSequence = 0;

export class KomaTooltip extends KomaElement {
  static observedAttributes = ['text', 'label', 'aria-label'];
  private readonly descriptionId = `koma-hint-${++tooltipSequence}`;
  private visible = false;
  private hovered = false;
  private focused = false;
  private tapped = false;
  private dismissed = false;
  private target?: HTMLElement;
  private originalDescription: string | null = null;
  private originalLabel: string | null = null;
  private lightDescription?: HTMLSpanElement;

  protected override styles = `
    :host { position: relative; display: inline-block; }
    .trigger { display: inline-grid; place-items: center; min-height: 44px; min-width: 44px; border: 1.5px solid var(--_ink); border-radius: 50%; background: var(--_paper); font-weight: 750; cursor: help; }
    .tooltip { position: absolute; z-index: 20; left: 50%; bottom: calc(100% + 9px); width: max-content; max-width: min(260px, calc(100vw - 24px)); padding: 9px 12px; border: 1px solid var(--_ink); border-radius: 7px; background: var(--_ink); color: var(--_paper); box-shadow: 3px 3px 0 var(--_accent); font-size: 12px; transform: translateX(-50%); }
    .tooltip[data-below] { bottom: auto; top: calc(100% + 9px); }
  `;

  protected override render(): string {
    return '<slot><button class="trigger" part="control" type="button">?</button></slot><span class="tooltip" part="tooltip" role="tooltip" hidden></span>';
  }

  protected override bind(): void {
    this.listen(this, 'pointerenter', event => {
      if ((event as PointerEvent).pointerType === 'touch') return;
      this.hovered = true;
      this.dismissed = false;
      this.updateVisibility();
    });
    this.listen(this, 'pointerleave', event => {
      if ((event as PointerEvent).pointerType === 'touch') return;
      this.hovered = false;
      this.updateVisibility();
    });
    this.listen(this, 'focusin', () => {
      this.focused = true;
      this.dismissed = false;
      this.updateVisibility();
    });
    this.listen(this, 'focusout', event => {
      const related = (event as FocusEvent).relatedTarget;
      if (related instanceof Node && (this.contains(related) || this.root.contains(related))) return;
      this.focused = false;
      this.tapped = false;
      this.updateVisibility();
    });
    this.listen(this, 'click', event => {
      if (event.defaultPrevented || !this.target || !event.composedPath().includes(this.target)) return;
      const pointer = event as PointerEvent;
      if (pointer.pointerType !== 'touch' && pointer.detail !== 0) return;
      this.tapped = !this.tapped;
      this.dismissed = !this.tapped;
      this.updateVisibility();
    });
    this.listen(document, 'keydown', event => {
      if ((event as KeyboardEvent).key !== 'Escape' || !this.visible) return;
      this.dismissed = true;
      this.tapped = false;
      this.updateVisibility();
    });
    this.listen(document, 'pointerdown', event => {
      if (!this.tapped || event.composedPath().includes(this)) return;
      this.tapped = false;
      this.dismissed = true;
      this.updateVisibility();
    });
    this.listen(this.query('slot'), 'slotchange', () => this.sync());
    this.listen(window, 'resize', () => { if (this.visible) this.sync(); });
  }

  protected override sync(): void {
    const slot = this.query<HTMLSlotElement>('slot');
    const target = slot.assignedElements({ flatten: true }).find((element): element is HTMLElement => element instanceof HTMLElement)
      ?? this.query<HTMLButtonElement>('.trigger');
    if (target !== this.target) {
      this.restoreTarget();
      this.target = target;
      this.originalDescription = target.getAttribute('aria-describedby');
      this.originalLabel = target.getAttribute('aria-label');
    }
    const tooltip = this.query<HTMLElement>('.tooltip');
    const text = this.getAttribute('text') || '';
    tooltip.id = this.descriptionId;
    tooltip.textContent = text;
    tooltip.hidden = !this.visible || !text;
    let id = this.descriptionId;
    if (target.getRootNode() !== this.root) {
      // ID references cannot cross a shadow boundary. Slotted targets need a same-root description.
      if (!this.lightDescription) {
        this.lightDescription = document.createElement('span');
        this.lightDescription.slot = 'koma-a11y-description';
        this.lightDescription.hidden = true;
        this.lightDescription.id = `${this.descriptionId}-text`;
        this.append(this.lightDescription);
      }
      this.lightDescription.textContent = text;
      id = this.lightDescription.id;
    }
    const descriptions = this.originalDescription?.split(/\s+/).filter(Boolean) ?? [];
    if (text) descriptions.push(id);
    if (descriptions.length) target.setAttribute('aria-describedby', [...new Set(descriptions)].join(' '));
    else target.removeAttribute('aria-describedby');
    const label = this.getAttribute('aria-label') || this.getAttribute('label') || this.originalLabel;
    if (label || target.getRootNode() === this.root) target.setAttribute('aria-label', label || '帮助');
    else target.removeAttribute('aria-label');
    if (!tooltip.hidden) {
      tooltip.removeAttribute('data-below');
      tooltip.style.marginLeft = '0px';
      const bounds = tooltip.getBoundingClientRect();
      if (bounds.top < 8) tooltip.setAttribute('data-below', '');
      const shift = bounds.left < 8 ? 8 - bounds.left : bounds.right > innerWidth - 8 ? innerWidth - 8 - bounds.right : 0;
      tooltip.style.marginLeft = `${shift}px`;
    }
  }

  private updateVisibility(): void {
    const next = !this.dismissed && (this.hovered || this.focused || this.tapped);
    const opening = next && !this.visible;
    this.visible = next;
    if (this.mounted) this.sync();
    if (opening && this.target && this.getAttribute('text')) feedback(this, 'pop', this.target);
  }

  private restoreTarget(): void {
    if (this.target) {
      if (this.originalDescription === null) this.target.removeAttribute('aria-describedby');
      else this.target.setAttribute('aria-describedby', this.originalDescription);
      if (this.originalLabel === null) this.target.removeAttribute('aria-label');
      else this.target.setAttribute('aria-label', this.originalLabel);
    }
    this.lightDescription?.remove();
    this.lightDescription = undefined;
    this.target = undefined;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.restoreTarget();
    this.visible = this.hovered = this.focused = this.tapped = this.dismissed = false;
  }
}

define('koma-tooltip', KomaTooltip);
