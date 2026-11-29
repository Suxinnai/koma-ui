import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

/** Local file selection only. `files` is a readonly snapshot of the actual File objects. */
export class KomaUpload extends KomaFormElement {
  static observedAttributes = [...formAttributes.filter(name => name !== 'value'), 'accept', 'multiple', 'motion'];
  private selectedFiles: File[] = [];
  private renderedFiles: File[] = [];
  private motionObserver?: MutationObserver;

  protected override styles = `
    :host { width: 360px; }
    .caption { display: block; margin-block-end: 8px; font-size: 13px; font-weight: 700; letter-spacing: .015em; overflow-wrap: anywhere; }
    .field { position: relative; isolation: isolate; border: 1.5px solid var(--_ink); border-radius: 5px var(--_radius) 5px var(--_radius); background: var(--_paper); box-shadow: 3px 3px 0 var(--_ink); }
    .field:has(input:not(:disabled)):hover { box-shadow: 4px 4px 0 var(--_ink); }
    .field:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 4px; }
    .field[data-invalid] { border-color: var(--_danger); }
    .chooser { position: relative; display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 12px; align-items: center; min-height: calc(var(--_height) + 40px); padding: 18px 16px 24px; pointer-events: none; }
    .chooser::after { content: ''; position: absolute; inset: auto 0 0; height: 10px; border-block-start: 1px solid var(--_ink); border-radius: 0 0 3px var(--_radius); background: repeating-linear-gradient(90deg, transparent 0 8px, color-mix(in srgb, var(--_ink) 18%, transparent) 8px 9px), color-mix(in srgb, var(--_accent) 28%, var(--_paper)); }
    .pocket-mark { width: 38px; height: 40px; overflow: visible; color: var(--_ink); }
    .pocket-mark path { fill: var(--_paper); stroke: currentColor; stroke-width: 1.5; stroke-linejoin: bevel; }
    .pocket-mark .pocket-seam { fill: none; stroke-dasharray: 1; }
    .chooser-copy { display: grid; min-width: 0; gap: 3px; }
    .chooser-title { font-weight: 700; overflow-wrap: anywhere; }
    .selection-status { color: var(--_muted); font-size: 11px; overflow-wrap: anywhere; }
    .choose-mark { display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid var(--_ink); border-radius: 4px 8px 3px 6px; background: var(--_accent); color: var(--_on-accent); box-shadow: 2px 2px 0 var(--_ink); font: 500 22px/1 ui-monospace, monospace; }
    input { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; opacity: 0; cursor: pointer; }
    input:focus-visible { outline: none; }
    .field:has(input:disabled) { opacity: .58; box-shadow: 1px 1px 0 var(--_muted); }
    .field:has(input:disabled) input { cursor: not-allowed; }
    ul { display: grid; gap: 7px; margin: 12px 0 0; padding: 0; list-style: none; }
    li { position: relative; display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 10px; align-items: center; min-height: var(--_height); padding: 10px 10px 10px 12px; border: 1px solid var(--_line); border-inline-start: 2px solid var(--_ink); border-radius: 2px 8px 3px 5px; background: var(--_paper); }
    .file-mark { position: relative; display: grid; place-items: center; width: 23px; height: 29px; border: 1px solid var(--_ink); border-radius: 2px 6px 2px 2px; color: var(--_muted); font: 10px/1 ui-monospace, monospace; }
    .file-mark::after { position: absolute; content: ''; width: 6px; height: 6px; inset: -1px -1px auto auto; border-inline-start: 1px solid var(--_ink); border-block-end: 1px solid var(--_ink); background: var(--_accent); }
    .file-copy { display: grid; min-width: 0; gap: 2px; }
    .file-name { min-width: 0; font-size: .9em; font-weight: 650; overflow-wrap: anywhere; }
    .file-size { color: var(--_muted); font: 11px/1.4 ui-monospace, monospace; }
    button { appearance: none; display: inline-flex; align-items: center; justify-content: center; min-height: 34px; border: 1px solid var(--_line); border-radius: 4px 7px 3px 5px; padding: 4px 9px; background: var(--_paper); color: var(--_ink); font: 650 12px/1.4 var(--koma-font-family, ui-sans-serif, system-ui, sans-serif); cursor: pointer; }
    button:not(:disabled):hover { border-color: var(--_ink); background: color-mix(in srgb, var(--_ink) 5%, var(--_paper)); }
    button:not(:disabled):active { background: var(--_ink); color: var(--_paper); }
    button:disabled { opacity: .45; }
    .clear { margin-block-start: 8px; border-color: transparent; border-radius: 0; padding-inline: 1px; text-decoration: underline; text-decoration-color: var(--_line); text-underline-offset: 4px; }
    .clear:not(:disabled):hover { border-color: transparent; background: transparent; text-decoration-color: var(--_ink); }
    p { margin: 7px 0 0; font-size: 12px; overflow-wrap: anywhere; }
    .helper { color: var(--_muted); }
    .error { color: var(--_danger); padding-inline-start: 8px; border-inline-start: 2px solid currentColor; }
    :host([size="sm"]) .chooser { padding: 13px 12px 21px; gap: 8px; }
  `;

