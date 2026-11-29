import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export interface KomaMenuSelectDetail {
  value: string;
  item: HTMLButtonElement | HTMLAnchorElement;
  originalEvent: MouseEvent;
}

type MenuItem = HTMLButtonElement | HTMLAnchorElement;
type AttributeState = Map<string, string | null>;
const itemOwners = new WeakMap<HTMLElement, KomaMenu>();

/** A menu enhances its real buttons and links; it never clones or replaces them. */
export class KomaMenu extends KomaElement {
  static observedAttributes = ['disabled', 'label', 'aria-label', 'aria-disabled', 'size', 'motion'];
  private itemStates = new Map<HTMLElement, AttributeState>();
  private hostState?: AttributeState;
  private assigningAttribute = false;
  private menuObserver?: MutationObserver;
  private currentItem?: MenuItem;
  private menuItems: MenuItem[] = [];
  private guideItem?: MenuItem;
  private hoveredItem?: MenuItem;
  private guideTop = 0;
  private geometryObserver?: ResizeObserver;
  private dropdownObserver?: MutationObserver;
  private dropdown?: HTMLElement;

  protected override styles = `
    :host { display: block; min-inline-size: min(12rem, 100%); }
    :host([disabled]) { opacity: 1; }
    .items { position: relative; display: flex; flex-direction: column; gap: 2px; max-block-size: calc(100dvh - 24px); overflow: auto; overscroll-behavior: contain; padding: 6px; border: var(--_menu-border, 1px solid var(--_ink)); border-radius: 4px var(--_radius) 5px var(--_radius); background: var(--_paper); box-shadow: var(--_menu-shadow, 2px 2px 0 var(--_line)); scrollbar-width: thin; scrollbar-color: var(--_line) transparent; }
    ::slotted(button), ::slotted(a[href]) { display: flex; align-items: center; gap: 10px; flex-shrink: 0; inline-size: 100%; min-block-size: calc(var(--_height) - 2px); box-sizing: border-box; margin: 0; padding: 9px 13px 9px 32px; border: 1px solid transparent; border-radius: 3px max(4px, calc(var(--_radius) - 5px)) 3px 5px; background: transparent; color: var(--_ink); font: inherit; font-weight: 550; line-height: 1.4; text-align: start; text-decoration: none; overflow-wrap: anywhere; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    ::slotted(button:hover), ::slotted(a[href]:hover) { background: color-mix(in srgb, var(--_accent) 24%, var(--_paper)); }
    ::slotted(button:focus-visible), ::slotted(a[href]:focus-visible) { outline: 1px solid var(--_ink); outline-offset: -2px; background: var(--_accent); color: var(--_on-accent); }
    ::slotted(button:disabled), ::slotted(button[aria-disabled="true"]), ::slotted(a[href][aria-disabled="true"]), :host([aria-disabled="true"]) ::slotted(button), :host([aria-disabled="true"]) ::slotted(a[href]) { color: var(--_muted); background: transparent; outline: none; opacity: .55; cursor: not-allowed; }
    ::slotted(hr), ::slotted([role="separator"]) { flex-shrink: 0; inline-size: auto; block-size: 1px; min-block-size: 1px; margin: 6px 10px 6px 31px; padding: 0; border: 0; border-radius: 0; background: repeating-linear-gradient(90deg, var(--_line) 0 5px, transparent 5px 8px); cursor: default; }
    ::slotted([hidden]) { display: none !important; }
    .guide { position: absolute; z-index: 1; inset-inline: 6px; top: 0; pointer-events: none; color: var(--_ink); }
    .marker { position: absolute; inset-inline-start: 5px; top: 50%; width: 17px; height: 26px; transform: translateY(-50%); background: var(--_accent); color: var(--_on-accent); clip-path: polygon(0 0, 100% 0, 100% 78%, 72% 100%, 0 100%); }
    .marker svg { display: block; width: 100%; height: 100%; }
    .guide-stroke { fill: none; stroke: currentColor; stroke-width: 1.35; stroke-linecap: square; stroke-linejoin: miter; stroke-dasharray: 1; stroke-dashoffset: 0; }
    .press-rule { position: absolute; inset-inline: 32px 12px; bottom: 5px; height: 1px; background: currentColor; opacity: 0; }
  `;

