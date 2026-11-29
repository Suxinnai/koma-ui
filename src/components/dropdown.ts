import { define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';
import { KomaMenu, type KomaMenuSelectDetail } from './menu.js';
import { KomaPopover } from './popover.js';

/** A menu-button interaction on the same native top-layer surface as Popover. */
export class KomaDropdown extends KomaPopover {
  private dropdownEvents?: AbortController;
  private disabledTrigger?: { element: HTMLElement; ariaDisabled: string | null };

  constructor() {
    super();
    this.styles += `
      .trigger, ::slotted(button[slot="trigger"]), ::slotted(a[slot="trigger"]) { display: inline-flex; align-items: center; justify-content: center; gap: 10px; box-sizing: border-box; min-block-size: var(--_height); max-inline-size: 100%; margin: 0; padding: 9px 16px; border: 1px solid var(--_ink); border-radius: 4px var(--_radius) 4px var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 2px 2px 0 var(--_ink); font: inherit; font-weight: 650; line-height: 1.4; text-align: start; text-decoration: none; overflow-wrap: anywhere; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
      .trigger:hover, ::slotted(button[slot="trigger"]:hover), ::slotted(a[slot="trigger"]:hover), :host([open]) .trigger:not(:disabled):not([aria-disabled="true"]), :host([open]) ::slotted(button[slot="trigger"]:not(:disabled):not([aria-disabled="true"])), :host([open]) ::slotted(a[slot="trigger"]:not([aria-disabled="true"])) { background: var(--_accent); color: var(--_on-accent); }
      .trigger:active, ::slotted(button[slot="trigger"]:active), ::slotted(a[slot="trigger"]:active) { box-shadow: 1px 1px 0 var(--_ink); }
      .trigger:focus-visible, ::slotted(button[slot="trigger"]:focus-visible), ::slotted(a[slot="trigger"]:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 4px; }
      .trigger:disabled, .trigger[aria-disabled="true"], ::slotted(button[slot="trigger"]:disabled), ::slotted(button[slot="trigger"][aria-disabled="true"]), ::slotted(a[slot="trigger"][aria-disabled="true"]) { background: var(--_paper); color: var(--_muted); box-shadow: none; cursor: not-allowed; }
      .surface { padding: 12px 5px 5px; min-inline-size: min(12rem, calc(100vw - 24px)); border: 1px solid var(--_ink); border-radius: 3px var(--_radius) 5px var(--_radius); box-shadow: 3px 3px 0 var(--_ink), 5px 5px 0 var(--_accent); }
      .surface::before { display: none; }
      .surface[data-above] { padding: 5px 5px 12px; border-radius: var(--_radius) 5px var(--_radius) 3px; }
      .ink-edge { position: absolute; top: 3px; inset-inline: 10px; height: 5px; pointer-events: none; color: var(--_ink); }
      .ink-edge svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .edge-stroke { fill: none; stroke: currentColor; stroke-width: 1; stroke-dasharray: 1; stroke-dashoffset: 0; vector-effect: non-scaling-stroke; }
      .surface[data-above] .ink-edge { top: auto; bottom: 3px; }
      ::slotted(koma-menu) { --_menu-border: 0; --_menu-shadow: none; max-inline-size: 100%; }
      :host([size="sm"]) ::slotted(koma-menu:not([size])) { --koma-control-height: 36px; --koma-font-size: 12px; }
      :host([size="lg"]) ::slotted(koma-menu:not([size])) { --koma-control-height: 52px; --koma-font-size: 16px; }
      @media (pointer: coarse) { :host([size="sm"]) ::slotted(koma-menu:not([size])) { --koma-control-height: 44px; } }
    `;
  }

  protected override renderSurface(): string {
    return '<span class="ink-edge" aria-hidden="true"><svg viewBox="0 0 120 5" preserveAspectRatio="none" focusable="false"><path class="edge-stroke" pathLength="1" d="M0 3h22l3-2h17l3 2h75"/></svg></span><slot></slot>';
  }

  protected override bind(): void {
    const triggerClicks = new WeakSet<Event>();
    const selections = new WeakSet<Event>();
    // Record cancellation before the base click handler consumes a trigger click.
    this.listen(this, 'click', event => {
      if (event.composedPath().includes(this.dropdownTrigger()) && !event.defaultPrevented && !this.triggerDisabled()) triggerClicks.add(event);
    });
    super.bind();
    this.listen(this.query('.surface'), 'beforetoggle', event => {
      if ((event as ToggleEvent).newState !== 'closed') return;
      const menu = this.dropdownMenu();
      if (menu?.shadowRoot) cancelMotion(menu.shadowRoot);
    });
    this.dropdownEvents = new AbortController();
    this.addEventListener('click', event => {
      if (!this.triggerDisabled()) return;
      const menu = this.dropdownMenu();
      if (!event.composedPath().includes(this.dropdownTrigger()) && (!menu || !event.composedPath().includes(menu))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true, signal: this.dropdownEvents.signal });
    this.listen(this, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      if (keyboard.defaultPrevented || keyboard.altKey || keyboard.ctrlKey || keyboard.metaKey) return;
      const menu = this.dropdownMenu();
      if (keyboard.key === 'Tab' && this.open && menu && keyboard.composedPath().includes(menu)) {
        this.hide();
        return;
      }
      if (!keyboard.composedPath().includes(this.dropdownTrigger())) return;
      if (keyboard.key !== 'ArrowDown' && keyboard.key !== 'ArrowUp') return;
      keyboard.preventDefault();
      if (this.triggerDisabled()) return;
      this.show();
      if (keyboard.key === 'ArrowUp') this.dropdownMenu()?.focusLast();
      else this.focusContent();
    });
    this.listen(this, 'select', event => {
      const menu = this.dropdownMenu();
      if (event.target !== menu) return;
      const detail = (event as CustomEvent<KomaMenuSelectDetail>).detail;
      if (detail?.originalEvent instanceof MouseEvent) selections.add(detail.originalEvent);
    });
    this.listen(this, 'click', event => {
      if (triggerClicks.has(event)) {
        if (this.open) this.focusContent();
        return;
      }
      if (!selections.delete(event) || event.defaultPrevented || !this.open) return;
      // The complete cancellable select dispatch has returned before its original
      // click bubbles here, so cancellation never closes or navigates a menu.
      this.hide();
      this.focusTrigger();
    });
    this.listen(this.query('.surface slot'), 'slotchange', () => {
      if (this.open) this.focusContent();
    });
  }

  protected override sync(): void {
    super.sync();
    const trigger = this.dropdownTrigger();
    trigger.setAttribute('aria-haspopup', 'menu');
    if (this.disabledTrigger && (this.disabledTrigger.element !== trigger || !this.disabled)) this.restoreDisabledTrigger();
    if (this.disabled) {
      this.disabledTrigger ??= { element: trigger, ariaDisabled: trigger.getAttribute('aria-disabled') };
      if (trigger.getAttribute('aria-disabled') !== 'true') trigger.setAttribute('aria-disabled', 'true');
    }
    const surface = this.query('.surface');
    surface.setAttribute('role', 'presentation');
    surface.removeAttribute('aria-label');
  }

  private dropdownTrigger(): HTMLElement {
    const assigned = this.query<HTMLSlotElement>('slot[name="trigger"]').assignedElements({ flatten: true });
    return assigned.find((element): element is HTMLElement => element instanceof HTMLElement) || this.query('.trigger');
  }

  private dropdownMenu(): KomaMenu | undefined {
    const assigned = this.query<HTMLSlotElement>('.surface slot').assignedElements({ flatten: true });
    for (const element of assigned) {
      if (element instanceof KomaMenu) return element;
      const menu = element.querySelector('koma-menu');
      if (menu instanceof KomaMenu) return menu;
    }
    return undefined;
  }

  private triggerDisabled(): boolean {
    const trigger = this.dropdownTrigger();
    return this.disabled || this.getAttribute('aria-disabled') === 'true' || trigger.matches(':disabled')
      || trigger.hasAttribute('disabled') || trigger.getAttribute('aria-disabled') === 'true';
  }

  protected override focusContent(): void {
    const menu = this.dropdownMenu();
    if (menu) menu.focusFirst();
    else super.focusContent();
  }

  protected override present(): void {
    const surface = this.query('.surface');
    const above = surface.hasAttribute('data-above');
    const full = richMotion(this);
    const anchor = surface.style.getPropertyValue('--_fold-anchor') || '38%';
    const crease = above
      ? `polygon(0 77%, ${anchor} 83%, 100% 73%, 100% 100%, 0 100%)`
      : `polygon(0 0, 100% 0, 100% 23%, ${anchor} 17%, 0 27%)`;
    animateMotion(this, surface, full ? [
      { clipPath: crease, opacity: .8, boxShadow: '0 0 0 var(--_ink), 1px 1px 0 var(--_accent)' },
      { clipPath: `polygon(0 0, 100% 0, 100% 100%, ${anchor} 100%, 0 100%)`, opacity: 1, boxShadow: '2px 2px 0 var(--_ink), 4px 4px 0 var(--_accent)', offset: .78 },
      { clipPath: `polygon(0 0, 100% 0, 100% 100%, ${anchor} 100%, 0 100%)`, opacity: 1, boxShadow: '3px 3px 0 var(--_ink), 5px 5px 0 var(--_accent)' },
    ] : [{ opacity: .8 }, { opacity: 1 }], { duration: full ? 210 : 100, easing: 'cubic-bezier(.2,.75,.25,1)' });
    if (full) animateMotion(this, this.query('.edge-stroke'), [
      { strokeDashoffset: '1', opacity: .5 }, { strokeDashoffset: '0', opacity: 1 },
    ], { duration: 170, delay: 35, easing: 'ease-out' });
  }

  private restoreDisabledTrigger(): void {
    const state = this.disabledTrigger;
    if (!state) return;
    if (state.ariaDisabled === null) state.element.removeAttribute('aria-disabled');
    else state.element.setAttribute('aria-disabled', state.ariaDisabled);
    this.disabledTrigger = undefined;
  }

  override disconnectedCallback(): void {
    this.dropdownEvents?.abort();
    this.dropdownEvents = undefined;
    this.restoreDisabledTrigger();
    super.disconnectedCallback();
  }
}

define('koma-dropdown', KomaDropdown);
