import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

let popoverSequence = 0;

interface TriggerState {
  element: HTMLElement;
  expanded: string | null;
  hasPopup: string | null;
  controls: string | null;
  controlElements: Element[] | null;
}

export class KomaPopover extends KomaElement {
  static observedAttributes = ['open', 'label', 'aria-label', 'size', 'motion', 'disabled'];
  private readonly surfaceId = `koma-popover-${++popoverSequence}`;
  private visible = false;
  private reflecting = false;
  private trigger?: TriggerState;
  private positionListeners?: AbortController;
  private resizeObserver?: ResizeObserver;
  private escapeFrame = 0;
  private openingVersion = 0;
  private triggerObserver?: MutationObserver;

  protected override styles = `
    :host { display: inline-block; }
    .trigger { min-height: var(--_height); padding: 9px 14px; border: 1.5px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); font-weight: 650; cursor: pointer; }
    .trigger:hover { background: var(--_accent); color: var(--_on-accent); }
    .surface { position: fixed; inset: auto; margin: 0; width: max-content; max-width: calc(100vw - 24px); max-height: calc(100dvh - 24px); padding: 16px 14px 14px; overflow: auto; overscroll-behavior: contain; border: 1.5px solid var(--_ink); border-radius: 5px var(--_radius) var(--_radius) var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 3px 3px 0 var(--_accent), 0 8px 24px rgb(0 0 0 / .09); }
    .surface::before { content: ''; position: absolute; pointer-events: none; top: 4px; left: 7px; right: 7px; height: 2px; background: linear-gradient(90deg, var(--_accent) 0 24px, var(--_line) 24px 100%); }
    .surface[data-above] { border-radius: var(--_radius) var(--_radius) var(--_radius) 5px; }
    .surface[data-above]::before { top: auto; bottom: 4px; }
    .surface::backdrop { background: transparent; }
    ::slotted([slot="trigger"]) { cursor: pointer; }
  `;

  protected override render(): string {
    return `<slot name="trigger"><button class="trigger" part="trigger" type="button" aria-controls="${this.surfaceId}">更多</button></slot><div id="${this.surfaceId}" class="surface" part="surface" role="dialog" popover="auto" tabindex="-1">${this.renderSurface()}</div>`;
  }

  protected renderSurface(): string { return '<slot></slot>'; }