  /** A fresh readonly array; mutating the snapshot cannot alter the selection. */
  get files(): readonly File[] { return this.selectedFiles.slice(); }
  get multiple(): boolean { return this.hasAttribute('multiple'); }
  set multiple(value: boolean) { this.toggleAttribute('multiple', Boolean(value)); }
  get accept(): string { return this.getAttribute('accept') || ''; }
  set accept(value: string) { this.setAttribute('accept', value); }

  /** Clears local selection without emitting user events or submitting the form. */
  clear(): void {
    this.selectedFiles = [];
    if (this.mounted) {
      this.query<HTMLInputElement>('input').value = '';
      this.sync();
    }
  }

  protected render(): string {
    return '<label class="caption" part="label" for="control"></label><div class="field" part="field"><div class="chooser" aria-hidden="true"><svg class="pocket-mark" viewBox="0 0 38 40"><path d="m8 5 17-2 4 25-17 2z"/><path d="M4 13h21l8 7v17H4z"/><path d="M25 13v7h8"/><path class="pocket-seam" pathLength="1" d="M9 28h18m-18 4h12"/></svg><span class="chooser-copy"><span class="chooser-title">选择本地文件</span><span class="selection-status">尚未选择文件</span></span><span class="choose-mark">+</span></div><input id="control" part="control" type="file"></div><p id="helper" class="helper" part="helper" hidden></p><p id="error" class="error" part="error" role="alert" hidden></p><ul part="files" aria-label="已选择的文件" hidden></ul><button class="clear" part="clear" type="button" hidden>清空文件</button>';
  }

