import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

let dialogSequence = 0;

export class KomaDialog extends KomaElement {
  static observedAttributes = ['open', 'heading', 'description', 'label', 'aria-label', 'motion', 'disabled'];

  private readonly headingId = `koma-dialog-heading-${++dialogSequence}`;
  private readonly descriptionId = `koma-dialog-description-${dialogSequence}`;
  private nativeOpen = false;
  private returnTarget?: HTMLElement;
  private returnValueState = '';

  protected override styles = `
    :host { display: block; }
    dialog { width: min(640px, calc(100vw - 24px)); max-width: calc(100vw - 24px); max-height: calc(100dvh - 24px); margin: auto; padding: 0; border: 1.5px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 4px 4px 0 var(--_accent), 0 18px 56px rgb(0 0 0 / .16); overflow: hidden; transform-origin: 50% 22%; }
    dialog::backdrop { background: rgb(20 28 22 / .46); backdrop-filter: blur(2px); }
    .surface { position: relative; display: flex; max-height: calc(100dvh - 24px); flex-direction: column; }
    .surface::before { content: ''; position: absolute; pointer-events: none; inset: 0 20px auto; height: 3px; background: linear-gradient(90deg, var(--_accent) 0 38px, var(--_line) 38px 100%); }
    .header { display: flex; align-items: start; gap: 12px; padding: 20px 20px 8px; }
    h2 { flex: 1; margin: 0; padding-top: 5px; font-size: 20px; line-height: 1.25; letter-spacing: -.025em; }
    .description { margin: 0; padding: 0 20px 12px; color: var(--_muted); }
    .body { min-height: 0; overflow: auto; padding: 8px 20px 20px; overscroll-behavior: contain; }
    .footer { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; padding: 14px 20px 18px; border-top: 1px solid var(--_line); background: linear-gradient(color-mix(in srgb, var(--_accent) 7%, transparent), transparent 14px); }
    .close { flex: none; min-width: 44px; min-height: 44px; border: 1px solid var(--_line); border-radius: 5px 8px 5px 8px; background: var(--_paper); font-size: 24px; line-height: 1; cursor: pointer; }
    .close:hover { border-color: var(--_ink); background: color-mix(in srgb, var(--_accent) 32%, var(--_paper)); box-shadow: 2px 2px 0 var(--_ink); }
    .close:active { box-shadow: inset 1px 1px 0 var(--_ink); }
    @media (max-width: 480px) {
      dialog { width: calc(100vw - 16px); max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); }
      .surface { max-height: calc(100dvh - 16px); }
      .header { padding: 14px 16px 6px; }
      .description { padding: 0 16px 10px; }
      .body { padding: 6px 16px 16px; }
      .footer { padding: 10px 16px 14px; }
    }
  `;

  protected override render(): string {
    return `<dialog part="surface" aria-modal="true"><div class="surface"><div class="header"><h2 id="${this.headingId}"></h2><button class="close" part="close" type="button" aria-label="关闭">×</button></div><p class="description" id="${this.descriptionId}" hidden></p><div class="body"><slot></slot></div><div class="footer"><slot name="footer"></slot></div></div></dialog>`;
  }