  protected override bind(): void {
    const surface = this.query('.surface');
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(surface, 'beforetoggle', event => {
      if ((event as ToggleEvent).newState === 'closed') cancelMotion(this.root);
    });
    this.listen(this.query('slot[name="trigger"]'), 'slotchange', () => this.sync());
    this.listen(this, 'click', event => {
      const target = this.trigger?.element;
      if (!target || this.disabled || !event.composedPath().includes(target) || event.defaultPrevented) return;
      if (target.matches(':disabled') || target.getAttribute('aria-disabled') === 'true') return;
      event.preventDefault();
      const keyboard = event instanceof MouseEvent && event.detail === 0;
      this.toggle();
      if (this.visible) {
        if (keyboard) this.focusContent();
      }
    });
    this.listen(surface, 'toggle', () => this.commitVisibility());
    this.listen(document, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      if (keyboard.key !== 'Escape' || !this.visible || keyboard.defaultPrevented) return;
      // Wait until after the native Escape default action; a microtask runs too early.
      const target = this.trigger?.element;
      const version = this.openingVersion;
      cancelAnimationFrame(this.escapeFrame);
      this.escapeFrame = requestAnimationFrame(() => {
        this.escapeFrame = 0;
        if (!keyboard.defaultPrevented && this.isConnected && version === this.openingVersion && !surface.matches(':popover-open') && target?.isConnected && this.trigger?.element === target) target.focus();
      });
    });
  }

  protected override sync(): void {
    const surface = this.query('.surface');
    this.applyAriaLabel(surface, '更多操作');
    this.updateTrigger();
    if (this.reflecting || !this.isConnected) return;
    const desired = this.hasAttribute('open');
    if (desired && !surface.matches(':popover-open')) surface.showPopover();
    else if (!desired && surface.matches(':popover-open')) surface.hidePopover();
    this.commitVisibility();
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    if (this.mounted) cancelMotion(this.root);
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  private updateTrigger(): void {
    const slot = this.query<HTMLSlotElement>('slot[name="trigger"]');
    const fallback = this.query<HTMLButtonElement>('.trigger');
    const assigned = slot.assignedElements({ flatten: true }).find((element): element is HTMLElement => element instanceof HTMLElement && element !== fallback);
    const element = assigned || fallback;
    if (this.trigger?.element !== element) {
      this.restoreTrigger();
      this.trigger = {
        element,
        expanded: element.getAttribute('aria-expanded'),
        hasPopup: element.getAttribute('aria-haspopup'),
        controls: element.getAttribute('aria-controls'),
        controlElements: element.ariaControlsElements ? [...element.ariaControlsElements] : null,
      };
      this.triggerObserver = new MutationObserver(() => cancelMotion(this.root));
      this.triggerObserver.observe(element, { attributes: true, attributeFilter: ['disabled', 'aria-disabled'] });
      if (this.visible) { this.resizeObserver?.disconnect(); this.observeSize(); }
    }
    element.setAttribute('aria-haspopup', 'dialog');
    element.setAttribute('aria-expanded', String(this.visible));
    // A slotted trigger can reference the host, not a descendant of its shadow root.
    element.ariaControlsElements = [assigned ? this : this.query('.surface')];
    if (!assigned) element.textContent = this.getAttribute('label') || '更多';
  }

  private restoreTrigger(): void {
    this.triggerObserver?.disconnect();
    this.triggerObserver = undefined;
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
      if (changed) {
        this.openingVersion++;
        cancelAnimationFrame(this.escapeFrame);
        this.escapeFrame = 0;
        const target = this.trigger?.element;
        if (!this.disabled && !target?.matches(':disabled') && !target?.hasAttribute('disabled') && target?.getAttribute('aria-disabled') !== 'true' && navigator.userActivation.isActive) this.present();
      }
    } else {
      cancelMotion(this.root);
      this.stopTracking();
    }
    if (changed) this.emit('toggle', { open: next });
  }

  protected present(): void {
    const surface = this.query('.surface');
    const above = surface.hasAttribute('data-above');
    const full = richMotion(this);
    const anchor = surface.style.getPropertyValue('--_fold-anchor');
    const fold = above
      ? `polygon(0 58%, ${anchor} 70%, 100% 58%, 100% 100%, 0 100%)`
      : `polygon(0 0, 100% 0, 100% 42%, ${anchor} 30%, 0 42%)`;
    animateMotion(this, surface, full ? [
      { clipPath: fold, opacity: .86, boxShadow: '1px 1px 0 var(--_accent), 0 2px 8px rgb(0 0 0 / .06)' },
      { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 100%, 0 100%)', opacity: 1, boxShadow: '4px 4px 0 var(--_accent), 0 8px 24px rgb(0 0 0 / .09)', offset: .78 },
      { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 100%, 0 100%)', opacity: 1, boxShadow: '3px 3px 0 var(--_accent), 0 8px 24px rgb(0 0 0 / .09)' },
    ] : [{ opacity: .85 }, { opacity: 1 }], { duration: full ? 250 : 120, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }

  private position(): void {
    if (!this.visible || !this.trigger) return;
    const surface = this.query('.surface');
    const scrollTop = surface.scrollTop;
    const scrollLeft = surface.scrollLeft;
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
    surface.toggleAttribute('data-above', flip);
    const anchor = Math.max(0, Math.min(bounds.width, trigger.left + trigger.width / 2 - left));
    surface.style.setProperty('--_fold-anchor', `${anchor}px`);
    surface.style.transformOrigin = `${anchor}px ${flip ? '100%' : '0'}`;
    if (surface.scrollTop !== scrollTop) surface.scrollTop = scrollTop;
    if (surface.scrollLeft !== scrollLeft) surface.scrollLeft = scrollLeft;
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

  protected focusContent(): void {
    const selector = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
    const slot = this.query<HTMLSlotElement>('.surface slot');
    for (const element of slot.assignedElements({ flatten: true })) {
      const candidates = [element, ...element.querySelectorAll<HTMLElement>(selector)];
      const focusable = candidates.find((candidate): candidate is HTMLElement => candidate instanceof HTMLElement && candidate.matches(selector) && !candidate.closest('[hidden], [inert]') && candidate.getClientRects().length > 0);
      if (focusable) { focusable.focus(); return; }
    }
    this.query('.surface').focus();
  }

  protected focusTrigger(): void { this.trigger?.element.focus(); }

  get open(): boolean { return this.hasAttribute('open'); }
  set open(value: boolean) { this.toggleAttribute('open', Boolean(value)); }
  show(): void { this.open = true; }
  hide(): void { this.open = false; }
  toggle(): void { this.open = !this.open; }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    cancelAnimationFrame(this.escapeFrame);
    this.escapeFrame = 0;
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
