import { KomaElement, define } from '../core/element.js';

let dialogSequence = 0;

export class KomaDialog extends KomaElement {
  static observedAttributes = ['open', 'heading', 'description', 'label', 'aria-label'];

  private readonly headingId = `koma-dialog-heading-${++dialogSequence}`;
  private readonly descriptionId = `koma-dialog-description-${dialogSequence}`;
  private nativeOpen = false;
  private returnTarget?: HTMLElement;
  private returnValueState = '';

  protected override styles = `
    :host { display: block; }
    dialog { width: min(640px, calc(100vw - 24px)); max-width: calc(100vw - 24px); max-height: calc(100dvh - 24px); margin: auto; padding: 0; border: 1.5px solid var(--_ink); border-radius: var(--_radius); background: var(--_paper); color: var(--_ink); box-shadow: 4px 4px 0 var(--_accent); overflow: hidden; }
    dialog::backdrop { background: rgb(32 40 32 / .48); }
    .surface { display: flex; max-height: calc(100dvh - 24px); flex-direction: column; }
    .header { display: flex; align-items: start; gap: 12px; padding: 18px 20px 8px; }
    h2 { flex: 1; margin: 0; font-size: 20px; line-height: 1.25; }
    .description { margin: 0; padding: 0 20px 12px; color: var(--_muted); }
    .body { min-height: 0; overflow: auto; padding: 8px 20px 20px; }
    .footer { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; padding: 12px 20px 18px; border-top: 1px solid var(--_line); }
    .close { flex: none; min-width: 44px; min-height: 44px; border: 1px solid var(--_line); border-radius: 8px; background: transparent; cursor: pointer; }
    .close:hover { border-color: var(--_ink); background: color-mix(in srgb, var(--_accent) 38%, transparent); }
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
    } else if (!desired && dialog.open) {
      this.close();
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
    super.disconnectedCallback();
    this.nativeOpen = false;
    this.returnTarget = undefined;
    if (this.mounted) this.query<HTMLDialogElement>('dialog').close();
  }
}

define('koma-dialog', KomaDialog);
