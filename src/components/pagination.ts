import { KomaElement, define } from '../core/element.js';

type PageItem = number | 'ellipsis';

export class KomaPagination extends KomaElement {
  static observedAttributes = ['page', 'total', 'page-size', 'label'];
  private currentPage = 1;
  private currentTotal = 0;
  private currentPageSize = 10;
  private initialized = false;
  protected override styles = `
    :host { display: block; }
    nav { display: flex; align-items: center; justify-content: center; gap: 5px; color: var(--_ink); font-size: var(--_font); }
    .pages { display: contents; }
    button { min-width: 36px; min-height: var(--_height); padding: 0 7px; border: 1px solid var(--_line); border-radius: 6px; background: var(--_paper); color: inherit; font: inherit; cursor: pointer; }
    button:hover:not(:disabled) { border-color: var(--_ink); }
    button:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
    button[aria-current="page"] { border-color: var(--_ink); background: var(--_ink); color: var(--_paper); font-weight: 700; }
    button:disabled { color: var(--_muted); opacity: .55; cursor: not-allowed; }
    .ellipsis { min-width: 18px; text-align: center; }
    @media (max-width: 420px) { nav { gap: 3px; } button { min-width: 32px; padding-inline: 5px; } }
  `;
  protected override render(): string { return '<nav aria-label="分页"><button type="button" data-action="previous"></button><div class="pages"></div><button type="button" data-action="next"></button></nav>'; }
  protected override bind(): void {
    this.listen(this.query('nav'), 'click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button');
      if (!button || button.disabled) return;
      const action = button.dataset.action;
      const page = action === 'previous' ? this.page - 1 : action === 'next' ? this.page + 1 : Number(button.dataset.page);
      if (Number.isInteger(page)) this.setPage(page, true);
    });
  }
  protected override sync(): void {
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
      if (item === this.page) button.setAttribute('aria-current', 'page');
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
  private setPage(value: number, user: boolean): void {
    const previous = this.page;
    this.currentPage = Math.max(1, Math.min(this.pageCount, Math.floor(value)));
    if (this.mounted) this.sync();
    if (user && previous !== this.currentPage) this.emit('change', { page: this.page, pageSize: this.pageSize, total: this.total });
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
}
define('koma-pagination', KomaPagination);
