import { KomaElement, define } from '../core/element.js';
import { feedback } from '../core/motion.js';

let popoverSequence = 0;

interface TriggerState {
  element: HTMLElement;
  expanded: string | null;
  hasPopup: string | null;
  controls: string | null;
  controlElements: Element[] | null;
}

export class KomaPopover extends KomaElement {
  static observedAttributes = ['open', 'label', 'aria-label', 'size'];
  private readonly surfaceId = `koma-popover-${++popoverSequence}`;
  private visible = false;
  private reflecting = false;
  private trigger?: TriggerState;
  private positionListeners?: AbortController;
  private resizeObserver?: ResizeObserver;

  protected override styles = `
    :host { display: inline-block; }
    .trigger { min-height: var(--_height); padding: 9px 14px; border: 1.5px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); font-weight: 650; cursor: pointer; }
    .trigger:hover { background: var(--_accent); color: var(--_on-accent); }
    .surface { position: fixed; inset: auto; margin: 0; width: max-content; max-width: calc(100vw - 24px); max-height: calc(100dvh - 24px); padding: 14px; overflow: auto; overscroll-behavior: contain; border: 1.5px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 3px 3px 0 var(--_accent); }
    .surface::backdrop { background: transparent; }
    ::slotted([slot="trigger"]) { cursor: pointer; }
  `;

  protected override render(): string {
    return `<slot name="trigger"><button class="trigger" part="trigger" type="button" aria-controls="${this.surfaceId}">更多</button></slot><div id="${this.surfaceId}" class="surface" part="surface" role="dialog" popover="auto" tabindex="-1"><slot></slot></div>`;
  }