  protected override bind(): void {
    const dialog = this.query<HTMLDialogElement>('dialog');
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(dialog, 'cancel', event => {
      event.preventDefault();
      const cancel = new CustomEvent('cancel', { bubbles: true, composed: true, cancelable: true });
      if (this.dispatchEvent(cancel)) this.close();
    });
    this.listen(dialog, 'close', () => {
      // Native close is queued: an old close event must not close a newly reopened modal.
      if (this.nativeOpen && !dialog.open) this.completeClose(dialog.returnValue);
    });
    this.listen(dialog, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      if (keyboard.key !== 'Tab' || keyboard.defaultPrevented || keyboard.ctrlKey || keyboard.altKey || keyboard.metaKey) return;
      const stops = this.tabStops();
      const first = stops[0] ?? dialog;
      const last = stops.at(-1) ?? dialog;
      const active = keyboard.composedPath()[0];
      if (!stops.length || (keyboard.shiftKey ? active === first || active === dialog : active === last)) {
        keyboard.preventDefault();
        (keyboard.shiftKey ? last : first).focus();
      }
    });
    this.listen(this.query('.close'), 'click', () => this.close());
    let backdropPress = false;
    this.listen(dialog, 'pointerdown', event => {
      const pointer = event as PointerEvent;
      const bounds = dialog.getBoundingClientRect();
      backdropPress = event.target === dialog && (pointer.clientX < bounds.left || pointer.clientX > bounds.right || pointer.clientY < bounds.top || pointer.clientY > bounds.bottom);
    });
    this.listen(dialog, 'click', event => {
      if (!backdropPress || event.target !== dialog) return;
      backdropPress = false;
      const pointer = event as MouseEvent;
      const bounds = dialog.getBoundingClientRect();
      if (pointer.clientX < bounds.left || pointer.clientX > bounds.right || pointer.clientY < bounds.top || pointer.clientY > bounds.bottom) this.close();
    });
    this.listen(this.query('slot[name="footer"]'), 'slotchange', () => this.sync());
  }

  protected override sync(): void {
    const dialog = this.query<HTMLDialogElement>('dialog');
    const heading = this.query<HTMLElement>('h2');
    const description = this.query<HTMLElement>('.description');
    const headingText = this.getAttribute('heading') || this.getAttribute('label') || '对话框';
    heading.textContent = headingText;
    const descriptionText = this.getAttribute('description') || '';
    description.textContent = descriptionText;
    description.hidden = !descriptionText;
    dialog.setAttribute('aria-labelledby', this.headingId);
    if (descriptionText) dialog.setAttribute('aria-describedby', this.descriptionId);
    else dialog.removeAttribute('aria-describedby');
    if (this.getAttribute('aria-label')) dialog.setAttribute('aria-label', this.getAttribute('aria-label') || '');
    else dialog.removeAttribute('aria-label');
    this.query('.footer').hidden = !this.query<HTMLSlotElement>('slot[name="footer"]').assignedNodes().some(node => node.nodeType === Node.ELEMENT_NODE || Boolean(node.textContent?.trim()));

    const desired = this.hasAttribute('open');
    if (!this.isConnected) return;
    if (desired && !dialog.open) {
      let target = document.activeElement;
      while (target?.shadowRoot?.activeElement) target = target.shadowRoot.activeElement;
      this.returnTarget = target instanceof HTMLElement ? target : undefined;
      this.returnValueState = '';
      dialog.returnValue = '';
      dialog.showModal();
      this.nativeOpen = true;
      if (!this.disabled && navigator.userActivation.isActive) this.present();
    } else if (!desired && dialog.open) {
      this.close();
    }
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    if (this.mounted) cancelMotion(this.root);
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  protected present(): void {
    const full = richMotion(this);
    animateMotion(this, this.query('dialog'), full ? [
      { transform: 'perspective(1100px) translateY(10px) rotateX(-6deg)', boxShadow: '1px 1px 0 var(--_accent), 0 8px 24px rgb(0 0 0 / .1)' },
      { transform: 'perspective(1100px) translateY(-1px) rotateX(.6deg)', offset: .72 },
      { transform: 'none', boxShadow: '4px 4px 0 var(--_accent), 0 18px 56px rgb(0 0 0 / .16)' },
    ] : [{ transform: 'translateY(3px)' }, { transform: 'none' }], { duration: full ? 330 : 140, easing: 'cubic-bezier(.2,.75,.25,1)' });
    animateMotion(this, this.query('h2'), [{ transform: `translateY(${full ? 4 : 1}px)`, opacity: .84 }, { transform: 'none', opacity: 1 }], { duration: full ? 240 : 120, easing: 'ease-out' });
    if (full) {
      animateMotion(this, this.query('.body'), [{ transform: 'translateY(5px)', opacity: .88 }, { transform: 'none', opacity: 1 }], { duration: 280, delay: 35, fill: 'backwards', easing: 'ease-out' });
      animateMotion(this, this.query('.description'), [{ opacity: .8 }, { opacity: 1 }], { duration: 210, delay: 20, fill: 'backwards', easing: 'ease-out' });
    }
  }

  private tabStops(): HTMLElement[] {
    const stops: HTMLElement[] = [];
    // Follow the rendered tree: consumer content can contain slots and shadow-root controls.
    const visit = (element: Element): void => {
      if (!(element instanceof HTMLElement) || element.hidden || element.inert || element.matches(':disabled')) return;
      if (element.shadowRoot && element.hasAttribute('tabindex') && element.tabIndex < 0) return;
      if (element.tabIndex >= 0 && !element.shadowRoot?.delegatesFocus && element.getClientRects().length && getComputedStyle(element).visibility === 'visible') stops.push(element);
      const assigned = element instanceof HTMLSlotElement ? element.assignedElements({ flatten: true }) : [];
      const children = assigned.length ? assigned : (element.shadowRoot ?? element).children;
      for (const child of children) visit(child);
    };
    visit(this.query('dialog'));
    return stops.sort((left, right) => (left.tabIndex || Number.MAX_SAFE_INTEGER) - (right.tabIndex || Number.MAX_SAFE_INTEGER));
  }

  get open(): boolean { return this.hasAttribute('open'); }
  set open(value: boolean) { this.toggleAttribute('open', Boolean(value)); }

  get returnValue(): string { return this.returnValueState; }

  showModal(): void {
    this.open = true;
  }

  close(returnValue = ''): void {
    if (this.mounted) cancelMotion(this.root);
    this.returnValueState = String(returnValue);
    const dialog = this.mounted ? this.query<HTMLDialogElement>('dialog') : undefined;
    if (dialog?.open) {
      dialog.close(this.returnValueState);
      this.completeClose(this.returnValueState);
    } else if (this.nativeOpen) this.completeClose(this.returnValueState);
    else this.removeAttribute('open');
  }

  private completeClose(value: string): void {
    if (!this.nativeOpen) return;
    this.nativeOpen = false;
    this.returnValueState = value;
    this.removeAttribute('open');
    const target = this.returnTarget;
    this.returnTarget = undefined;
    if (target?.isConnected && this.isConnected) target.focus();
    this.emit('close', { returnValue: value });
  }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
    this.nativeOpen = false;
    this.returnTarget = undefined;
    if (this.mounted) this.query<HTMLDialogElement>('dialog').close();
  }
}

define('koma-dialog', KomaDialog);