  protected override bind(): void {
    const control = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(control, type, event => {
      event.stopPropagation();
      if (this.disabled) return;
      this.selectedFiles = Array.from(control.files || []);
      this.sync();
      if (type === 'change') this.settleFiles();
      this.emit(type, { files: this.files });
    });
    this.listen(this.query('.clear'), 'click', () => {
      if (this.disabled || !this.selectedFiles.length) return;
      this.clear();
      control.focus();
      this.emitSelection();
    });
    this.listen(this.query('ul'), 'click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button[data-index]');
      if (!button || this.disabled) return;
      const index = Number(button.dataset.index);
      const transfer = new DataTransfer();
      this.selectedFiles.forEach((file, position) => { if (position !== index) transfer.items.add(file); });
      control.files = transfer.files;
      this.selectedFiles = Array.from(control.files);
      this.sync();
      const remaining = this.query('ul').querySelectorAll<HTMLButtonElement>('button');
      (remaining[Math.min(index, remaining.length - 1)] || control).focus();
      this.emitSelection();
    });
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
    this.motionObserver?.disconnect();
    this.motionObserver = new MutationObserver(() => {
      cancelMotion(this.root);
      this.toggleAttribute('data-koma-still', !motionEnabled(this));
    });
    for (let ancestor: Element | null = this; ancestor; ancestor = ancestor.parentElement) {
      this.motionObserver.observe(ancestor, { attributes: true, attributeFilter: ['motion', 'data-koma-motion', 'hidden'] });
    }
  }

  private emitSelection(): void {
    this.emit('input', { files: this.files });
    this.emit('change', { files: this.files });
  }

  protected sync(): void {
    cancelMotion(this.root);
    const control = this.query<HTMLInputElement>('input');
    control.disabled = this.disabled;
    control.required = this.required;
    control.multiple = this.multiple;
    control.accept = this.accept;
    control.name = this.name;
    this.applyAriaLabel(control, '选择文件');
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '选择文件';
    this.query('.selection-status').textContent = this.selectedFiles.length ? `已选择 ${this.selectedFiles.length} 个文件 · 仅保留在本地` : '尚未选择文件';
    const helper = this.getAttribute('helper') || '';
    const error = this.hasAttribute('error') ? this.getAttribute('error') || '请检查此字段。' : '';
    this.query('#helper').textContent = helper;
    this.query('#helper').hidden = !helper;
    this.query('#error').textContent = error;
    this.query('#error').hidden = !error;
    const descriptions = [helper ? 'helper' : '', error ? 'error' : ''].filter(Boolean).join(' ');
    if (descriptions) control.setAttribute('aria-describedby', descriptions);
    else control.removeAttribute('aria-describedby');
    control.setCustomValidity(error);
    const invalid = control.willValidate && !control.validity.valid;
    control.setAttribute('aria-invalid', String(invalid));
    this.query('.field').toggleAttribute('data-invalid', invalid);
    this.validate(control.willValidate ? control.validity : {}, control.willValidate ? control.validationMessage : '', control);

    const data = new FormData();
    for (const file of this.selectedFiles) data.append(this.name, file, file.name);
    this.internals.setFormValue(this.disabled || !this.name || !this.selectedFiles.length ? null : data, data);
    this.syncFileList();
    this.query<HTMLButtonElement>('.clear').hidden = !this.selectedFiles.length;
    this.query<HTMLButtonElement>('.clear').disabled = this.disabled;
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('li button')) button.disabled = this.disabled;
  }

  private syncFileList(): void {
    const list = this.query('ul');
    list.hidden = !this.selectedFiles.length;
    if (this.renderedFiles.length === this.selectedFiles.length && this.renderedFiles.every((file, index) => file === this.selectedFiles[index])) return;
    this.renderedFiles = this.selectedFiles.slice();
    const rows = this.selectedFiles.map((file, index) => {
      const row = document.createElement('li');
      const mark = document.createElement('span');
      mark.className = 'file-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = String(index + 1).padStart(2, '0');
      const copy = document.createElement('span');
      copy.className = 'file-copy';
      const name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = file.name;
      const size = document.createElement('span');
      size.className = 'file-size';
      size.textContent = file.size < 1024 ? `${file.size} B` : file.size < 1024 * 1024 ? `${(file.size / 1024).toFixed(1)} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.index = String(index);
      remove.setAttribute('aria-label', `移除 ${file.name}`);
      remove.textContent = '移除';
      copy.append(name, size);
      row.append(mark, copy, remove);
      return row;
    });
    list.replaceChildren(...rows);
  }
  private settleFiles(): void {
    if (this.disabled || !this.selectedFiles.length || document.hidden || !motionEnabled(this)) return;
    const rows = this.query('ul').children;
    for (let index = 0; index < Math.min(rows.length, 4); index++) {
      animateMotion(this, rows[index]!, richMotion(this)
        ? [{ transform: 'translateY(-6px)', opacity: .45 }, { transform: 'translateY(0)', opacity: 1 }]
        : [{ opacity: .65 }, { opacity: 1 }],
      { duration: richMotion(this) ? 260 : 140, delay: richMotion(this) ? index * 35 : 0, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    if (richMotion(this)) animateMotion(this, this.root.querySelector('.pocket-seam')!, [{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], { duration: 300, easing: 'ease-out' });
  }

  override disconnectedCallback(): void {
    this.motionObserver?.disconnect();
    cancelMotion(this.root);
    super.disconnectedCallback();
  }

  formResetCallback(): void { this.clear(); }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (!this.mounted || !(state instanceof File || state instanceof FormData)) return;
    const transfer = new DataTransfer();
    const entries = state instanceof File ? [state] : Array.from(state.values());
    for (const entry of entries) if (entry instanceof File) transfer.items.add(entry);
    this.query<HTMLInputElement>('input').files = transfer.files;
    this.selectedFiles = Array.from(transfer.files);
    this.sync();
  }
}

define('koma-upload', KomaUpload);
