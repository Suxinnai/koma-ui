import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

type PageItem = number | 'ellipsis';

export class KomaPagination extends KomaElement {
  static observedAttributes = ['page', 'total', 'page-size', 'label', 'motion'];
  private currentPage = 1;
  private currentTotal = 0;
  private currentPageSize = 10;
  private initialized = false;
  protected override styles = `
    :host { display: block; }
    nav { display: flex; align-items: center; justify-content: center; gap: 5px; color: var(--_ink); font-size: var(--_font); }
    .pages { display: contents; }
    button { position: relative; isolation: isolate; min-width: 36px; min-height: var(--_height); padding: 0 7px; border: 1px solid var(--_line); border-radius: 6px; background: var(--_paper); color: inherit; font: inherit; cursor: pointer; }
    button:hover:not(:disabled) { border-color: var(--_ink); }
    button:focus-visible { outline: 2px solid var(--_ink); outline-offset: 2px; }
    button[aria-current="page"] { border-color: var(--_ink); color: var(--_paper); font-weight: 700; border-radius: 3px 6px 3px 4px; }
    .ticket { position: absolute; z-index: -1; inset: -1px; border-radius: 3px 6px 3px 4px; background: var(--_ink); clip-path: polygon(0 0, 78% 0, 100% 14%, 100% 100%, 17% 100%, 0 87%); pointer-events: none; }
    .ticket::after { content: ''; position: absolute; left: 7px; right: 7px; bottom: 4px; height: 2px; background: var(--_accent); border-radius: 50% 20%; }
    [data-action] { font-size: 23px; line-height: 1; }
    button:disabled { color: var(--_muted); opacity: .55; cursor: not-allowed; }
    .ellipsis { min-width: 18px; text-align: center; }
    @media (max-width: 420px) { nav { gap: 3px; } button { min-width: 32px; padding-inline: 5px; } }
  `;
  protected override render(): string { return '<nav aria-label="分页"><button type="button" data-action="previous"></button><div class="pages"></div><button type="button" data-action="next"></button></nav>'; }
  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(this.query('nav'), 'click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button');
      if (!button || button.disabled) return;
      const action = button.dataset.action;
      const page = action === 'previous' ? this.page - 1 : action === 'next' ? this.page + 1 : Number(button.dataset.page);
      if (Number.isInteger(page)) this.setPage(page, true, action);
    });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    this.initialize();
    this.clamp();
    const nav = this.query<HTMLElement>('nav');
    nav.setAttribute('aria-label', this.getAttribute('label') || '分页');
    const previous = this.query<HTMLButtonElement>('[data-action="previous"]');
    const next = this.query<HTMLButtonElement>('[data-action="next"]');
    previous.textContent = '‹';
    next.textContent = '›';
    previous.setAttribute('aria-label', '上一页');
    next.setAttribute('aria-label', '下一页');
    previous.disabled = this.page <= 1;
    next.disabled = this.page >= this.pageCount;
    const pages = this.query<HTMLElement>('.pages');
    const active = this.root.activeElement as HTMLButtonElement | null;
    const focusKey = active?.dataset.page ? `page:${active.dataset.page}` : active?.dataset.action || '';
    pages.replaceChildren(...this.pageItems().map(item => {
      if (item === 'ellipsis') {
        const dots = document.createElement('span');
        dots.className = 'ellipsis';
        dots.textContent = '…';
        dots.setAttribute('aria-hidden', 'true');
        return dots;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.page = String(item);
      button.textContent = String(item);
      button.setAttribute('aria-label', `第 ${item} 页`);
      if (item === this.page) {
        button.setAttribute('aria-current', 'page');
        const ticket = document.createElement('span');
        ticket.className = 'ticket';
        ticket.setAttribute('aria-hidden', 'true');
        button.append(ticket);
      }
      return button;
    }));
    if (focusKey) {
      const focus = focusKey.startsWith('page:')
        ? this.root.querySelector<HTMLButtonElement>(`button[data-page="${focusKey.slice(5)}"]`)
        : this.root.querySelector<HTMLButtonElement>(`button[data-action="${focusKey}"]`);
      if (focus && !focus.disabled) focus.focus();
      else this.root.querySelector<HTMLButtonElement>(`button[data-page="${this.page}"]`)?.focus();
    }
  }
  private initialize(): void {
    if (this.initialized) return;
    this.currentPage = this.attributeNumber('page', 1);
    this.currentTotal = this.attributeNumber('total', 0);
    this.currentPageSize = this.attributeNumber('page-size', 10);
    this.initialized = true;
    this.clamp();
  }
  private attributeNumber(name: string, fallback: number): number {
    const value = Number(this.getAttribute(name));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  }
  private clamp(): void {
    this.currentTotal = Math.max(0, Number.isFinite(this.currentTotal) ? Math.floor(this.currentTotal) : 0);
    this.currentPageSize = Math.max(1, Number.isFinite(this.currentPageSize) ? Math.floor(this.currentPageSize) : 10);
    this.currentPage = Math.max(1, Math.min(this.pageCount, Number.isFinite(this.currentPage) ? Math.floor(this.currentPage) : 1));
  }
  private get pageCount(): number { return Math.max(1, Math.ceil(this.currentTotal / this.currentPageSize)); }
  private pageItems(): PageItem[] {
    const last = this.pageCount;
    if (last <= 5) return Array.from({ length: last }, (_, index) => index + 1);
    const selected = this.page;
    if (selected <= 3) return [1, 2, 3, 'ellipsis', last];
    if (selected >= last - 2) return [1, 'ellipsis', last - 2, last - 1, last];
    return [1, 'ellipsis', selected, 'ellipsis', last];
  }
  private setPage(value: number, user: boolean, action?: string): void {
    const previous = this.page;
    this.currentPage = Math.max(1, Math.min(this.pageCount, Math.floor(value)));
    if (this.mounted) this.sync();
    if (user && previous !== this.currentPage) {
      const direction = Math.sign(this.currentPage - previous);
      const full = richMotion(this);
      const ticket = this.query<HTMLElement>('.ticket');
      animateMotion(this, ticket, [
        { transform: `translateX(${-direction * (full ? 13 : 3)}px) rotate(${-direction * (full ? 6 : 0)}deg)`, opacity: full ? .65 : .9 },
        { transform: `translateX(${direction * (full ? 1 : 0)}px) rotate(${direction * (full ? 1 : 0)}deg)`, opacity: 1, offset: .72 },
        { transform: 'translateX(0) rotate(0)', opacity: 1 },
      ], { duration: full ? 240 : 130, easing: 'cubic-bezier(.2,.75,.25,1)' });
      if (action === 'previous' || action === 'next') animateMotion(this, this.query(`[data-action="${action}"]`), [
        { transform: 'translateX(0)' },
        { transform: `translateX(${direction * (full ? 3 : 1)}px)`, offset: .35 },
        { transform: 'translateX(0)' },
      ], { duration: full ? 200 : 120, easing: 'ease-out' });
      this.emit('change', { page: this.page, pageSize: this.pageSize, total: this.total });
    }
  }
  get page(): number { this.initialize(); return this.currentPage; }
  set page(value: number) { this.initialize(); this.currentPage = value; this.clamp(); if (this.mounted) this.sync(); }
  get total(): number { this.initialize(); return this.currentTotal; }
  set total(value: number) { this.initialize(); this.currentTotal = value; this.clamp(); if (this.mounted) this.sync(); }
  get pageSize(): number { this.initialize(); return this.currentPageSize; }
  set pageSize(value: number) { this.initialize(); this.currentPageSize = value; this.clamp(); if (this.mounted) this.sync(); }
  override attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue !== newValue && this.initialized && name !== 'label') {
      if (name === 'page') this.currentPage = this.attributeNumber('page', 1);
      else if (name === 'total') this.currentTotal = this.attributeNumber('total', 0);
      else if (name === 'page-size') this.currentPageSize = this.attributeNumber('page-size', 10);
    }
    super.attributeChangedCallback(name, oldValue, newValue);
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
}
define('koma-pagination', KomaPagination);