  protected override render(): string {
    return '<div class="items" part="items"><slot></slot><span class="guide" aria-hidden="true" hidden><span class="marker"><svg viewBox="0 0 17 26" focusable="false"><path class="guide-stroke" pathLength="1" d="M10 4H4v18h6M7 13h6m-3-3 3 3-3 3"/></svg></span><span class="press-rule"></span></span></div>';
  }

  protected override bind(): void {
    this.menuObserver?.disconnect();
    this.dropdownObserver?.disconnect();
    this.geometryObserver?.disconnect();
    this.disabledClickCleanup?.();
    this.stopMotion();
    this.hostState ??= new Map(['role', 'aria-orientation', 'aria-disabled', 'aria-label'].map(name => [name, this.getAttribute(name)]));
    this.menuObserver = new MutationObserver(() => {
      this.stopMotion();
      this.refresh();
    });
    this.dropdown = this.closest<HTMLElement>('koma-dropdown') ?? undefined;
    this.dropdownObserver = new MutationObserver(records => {
      if (this.dropdown?.hasAttribute('open') && records.every(record => record.target === this.dropdown && record.attributeName === 'open')) return;
      this.stopMotion();
      this.refresh();
      this.updateGuide(this.menuItems.find(item => item === document.activeElement));
    });
    if (this.dropdown) this.dropdownObserver.observe(this.dropdown, { attributes: true, attributeFilter: ['motion', 'disabled', 'aria-disabled', 'open'] });
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor instanceof HTMLFieldSetElement) this.dropdownObserver.observe(ancestor, { attributes: true, attributeFilter: ['disabled'] });
    }
    this.geometryObserver = new ResizeObserver(() => this.updateGuide(this.guideItem));
    this.geometryObserver.observe(this.query('.items'));
    this.listen(document, 'koma:motionchange', () => this.stopMotion());
    this.listen(this.query('slot'), 'slotchange', () => this.refresh());
    this.listen(this, 'focusin', event => {
      const item = this.eventItem(event);
      if (!item || !this.available(item)) return;
      this.currentItem = item;
      this.refresh();
      this.updateGuide(item, navigator.userActivation.isActive);
    });
    this.listen(this, 'focusout', event => {
      if (this.menuItems.includes((event as FocusEvent).relatedTarget as MenuItem)) return;
      this.updateGuide(this.hoveredItem);
    });
    this.listen(this, 'pointerover', event => {
      if ((event as PointerEvent).pointerType === 'touch') return;
      const item = this.eventItem(event);
      if (this.hoveredItem === item) return;
      this.hoveredItem = item && this.available(item) ? item : undefined;
      this.updateGuide(this.hoveredItem ?? this.menuItems.find(candidate => candidate === document.activeElement), true);
    });
    this.listen(this, 'pointerleave', () => {
      this.hoveredItem = undefined;
      this.updateGuide(this.menuItems.find(item => item === document.activeElement));
    });
    this.listen(this, 'pointerdown', event => {
      const pointer = event as PointerEvent;
      if (pointer.button !== 0 || !pointer.isPrimary || pointer.defaultPrevented) return;
      this.press(this.eventItem(event));
    });
    this.listen(this, 'pointercancel', () => this.stopMotion());
    this.listen(window, 'blur', () => this.stopMotion());
    this.listen(this, 'keydown', event => this.onKeydown(event as KeyboardEvent));
    this.listen(this, 'click', event => {
      const item = this.eventItem(event);
      if (!item || event.defaultPrevented || !this.available(item)) return;
      const click = event as MouseEvent;
      const detail: KomaMenuSelectDetail = {
        value: item.getAttribute('data-value') ?? item.getAttribute('value') ?? '',
        item,
        originalEvent: click,
      };
      const accepted = this.dispatchEvent(new CustomEvent<KomaMenuSelectDetail>('select', {
        bubbles: true, composed: true, cancelable: true, detail,
      }));
      // Cancelling selection also cancels native link navigation / button default actions.
      if (!accepted) click.preventDefault();
    });
    const blockDisabled = (event: Event): void => {
      const item = this.eventItem(event);
      if (!item || this.available(item)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    this.addEventListener('click', blockDisabled, true);
    this.disabledClickCleanup = () => this.removeEventListener('click', blockDisabled, true);
  }

  private disabledClickCleanup?: () => void;

  protected override sync(): void {
    if (!this.isConnected || !this.hostState || this.assigningAttribute) return;
    this.stopMotion();
    this.refresh();
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    if (!this.assigningAttribute && this.hostState && (name === 'aria-label' || name === 'aria-disabled')) this.hostState.set(name, newValue ?? null);
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  private restore(element: HTMLElement, state: AttributeState): void {
    for (const [name, value] of state) {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    }
  }

  private releaseItem(element: HTMLElement): void {
    const state = this.itemStates.get(element);
    if (!state) return;
    if (this.guideItem === element) this.updateGuide();
    if (this.hoveredItem === element) this.hoveredItem = undefined;
    this.restore(element, state);
    this.itemStates.delete(element);
    itemOwners.delete(element);
  }

  private assign(element: HTMLElement, name: string, value: string | null): void {
    if (element.getAttribute(name) === value) return;
    this.assigningAttribute = true;
    try {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    } finally {
      this.assigningAttribute = false;
    }
  }

  private refresh(): void {
    if (!this.isConnected || !this.hostState) return;
    this.menuObserver?.disconnect();
    this.assign(this, 'role', 'menu');
    this.assign(this, 'aria-orientation', 'vertical');
    this.assign(this, 'aria-disabled', this.disabled ? 'true' : this.hostState.get('aria-disabled') ?? null);
    if (this.hasAttribute('label') && !this.hostState.get('aria-label')) this.assign(this, 'aria-label', this.getAttribute('label'));
    else if (!this.hasAttribute('label') && !this.hostState.get('aria-label')) this.assign(this, 'aria-label', null);

    const elements = [...this.querySelectorAll<HTMLElement>('button, a[href], hr, [role="separator"]')]
      .filter(element => element.closest('koma-menu') === this);
    const retained = new Set(elements);
    for (const element of this.itemStates.keys()) {
      if (retained.has(element)) continue;
      this.releaseItem(element);
    }
    this.menuItems = [];
    for (const element of elements) {
      const separator = element instanceof HTMLHRElement || element.getAttribute('role') === 'separator';
      if (!this.itemStates.has(element)) {
        itemOwners.get(element)?.releaseItem(element);
        this.itemStates.set(element, new Map(['role', 'tabindex'].map(name => [name, element.getAttribute(name)])));
        itemOwners.set(element, this);
      }
      this.assign(element, 'role', separator ? 'separator' : 'menuitem');
      if (separator) this.assign(element, 'tabindex', null);
      if (!separator && (element instanceof HTMLButtonElement || element instanceof HTMLAnchorElement)) this.menuItems.push(element);
    }
    const enabled = this.menuItems.filter(item => this.available(item));
    if (!this.currentItem || !enabled.includes(this.currentItem)) this.currentItem = enabled[0];
    for (const item of this.menuItems) this.assign(item, 'tabindex', item === this.currentItem ? '0' : '-1');
    if (this.guideItem) this.updateGuide(this.menuItems.includes(this.guideItem) ? this.guideItem : undefined);
    this.menuObserver?.observe(this, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['disabled', 'aria-disabled', 'hidden', 'inert', 'href', 'role', 'tabindex'],
    });
  }

  private available(item: MenuItem): boolean {
    return !this.disabled && this.getAttribute('aria-disabled') !== 'true'
      && !this.dropdown?.matches('[disabled], [aria-disabled="true"]')
      && !item.matches(':disabled') && item.getAttribute('aria-disabled') !== 'true'
      && !item.closest('[hidden], [inert]') && item.getClientRects().length > 0
      && getComputedStyle(item).visibility === 'visible';
  }

  private eventItem(event: Event): MenuItem | undefined {
    return event.composedPath().find((entry): entry is MenuItem =>
      (entry instanceof HTMLButtonElement || entry instanceof HTMLAnchorElement)
      && this.menuItems.includes(entry));
  }

  private onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const item = this.eventItem(event);
    if (!item) return;
    const navigation = ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key);
    if (!this.available(item)) {
      if (navigation || event.key === 'Enter' || event.key === ' ') event.preventDefault();
      return;
    }
    if (navigation) {
      event.preventDefault();
      this.refresh();
      const enabled = this.menuItems.filter(candidate => this.available(candidate));
      const index = enabled.indexOf(item);
      const next = event.key === 'Home' ? enabled[0] : event.key === 'End' ? enabled.at(-1)
        : enabled[(index + (event.key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length];
      this.focusItem(next);
    } else if (event.key === ' ' && item instanceof HTMLAnchorElement) {
      // Buttons keep their native Enter / Space clicks. Links only need Space added.
      event.preventDefault();
      if (!event.repeat) {
        this.press(item);
        item.click();
      }
    } else if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
      this.press(item);
    }
  }

  private focusItem(item?: MenuItem): void {
    if (!item) return;
    this.currentItem = item;
    this.refresh();
    item.focus();
  }

  focusFirst(): void {
    this.refresh();
    this.focusItem(this.menuItems.find(item => this.available(item)));
  }

  focusLast(): void {
    this.refresh();
    this.focusItem(this.menuItems.filter(item => this.available(item)).at(-1));
  }

  private stopMotion(): void { cancelMotion(this.root); }

  private updateGuide(item?: MenuItem, animate = false): void {
    const guide = this.query('.guide');
    if (!item || !this.available(item) || (this.dropdown && !this.dropdown.hasAttribute('open'))) {
      this.stopMotion();
      guide.hidden = true;
      this.guideItem = undefined;
      return;
    }
    const items = this.query('.items');
    const bounds = item.getBoundingClientRect();
    const top = bounds.top - items.getBoundingClientRect().top - items.clientTop + items.scrollTop;
    const previousTop = this.guideTop;
    const previousItem = this.guideItem;
    const wasHidden = guide.hidden;
    this.guideItem = item;
    this.guideTop = top;
    guide.hidden = false;
    guide.style.height = `${bounds.height}px`;
    guide.style.transform = `translateY(${top}px)`;
    if (!animate || previousItem === item || !motionEnabled(this) || this.dropdown?.getAttribute('motion') === 'off') return;
    const full = richMotion(this) && this.dropdown?.getAttribute('motion') !== 'subtle';
    animateMotion(this, guide, full && !wasHidden ? [
      { transform: `translateY(${previousTop}px)`, opacity: .65 },
      { transform: `translateY(${top}px)`, opacity: 1 },
    ] : [{ opacity: .35 }, { opacity: 1 }], { duration: full ? 155 : 90, easing: 'cubic-bezier(.2,.75,.25,1)' });
    if (full) animateMotion(this, this.query('.guide-stroke'), [
      { strokeDashoffset: '1' }, { strokeDashoffset: '0' },
    ], { duration: 180, easing: 'ease-out' });
  }

  private press(item?: MenuItem): void {
    if (!item || !this.available(item)) return;
    this.updateGuide(item);
    if (!motionEnabled(this) || this.dropdown?.getAttribute('motion') === 'off') return;
    const full = richMotion(this) && this.dropdown?.getAttribute('motion') !== 'subtle';
    animateMotion(this, this.query('.press-rule'), full ? [
      { clipPath: 'inset(0 100% 0 0)', opacity: 1 },
      { clipPath: 'inset(0 0 0 0)', opacity: 1, offset: .55 },
      { clipPath: 'inset(0 0 0 100%)', opacity: 0 },
    ] : [{ opacity: .65 }, { opacity: 0 }], { duration: full ? 220 : 100, easing: 'cubic-bezier(.2,.7,.25,1)' });
  }

  override disconnectedCallback(): void {
    // A native move queues disconnect/connect after reattachment. Restoring attributes
    // here can reenter connect before teardown finishes; bind renews observers instead.
    if (this.isConnected) return;
    this.menuObserver?.disconnect();
    this.menuObserver = undefined;
    this.geometryObserver?.disconnect();
    this.geometryObserver = undefined;
    this.dropdownObserver?.disconnect();
    this.dropdownObserver = undefined;
    this.dropdown = undefined;
    this.stopMotion();
    this.updateGuide();
    this.hoveredItem = undefined;
    this.disabledClickCleanup?.();
    this.disabledClickCleanup = undefined;
    super.disconnectedCallback();
    for (const element of this.itemStates.keys()) this.releaseItem(element);
    if (this.hostState) this.restore(this, this.hostState);
    this.hostState = undefined;
    this.menuItems = [];
    this.currentItem = undefined;
  }
}

define('koma-menu', KomaMenu);