  protected override bind(): void {
    const surface = this.query('.surface');
    this.listen(this.query('slot[name="trigger"]'), 'slotchange', () => this.sync());
    this.listen(this, 'click', event => {
      const target = this.trigger?.element;
      if (!target || !event.composedPath().includes(target) || event.defaultPrevented) return;
      if (target.matches(':disabled') || target.getAttribute('aria-disabled') === 'true') return;
      event.preventDefault();
      const keyboard = event instanceof MouseEvent && event.detail === 0;
      this.toggle();
      if (this.visible) {
        feedback(this, 'pop', target);
        if (keyboard) this.focusContent();
      }
    });
    this.listen(surface, 'toggle', () => this.commitVisibility());
    this.listen(document, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      if (keyboard.key !== 'Escape' || !this.visible || keyboard.defaultPrevented) return;
      // Wait until after the native Escape default action; a microtask runs too early.
      const target = this.trigger?.element;
      requestAnimationFrame(() => {
        if (!keyboard.defaultPrevented && this.isConnected && !surface.matches(':popover-open') && target?.isConnected && this.trigger?.element === target) target.focus();
      });
    });
  }

  protected override sync(): void {
    const surface = this.query('.surface');
    this.label(surface, '更多操作');
    this.updateTrigger();
    if (this.reflecting || !this.isConnected) return;
    const desired = this.hasAttribute('open');
    if (desired && !surface.matches(':popover-open')) surface.showPopover();
    else if (!desired && surface.matches(':popover-open')) surface.hidePopover();
    this.commitVisibility();
  }

  private updateTrigger(): void {
    const slot = this.query<HTMLSlotElement>('slot[name="trigger"]');
    const assigned = slot.assignedElements({ flatten: true }).find((element): element is HTMLElement => element instanceof HTMLElement);
    const element = assigned || this.query<HTMLButtonElement>('.trigger');
    if (this.trigger?.element !== element) {
      this.restoreTrigger();
      this.trigger = {
        element,
        expanded: element.getAttribute('aria-expanded'),
        hasPopup: element.getAttribute('aria-haspopup'),
        controls: element.getAttribute('aria-controls'),
        controlElements: element.ariaControlsElements ? [...element.ariaControlsElements] : null,
      };
      if (this.visible) { this.resizeObserver?.disconnect(); this.observeSize(); }
    }
    element.setAttribute('aria-haspopup', 'dialog');
    element.setAttribute('aria-expanded', String(this.visible));
    // A slotted trigger can reference the host, not a descendant of its shadow root.
    element.ariaControlsElements = [assigned ? this : this.query('.surface')];
    if (!assigned) element.textContent = this.getAttribute('label') || '更多';
  }

  private restoreTrigger(): void {
    const state = this.trigger;
    if (!state) return;
    if (state.expanded === null) state.element.removeAttribute('aria-expanded');
    else state.element.setAttribute('aria-expanded', state.expanded);
    if (state.hasPopup === null) state.element.removeAttribute('aria-haspopup');
    else state.element.setAttribute('aria-haspopup', state.hasPopup);
    state.element.ariaControlsElements = state.controlElements;
    if (state.controls === null) state.element.removeAttribute('aria-controls');
    else state.element.setAttribute('aria-controls', state.controls);
    this.trigger = undefined;
  }


  private commitVisibility(): void {
    const next = this.query('.surface').matches(':popover-open');
    const changed = next !== this.visible;
    this.visible = next;
    this.reflecting = true;
    this.toggleAttribute('open', next);
    this.reflecting = false;
    this.trigger?.element.setAttribute('aria-expanded', String(next));
    if (next) {
      this.position();
      if (!this.positionListeners) this.trackPosition();
    } else {
      this.stopTracking();
    }
    if (changed) this.emit('toggle', { open: next });
  }

  private position(): void {
    if (!this.visible || !this.trigger) return;
    const surface = this.query('.surface');
    const viewport = window.visualViewport;
    const leftEdge = (viewport?.offsetLeft || 0) + 12;
    const topEdge = (viewport?.offsetTop || 0) + 12;
    const rightEdge = leftEdge + (viewport?.width || window.innerWidth) - 24;
    const bottomEdge = topEdge + (viewport?.height || window.innerHeight) - 24;
    const trigger = this.trigger.element.getBoundingClientRect();
    surface.style.maxWidth = `${Math.max(0, rightEdge - leftEdge)}px`;
    surface.style.maxHeight = `${Math.max(0, bottomEdge - topEdge)}px`;
    const bounds = surface.getBoundingClientRect();
    const below = bottomEdge - trigger.bottom - 8;
    const above = trigger.top - topEdge - 8;
    const flip = bounds.height > below && above > below;
    const available = Math.max(0, flip ? above : below);
    surface.style.maxHeight = `${available}px`;
    const height = Math.min(bounds.height, available);
    const left = Math.max(leftEdge, Math.min(trigger.left, rightEdge - bounds.width));
    const top = Math.max(topEdge, Math.min(flip ? trigger.top - height - 8 : trigger.bottom + 8, bottomEdge - height));
    surface.style.left = `${left}px`;
    surface.style.top = `${top}px`;
  }

  private trackPosition(): void {
    const controller = new AbortController();
    this.positionListeners = controller;
    const options = { signal: controller.signal, passive: true };
    window.addEventListener('resize', () => this.position(), options);
    window.addEventListener('scroll', () => this.position(), { ...options, capture: true });
    window.visualViewport?.addEventListener('resize', () => this.position(), options);
    window.visualViewport?.addEventListener('scroll', () => this.position(), options);
    this.observeSize();
  }

  private observeSize(): void {
    this.resizeObserver = new ResizeObserver(() => this.position());
    this.resizeObserver.observe(this.query('.surface'));
    if (this.trigger) this.resizeObserver.observe(this.trigger.element);
  }

  private stopTracking(): void {
    this.positionListeners?.abort();
    this.positionListeners = undefined;
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
  }

  private focusContent(): void {
    const selector = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
    const slot = this.query<HTMLSlotElement>('.surface slot');
    for (const element of slot.assignedElements({ flatten: true })) {
      const candidates = [element, ...element.querySelectorAll<HTMLElement>(selector)];
      const focusable = candidates.find((candidate): candidate is HTMLElement => candidate instanceof HTMLElement && candidate.matches(selector) && !candidate.closest('[hidden], [inert]') && candidate.getClientRects().length > 0);
      if (focusable) { focusable.focus(); return; }
    }
    this.query('.surface').focus();
  }

  get open(): boolean { return this.hasAttribute('open'); }
  set open(value: boolean) { this.toggleAttribute('open', Boolean(value)); }
  show(): void { this.open = true; }
  hide(): void { this.open = false; }
  toggle(): void { this.open = !this.open; }

  override disconnectedCallback(): void {
    const surface = this.mounted ? this.query('.surface') : undefined;
    super.disconnectedCallback();
    if (surface?.matches(':popover-open')) surface.hidePopover();
    this.stopTracking();
    this.visible = false;
    this.removeAttribute('open');
    this.restoreTrigger();
  }
}

define('koma-popover', KomaPopover);
