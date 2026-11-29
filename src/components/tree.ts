import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export interface TreeNode {
  value: string;
  label: string;
  disabled?: boolean;
  expanded?: boolean;
  children?: TreeNode[];
}
interface TreeItem {
  node: TreeNode;
  element: HTMLLIElement;
  row: HTMLDivElement;
  marker: HTMLSpanElement;
  label: HTMLSpanElement;
  group: HTMLUListElement;
  patch: HTMLSpanElement;
  focusMark: HTMLSpanElement;
  parent: string | null;
  visible: boolean;
}

/** Single-selection, non-form, non-virtualized tree with independent roving focus. */
export class KomaTree extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'value', 'size', 'empty-label', 'motion', 'hidden'];
  private itemData: TreeNode[] = [];
  private selectedValue = '';
  private valueDirty = false;
  private expandedValues = new Set<string>();
  private expansionDirty = false;
  private focusedValue = '';
  private readonly entries = new Map<string, TreeItem>();
  private readonly knownValues = new Set<string>();
  protected override styles = `
    :host { display: block; min-width: 0; }
    ul { margin: 0; padding: 0; list-style: none; }
    .tree { position: relative; border: 1.5px solid var(--_ink); border-radius: 4px var(--_radius) 6px 5px; background: var(--_paper); padding: 11px 8px 8px; box-shadow: 2px 2px 0 var(--_ink); }
    .tree::before { content: ''; position: absolute; top: 5px; inset-inline: 12px; height: 2px; background: linear-gradient(90deg, var(--_accent) 0 22px, var(--_line) 22px); pointer-events: none; }
    [role="group"] { position: relative; padding-inline-start: 14px; border-inline-start: 1px solid var(--_line); margin-inline-start: 17px; transform-origin: center top; }
    [role="group"] > [role="treeitem"] > .row::before { content: ''; position: absolute; inset-inline-start: -14px; top: 50%; width: 10px; border-top: 1px solid var(--_line); pointer-events: none; }
    .row { position: relative; isolation: isolate; display: flex; align-items: center; min-height: var(--_height); gap: 9px; padding: 6px 11px; border-radius: 3px 8px 4px 5px; cursor: pointer; }
    .label { overflow-wrap: anywhere; min-width: 0; }
    .marker { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 36px; flex: 0 0 44px; color: var(--_muted); }
    .marker svg { width: 24px; height: 24px; margin-inline-start: 12px; overflow: visible; pointer-events: none; }
    .marker path { stroke: currentColor; stroke-width: 1.25; stroke-linejoin: round; stroke-linecap: round; fill: none; }
    .marker .folder-back, .marker .file-sheet { fill: var(--_paper); }
    .marker .folder-front { fill: var(--_paper); transform-origin: 3px 20px; }
    .file-rule { opacity: .5; }
    .branch-tip { position: absolute; inset-inline-start: 3px; top: 14px; width: 7px; height: 7px; border-inline-end: 1.5px solid currentColor; border-block-end: 1.5px solid currentColor; transform: rotate(-45deg); pointer-events: none; }
    .marker[data-branch="false"] .folder-glyph, .marker[data-branch="false"] .branch-tip, .marker[data-branch="true"] .file-glyph { display: none; }
    [aria-expanded="true"] > .row .folder-front { transform: translateX(1px) skewX(-9deg); }
    [aria-expanded="true"] > .row .branch-tip { transform: rotate(45deg); }
    [aria-expanded="true"] > .row .marker { color: var(--_ink); }
    .selection-patch { position: absolute; z-index: -1; inset: 1px 0; border: 1px solid var(--_on-accent); border-radius: inherit; background: var(--_accent); box-shadow: 1px 1px 0 var(--_on-accent); opacity: 0; pointer-events: none; }
    .focus-mark { position: absolute; inset-inline-start: 3px; top: 11px; bottom: 11px; width: 2px; background: currentColor; opacity: 0; pointer-events: none; }
    [role="treeitem"][aria-selected="true"] > .row { color: var(--_on-accent); font-weight: 650; }
    [role="treeitem"][aria-selected="true"] > .row .marker { color: var(--_on-accent); }
    [role="treeitem"][aria-selected="true"] > .row .selection-patch { opacity: 1; }
    [role="treeitem"][aria-selected="true"] > .row .folder-back, [role="treeitem"][aria-selected="true"] > .row .folder-front, [role="treeitem"][aria-selected="true"] > .row .file-sheet { fill: var(--_accent); }
    [role="treeitem"][aria-disabled="false"][aria-selected="false"] > .row:hover { background: color-mix(in srgb, var(--_accent) 18%, var(--_paper)); }
    [role="treeitem"][aria-disabled="true"] > .row { opacity: .45; cursor: not-allowed; }
    [role="treeitem"]:focus-visible { outline: none; }
    [role="treeitem"]:focus-visible > .row { outline: 1px dashed currentColor; outline-offset: -3px; }
    [role="treeitem"]:focus > .row > .focus-mark { opacity: 1; }
    .empty { display: flex; align-items: center; gap: 12px; margin: 12px 0 0; padding: 12px 16px; color: var(--_muted); font-size: .92em; }
    .empty::before { content: ''; flex: none; width: 20px; height: 24px; border: 1px dashed currentColor; border-radius: 2px 6px 3px 3px; background: repeating-linear-gradient(0deg, transparent 0 6px, var(--_line) 6px 7px) center / 10px 14px no-repeat; }
    :host(:dir(rtl)) .branch-tip { transform: rotate(135deg); }
    :host(:dir(rtl)) [aria-expanded="true"] > .row .branch-tip { transform: rotate(45deg); }
  `;
  get items(): TreeNode[] { return this.itemData; }
  set items(value: TreeNode[]) { this.itemData = value; if (this.mounted) this.sync(); }
  get value(): string { return this.selectedValue; }
  set value(value: string) { this.valueDirty = true; this.selectedValue = String(value); if (this.mounted) this.sync(); }
  get expanded(): string[] { return [...this.expandedValues]; }
  set expanded(value: string[]) { this.expansionDirty = true; this.expandedValues = new Set(value); if (this.mounted) this.sync(); }
  override connectedCallback(): void {
    for (const key of ['items', 'expanded']) {
      if (!Object.prototype.hasOwnProperty.call(this, key)) continue;
      const record = this as unknown as Record<string, unknown>;
      const value = record[key];
      delete record[key];
      record[key] = value;
    }
    if (!this.valueDirty) this.selectedValue = this.getAttribute('value') || '';
    super.connectedCallback();
  }
  override attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (name === 'value' && oldValue !== newValue && !this.valueDirty) this.selectedValue = newValue || '';
    super.attributeChangedCallback(name, oldValue, newValue);
  }
  protected override render(): string {
    return '<ul class="tree" role="tree" part="tree"></ul><p class="empty" role="status" hidden></p>';
  }
  protected override bind(): void {
    const tree = this.query('.tree');
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(tree, 'focusout', () => cancelMotion(this.root));
    this.listen(tree, 'focusin', event => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.getAttribute('role') !== 'treeitem') return;
      const previous = this.entries.get(this.focusedValue);
      const item = this.entries.get(target.dataset.value || '');
      this.focusedValue = target.dataset.value || '';
      this.updateTabStops();
      if (!item || item === previous) return;
      const full = richMotion(this);
      const offset = full && previous?.visible ? Math.max(-48, Math.min(48, previous.row.getBoundingClientRect().top - item.row.getBoundingClientRect().top)) : 0;
      animateMotion(this, item.focusMark, [
        { opacity: .25, transform: `translateY(${offset}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: full ? 170 : 100, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    this.listen(tree, 'click', event => {
      const target = event.target instanceof Element ? event.target : null;
      const row = target?.closest<HTMLElement>('.row');
      const entry = row?.parentElement?.dataset.value;
      const item = entry === undefined ? undefined : this.entries.get(entry);
      if (!item || item.node.disabled) return;
      this.focusItem(item);
      this.activateItem(item, !target?.closest('.marker') || !item.node.children?.length, Boolean(item.node.children?.length));
    });
    this.listen(tree, 'keydown', event => this.keydown(event as KeyboardEvent));
  }
  protected override sync(): void {
    cancelMotion(this.root);
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    const tree = this.query('.tree');
    this.applyAriaLabel(tree, 'Tree');
    const active = this.root.activeElement instanceof HTMLElement ? this.root.activeElement : null;
    const activeValue = active?.dataset.value;
    const retained = new Set<string>();
    const build = (nodes: TreeNode[], container: HTMLElement, parent: string | null, level: number, visible: boolean): void => {
      let position = 0;
      for (const node of nodes) {
        // Values identify nodes across updates and must be unique throughout the tree.
        if (retained.has(node.value)) continue;
        retained.add(node.value);
        if (!this.knownValues.has(node.value) && !this.expansionDirty && node.expanded) this.expandedValues.add(node.value);
        this.knownValues.add(node.value);
        let item = this.entries.get(node.value);
        if (!item) {
          const element = document.createElement('li');
          element.setAttribute('role', 'treeitem');
          element.dataset.value = node.value;
          const row = document.createElement('div');
          row.className = 'row';
          const patch = document.createElement('span');
          patch.className = 'selection-patch';
          patch.setAttribute('aria-hidden', 'true');
          const focusMark = document.createElement('span');
          focusMark.className = 'focus-mark';
          focusMark.setAttribute('aria-hidden', 'true');
          const marker = document.createElement('span');
          marker.className = 'marker';
          marker.setAttribute('aria-hidden', 'true');
          marker.innerHTML = '<span class="branch-tip"></span><svg viewBox="0 0 24 24"><g class="folder-glyph"><path class="folder-back" d="M3 7V4h7l2 3h9v13H3Z"/><path class="folder-front" d="M3 10h18v10H3Z"/></g><g class="file-glyph"><path class="file-sheet" d="M6 3h9l5 5v13H6Z"/><path d="M15 3v5h5"/><path class="file-rule" d="M9 12h7m-7 4h5"/></g></svg>';
          const label = document.createElement('span');
          label.className = 'label';
          const group = document.createElement('ul');
          group.setAttribute('role', 'group');
          row.append(patch, marker, label, focusMark);
          element.append(row, group);
          item = { node, element, row, marker, label, group, patch, focusMark, parent, visible };
          this.entries.set(node.value, item);
        }
        item.node = node;
        item.parent = parent;
        item.visible = visible;
        item.label.textContent = node.label;
        item.element.setAttribute('aria-level', String(level));
        item.element.setAttribute('aria-posinset', String(position + 1));
        item.element.setAttribute('aria-setsize', String(nodes.length));
        item.element.setAttribute('aria-selected', String(this.selectedValue === node.value && !node.disabled));
        item.element.setAttribute('aria-disabled', String(Boolean(node.disabled)));
        const branch = Boolean(node.children?.length);
        const expanded = branch && this.expandedValues.has(node.value);
        if (branch) item.element.setAttribute('aria-expanded', String(expanded));
        else item.element.removeAttribute('aria-expanded');
        item.marker.dataset.branch = String(branch);
        item.group.hidden = !expanded;
        item.group.inert = !expanded;
        if (container.children[position] !== item.element) container.insertBefore(item.element, container.children[position] || null);
        position++;
        build(node.children || [], item.group, node.value, level + 1, visible && expanded);
      }
    };
    build(this.itemData, tree, null, 1, true);
    for (const [key, item] of this.entries) {
      if (retained.has(key)) continue;
      item.element.remove();
      this.entries.delete(key);
      this.knownValues.delete(key);
      this.expandedValues.delete(key);
    }
    const visible = this.visibleItems();
    let focus = this.entries.get(activeValue ?? this.focusedValue);
    while (focus && (!focus.visible || focus.node.disabled)) focus = focus.parent === null ? undefined : this.entries.get(focus.parent);
    if (!focus || !focus.visible || focus.node.disabled) focus = visible.find(item => item.node.value === this.selectedValue) || visible[0];
    this.focusedValue = focus?.node.value || '';
    this.updateTabStops();
    tree.tabIndex = visible.length ? -1 : 0;
    const empty = this.query('.empty');
    empty.hidden = this.entries.size > 0;
    empty.textContent = this.getAttribute('empty-label') || 'No items.';
    if (active && (activeValue !== focus?.node.value || this.root.activeElement !== active)) {
      if (focus) focus.element.focus({ preventScroll: true });
      else tree.focus({ preventScroll: true });
    }
  }
  private visibleItems(): TreeItem[] {
    return Array.from(this.query('.tree').querySelectorAll<HTMLLIElement>('[role="treeitem"]'))
      .map(element => this.entries.get(element.dataset.value!)!)
      .filter(item => item.visible && !item.node.disabled);
  }
  private updateTabStops(): void {
    for (const item of this.entries.values()) item.element.tabIndex = item.visible && !item.node.disabled && item.node.value === this.focusedValue ? 0 : -1;
  }
  private focusItem(item: TreeItem): void {
    // focusin commits the roving stop before painting its decorative ink movement.
    item.element.focus({ preventScroll: true });
  }
  private activateItem(item: TreeItem, select: boolean, toggle: boolean): void {
    if (item.node.disabled) return;
    const selectionChanged = select && this.selectedValue !== item.node.value;
    const expansionChanged = toggle && Boolean(item.node.children?.length);
    if (!selectionChanged && !expansionChanged) return;
    if (selectionChanged) {
      this.valueDirty = true;
      this.selectedValue = item.node.value;
    }
    if (expansionChanged) {
      if (this.expandedValues.has(item.node.value)) this.expandedValues.delete(item.node.value);
      else this.expandedValues.add(item.node.value);
    }
    // Commit both parts of row activation before motion or consumer callbacks.
    this.sync();
    const value = this.selectedValue;
    const expanded = this.expandedValues.has(item.node.value);
    const values = expansionChanged ? this.expanded : undefined;
    const full = richMotion(this);
    const rtl = getComputedStyle(this).direction === 'rtl';
    if (selectionChanged) animateMotion(this, item.patch, [
      { opacity: full ? .45 : .75, clipPath: full ? `inset(0 ${rtl ? 0 : 100}% 0 ${rtl ? 100 : 0}%)` : 'inset(0)' },
      { opacity: 1, clipPath: 'inset(0)' },
    ], { duration: full ? 210 : 110, easing: 'cubic-bezier(.2,.7,.2,1)' });
    if (expansionChanged) {
      const tip = item.marker.querySelector<HTMLElement>('.branch-tip')!;
      const closedAngle = rtl ? 135 : -45;
      animateMotion(this, tip, [
        { transform: `rotate(${expanded ? closedAngle : 45}deg)` },
        { transform: `rotate(${expanded ? 45 : closedAngle}deg)` },
      ], { duration: full ? 180 : 100, easing: 'ease-out' });
      if (full) animateMotion(this, item.marker.querySelector<SVGPathElement>('.folder-front')!, [
        { transform: expanded ? 'none' : 'translateX(1px) skewX(-9deg)' },
        { transform: expanded ? 'translateX(1px) skewX(-9deg)' : 'none' },
      ], { duration: 190, easing: 'cubic-bezier(.2,.7,.2,1)' });
      if (expanded) animateMotion(this, item.group, [
        { opacity: full ? .6 : .85, transform: `translateY(${full ? -4 : 0}px)`, clipPath: full ? 'inset(0 0 100% 0)' : 'inset(0)' },
        { opacity: 1, transform: 'translateY(0)', clipPath: 'inset(0)' },
      ], { duration: full ? 230 : 110, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    // No state or animation writes after events: quiet consumer overrides win.
    if (selectionChanged) this.emit('change', { value });
    if (expansionChanged) this.emit('expand', { values });
  }
  private keydown(event: KeyboardEvent): void {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const item = target?.getAttribute('role') === 'treeitem' ? this.entries.get(target.dataset.value!) : undefined;
    if (!item || item.node.disabled) return;
    const visible = this.visibleItems();
    const index = visible.indexOf(item);
    const rtl = getComputedStyle(this).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next: TreeItem | undefined;
    switch (event.key) {
      case 'ArrowDown': next = visible[Math.min(index + 1, visible.length - 1)]; break;
      case 'ArrowUp': next = visible[Math.max(index - 1, 0)]; break;
      case 'Home': next = visible[0]; break;
      case 'End': next = visible[visible.length - 1]; break;
      case 'Enter': this.activateItem(item, true, Boolean(item.node.children?.length)); break;
      case ' ': this.activateItem(item, true, false); break;
      default:
        if (event.key === forward) {
          if (item.node.children?.length && !this.expandedValues.has(item.node.value)) this.activateItem(item, false, true);
          else next = visible.find(candidate => candidate.parent === item.node.value);
        } else if (event.key === backward) {
          if (item.node.children?.length && this.expandedValues.has(item.node.value)) this.activateItem(item, false, true);
          else {
            let parent = item.parent === null ? undefined : this.entries.get(item.parent);
            while (parent?.node.disabled) parent = parent.parent === null ? undefined : this.entries.get(parent.parent);
            next = parent;
          }
        } else return;
    }
    event.preventDefault();
    if (next) this.focusItem(next);
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
}

define('koma-tree', KomaTree);
