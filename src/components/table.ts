import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export interface TableColumn<T extends Record<string, unknown> = Record<string, unknown>> {
  key: string;
  label: string;
  align?: 'start' | 'center' | 'end';
  sortable?: boolean;
  render?: (value: unknown, row: T, index: number) => Node | string | number | null;
}
export interface TableSort { key: string; direction: 'ascending' | 'descending' }
interface HeaderCell { cell: HTMLTableCellElement; button: HTMLButtonElement; label: HTMLSpanElement; marker: HTMLSpanElement }
interface DataCell<T extends Record<string, unknown>> { cell: HTMLTableCellElement; value: unknown; row: T; renderer: TableColumn<T>['render']; index: number }
interface DataRow<T extends Record<string, unknown>> { element: HTMLTableRowElement; cells: Map<string, DataCell<T>> }

/** Native, non-virtualized read-only table. Renderers may return real interactive Nodes. */
export class KomaTable<T extends Record<string, unknown> = Record<string, unknown>> extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'caption', 'loading', 'loading-label', 'empty-label', 'row-key', 'size', 'motion'];
  private columnData: TableColumn<T>[] = [];
  private rowData: T[] = [];
  private sortState: TableSort | null = null;
  private refreshCells = false;
  private readonly headers = new Map<string, HeaderCell>();
  private readonly keyedRows = new Map<unknown, DataRow<T>>();
  private phase?: 'rows' | 'loading' | 'empty';
  private policyObserver?: MutationObserver;
  protected override styles = `
    :host { display: block; width: 100%; min-width: 0; }
    .region { position: relative; width: 100%; max-width: 100%; overflow-x: auto; overscroll-behavior-inline: contain; border: 1.5px solid var(--_ink); border-radius: 7px 11px 6px 9px; background: var(--_paper); scrollbar-width: thin; scrollbar-color: var(--_muted) var(--_paper); }
    table { width: 100%; table-layout: auto; border-collapse: collapse; text-align: start; font-size: var(--_font); }
    caption { position: relative; padding: 15px 12px 16px; text-align: start; font-weight: 750; line-height: 1.5; overflow-wrap: anywhere; }
    caption::after { content: ''; position: absolute; inset-inline-start: 12px; bottom: 5px; width: 28px; height: 3px; border-radius: 50% 18% 40% 20%; background: var(--_accent); border-block-end: 1px solid var(--_ink); }
    .caption-mark { display: inline-block; width: 18px; height: 20px; margin-inline-end: 8px; vertical-align: -.25em; fill: none; stroke: var(--_ink); stroke-width: 1.25; stroke-linecap: round; stroke-linejoin: round; }
    th, td { min-width: 0; padding: 10px 8px; border-block-start: 1px solid var(--_line); text-align: start; vertical-align: baseline; overflow-wrap: anywhere; line-height: 1.55; }
    th { position: relative; background: color-mix(in srgb, var(--_accent) 8%, var(--_paper)); font-size: .88em; font-weight: 700; white-space: normal; border-block-start: 1px solid var(--_ink); border-block-end: 1px solid var(--_ink); }
    th[aria-sort='ascending'], th[aria-sort='descending'] { background: color-mix(in srgb, var(--_accent) 18%, var(--_paper)); }
    td > * { max-inline-size: 100%; min-inline-size: 0; }
    td[data-numeric] { inline-size: 1%; font-variant-numeric: tabular-nums; white-space: nowrap; }
    tbody tr { transform-origin: center; }
    tbody tr:focus-within { background: color-mix(in srgb, var(--_accent) 12%, var(--_paper)); }
    tbody tr:last-child td { border-block-end: 0; }
    th button { display: inline-flex; flex-wrap: nowrap; align-items: center; gap: 4px; max-inline-size: 100%; min-height: var(--_height); padding: 0; border: 0; background: transparent; color: inherit; font: inherit; font-weight: inherit; cursor: pointer; text-align: inherit; white-space: normal; }
    th button:hover { text-decoration: underline; text-decoration-color: var(--_ink); text-decoration-thickness: 1.5px; text-underline-offset: 4px; }
    .header-label { min-inline-size: 2.5em; overflow-wrap: normal; }
    .marker { display: inline-grid; place-items: center; flex: 0 0 12px; width: 12px; height: 20px; color: var(--_muted); transform-origin: 50% 65%; }
    .marker svg { width: 10px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .marker[data-direction='ascending'], .marker[data-direction='descending'] { color: var(--_ink); }
    .marker[data-direction='ascending'] .down, .marker[data-direction='descending'] .up { opacity: .18; }
    td button { position: relative; max-inline-size: 100%; min-block-size: var(--_height); padding: 4px 8px; border: 1px solid var(--_ink); border-radius: 4px 6px 4px 5px; background: var(--_paper); color: var(--_ink); font: inherit; line-height: 1.4; white-space: normal; overflow-wrap: normal; box-shadow: 1px 2px 0 var(--_ink); cursor: pointer; }
    td button::after { content: ''; position: absolute; inset-block-start: 3px; inset-inline-end: 3px; width: 4px; height: 4px; border-block-start: 1px solid var(--_ink); border-inline-end: 1px solid var(--_ink); opacity: .3; pointer-events: none; }
    td button:hover:not(:disabled) { background: color-mix(in srgb, var(--_accent) 22%, var(--_paper)); }
    td button:active:not(:disabled) { box-shadow: inset 0 1px 0 var(--_ink); }
    td button:disabled { opacity: .5; }
    td a { color: inherit; text-decoration: underline; text-underline-offset: 3px; overflow-wrap: anywhere; }
    /* Expanded prose follows its cell's width without renegotiating every column. */
    td p { contain: inline-size; margin: 8px 0 0; padding-block-start: 7px; border-block-start: 1px dashed var(--_line); font-size: .92em; line-height: 1.65; color: var(--_muted); }
    .status { display: flex; align-items: center; gap: 12px; margin-block-start: 10px; padding: 14px 12px; border-inline-start: 2px solid var(--_line); color: var(--_muted); }
    .status-mark { flex: none; width: 30px; height: 34px; fill: none; stroke: var(--_muted); stroke-width: 1.3; stroke-linecap: round; stroke-linejoin: round; }
    .status-mark .tab { fill: var(--_accent); stroke: var(--_ink); }
    .status-text { min-width: 0; margin: 0; font-size: .9em; overflow-wrap: anywhere; }
    .status[data-phase='loading'] { border-inline-start-color: var(--_ink); }
    :host([size='sm']) th, :host([size='sm']) td { padding: 8px 8px; }
    :host([size='lg']) th, :host([size='lg']) td { padding: 12px 12px; }
  `;
  get columns(): TableColumn<T>[] { return this.columnData; }
  set columns(value: TableColumn<T>[]) { this.columnData = value; this.refreshCells = true; if (this.mounted) this.sync(); }
  get rows(): T[] { return this.rowData; }
  set rows(value: T[]) { this.rowData = value; this.refreshCells = true; if (this.mounted) this.sync(); }
  get rowKey(): string { return this.getAttribute('row-key') || 'id'; }
  set rowKey(value: string) { this.setAttribute('row-key', value); }
  get sort(): TableSort | null { return this.sortState ? { ...this.sortState } : null; }
  set sort(value: TableSort | null) { this.sortState = value ? { key: value.key, direction: value.direction } : null; if (this.mounted) this.sync(); }
  get loading(): boolean { return this.hasAttribute('loading'); }
  set loading(value: boolean) { this.toggleAttribute('loading', Boolean(value)); }
  override connectedCallback(): void {
    // Upgrade properties assigned before custom-element definition without replacing consumer data.
    for (const key of ['columns', 'rows', 'rowKey', 'sort']) {
      if (!Object.prototype.hasOwnProperty.call(this, key)) continue;
      const record = this as unknown as Record<string, unknown>;
      const value = record[key];
      delete record[key];
      record[key] = value;
    }
    super.connectedCallback();
  }
  protected override render(): string {
    return '<div class="region" role="region" tabindex="0" part="region"><table part="table"><caption><svg class="caption-mark" viewBox="0 0 18 20" aria-hidden="true"><path d="M4 3h11v15H4zM2 6h4M2 10h4M2 14h4M8 7h4M8 11h4"/></svg><span class="caption-text"></span></caption><thead><tr></tr></thead><tbody></tbody></table></div><div class="status" role="status" part="status" hidden><svg class="status-mark" viewBox="0 0 30 34" aria-hidden="true"><path d="M7 3h13l5 5v23H7zM20 3v6h5M11 15h10M11 20h7M11 25h4"/><path class="tab" d="m3 9 7-1 1 6-7 1z"/></svg><p class="status-text"></p></div>';
  }
  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => cancelMotion(this.root));
    for (let ancestor: Element | null = this; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['motion', 'data-koma-motion', 'hidden', 'class', 'style', 'open'] });
    }
    this.listen(this.query('thead'), 'click', event => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-key]') : null;
      if (!button) return;
      const key = button.dataset.key!;
      const column = this.columnData.find(item => item.key === key);
      if (!column?.sortable) return;
      const before = richMotion(this) && this.keyedRows.size <= 32
        ? Array.from(this.keyedRows.values(), item => ({ row: item.element, top: item.element.getBoundingClientRect().top }))
        : undefined;
      this.sortState = { key, direction: this.sortState?.key === key && this.sortState.direction === 'ascending' ? 'descending' : 'ascending' };
      this.sync();
      this.animateSort(key, before);
      this.emit('sort', this.sort);
    });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    const focused = this.root.activeElement instanceof HTMLElement ? this.root.activeElement : null;
    const region = this.query('.region');
    const caption = this.getAttribute('caption') || this.getAttribute('label') || this.getAttribute('aria-label') || 'Data table';
    this.query('.caption-text').textContent = caption;
    region.setAttribute('aria-label', this.getAttribute('aria-label') || `${caption} — scrollable table`);
    this.query('table').setAttribute('aria-busy', String(this.loading));
    const head = this.query('thead tr');
    const keys = new Set(this.columnData.map(column => column.key));
    for (const [key, item] of this.headers) {
      if (keys.has(key)) continue;
      item.cell.remove();
      this.headers.delete(key);
    }
    this.columnData.forEach((column, index) => {
      let item = this.headers.get(column.key);
      if (!item) {
        const cell = document.createElement('th');
        cell.scope = 'col';
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.key = column.key;
        const label = document.createElement('span');
        label.className = 'header-label';
        const marker = document.createElement('span');
        marker.className = 'marker';
        marker.setAttribute('aria-hidden', 'true');
        marker.innerHTML = '<svg viewBox="0 0 12 20" aria-hidden="true"><path class="up" d="m3 7 3-4 3 4M6 3v6"/><path class="down" d="m3 13 3 4 3-4M6 11v6"/></svg>';
        button.append(label, marker);
        item = { cell, button, label, marker };
        this.headers.set(column.key, item);
      }
      item.label.textContent = column.label;
      item.cell.style.textAlign = column.align || 'start';
      const direction = this.sortState?.key === column.key ? this.sortState.direction : 'none';
      if (column.sortable) {
        item.cell.setAttribute('aria-sort', direction);
        item.marker.dataset.direction = direction;
        if (item.label.parentNode !== item.button) item.button.prepend(item.label);
        if (item.button.parentNode !== item.cell) item.cell.replaceChildren(item.button);
      } else {
        item.cell.removeAttribute('aria-sort');
        if (item.label.parentNode !== item.cell) item.cell.replaceChildren(item.label);
      }
      if (head.children[index] !== item.cell) head.insertBefore(item.cell, head.children[index] || null);
    });
    const ordered = this.rowData.map((row, index) => ({ row, index }));
    const sort = this.sortState;
    if (sort) ordered.sort((a, b) => {
      const left = a.row[sort.key];
      const right = b.row[sort.key];
      const compared = typeof left === 'number' && typeof right === 'number'
        ? left - right : String(left ?? '').localeCompare(String(right ?? ''), undefined, { numeric: true });
      return (sort.direction === 'ascending' ? compared : -compared) || a.index - b.index;
    });
    const body = this.query('tbody');
    const present = new Set<unknown>();
    ordered.forEach(({ row, index: sourceIndex }, visualIndex) => {
      const proposedKey = row[this.rowKey] ?? row;
      const key = present.has(proposedKey) ? row : proposedKey;
      present.add(key);
      let item = this.keyedRows.get(key);
      if (!item) {
        item = { element: document.createElement('tr'), cells: new Map() };
        this.keyedRows.set(key, item);
      }
      for (const [cellKey, state] of item.cells) {
        if (keys.has(cellKey)) continue;
        state.cell.remove();
        item.cells.delete(cellKey);
      }
      this.columnData.forEach((column, columnIndex) => {
        const value = row[column.key];
        let state = item.cells.get(column.key);
        const renderer = column.render;
        const changed = !state || Boolean(renderer && this.refreshCells) || state.value !== value || state.row !== row || state.renderer !== renderer || state.index !== sourceIndex;
        if (!state) {
          state = { cell: document.createElement('td'), value, row, renderer, index: sourceIndex };
          item.cells.set(column.key, state);
        }
        if (changed) {
          const result = column.render ? column.render(value, row, sourceIndex) : value;
          if (result instanceof Node) {
            if (state.cell.childNodes.length !== 1 || state.cell.firstChild !== result) state.cell.replaceChildren(result);
          } else state.cell.textContent = result == null ? '' : String(result);
          state.value = value;
          state.row = row;
          state.renderer = renderer;
          state.index = sourceIndex;
        }
        state.cell.style.textAlign = column.align || 'start';
        state.cell.toggleAttribute('data-numeric', typeof value === 'number');
        if (item.element.children[columnIndex] !== state.cell) item.element.insertBefore(state.cell, item.element.children[columnIndex] || null);
      });
      if (body.children[visualIndex] !== item.element) body.insertBefore(item.element, body.children[visualIndex] || null);
    });
    for (const [key, item] of this.keyedRows) {
      if (present.has(key)) continue;
      item.element.remove();
      this.keyedRows.delete(key);
    }
    this.refreshCells = false;
    const status = this.query('.status');
    status.hidden = !this.loading && this.rowData.length > 0;
    this.query('.status-text').textContent = this.loading ? this.getAttribute('loading-label') || 'Loading…' : this.rowData.length ? '' : this.getAttribute('empty-label') || 'No rows.';
    const phase = this.loading ? 'loading' : this.rowData.length ? 'rows' : 'empty';
    status.dataset.phase = phase;
    if (this.phase !== undefined && phase !== this.phase && phase !== 'rows') {
      animateMotion(this, this.root.querySelector('.status-mark')!, richMotion(this) ? [
        { transform: 'translateY(3px) rotate(-3deg)', opacity: .4 },
        { transform: 'none', opacity: 1 },
      ] : [{ opacity: .4 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    this.phase = phase;
    if (focused && this.root.activeElement !== focused) {
      if (focused.isConnected) focused.focus({ preventScroll: true });
      else region.focus({ preventScroll: true });
    }
  }

  private animateSort(key: string, before?: { row: HTMLTableRowElement; top: number }[]): void {
    if (!motionEnabled(this)) return;
    const full = richMotion(this);
    const marker = this.headers.get(key)?.marker;
    if (marker) animateMotion(this, marker, full ? [
      { transform: 'translateY(2px) rotate(-8deg)', opacity: .45 },
      { transform: 'translateY(-1px) rotate(2deg)', opacity: 1, offset: .65 },
      { transform: 'none', opacity: 1 },
    ] : [{ opacity: .4 }, { opacity: 1 }], { duration: full ? 230 : 110, easing: 'cubic-bezier(.2,.7,.2,1)' });
    if (!full || !before) return;
    for (const { row, top } of before) {
      if (!row.isConnected) continue;
      const delta = top - row.getBoundingClientRect().top;
      if (Math.abs(delta) < .5) continue;
      animateMotion(this, row, [{ transform: `translateY(${delta}px)` }, { transform: 'none' }], { duration: 250, easing: 'cubic-bezier(.22,.72,.24,1)' });
    }
  }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.policyObserver?.disconnect();
    this.policyObserver = undefined;
    super.disconnectedCallback();
  }
}

define('koma-table', KomaTable);
