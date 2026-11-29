import { define } from '../core/element.js';
import { KomaTemporalControl } from '../core/temporal-control.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

type TimePart = 'hour' | 'minute' | 'second';
const pad = (value: number): string => String(value).padStart(2, '0');

/** Native local-time editing and form semantics, with an owned paper draft panel. */
export class KomaTimePicker extends KomaTemporalControl {
  private pending = { hour: 0, minute: 0, second: 0, millisecond: '000' };
  private seconds = false;
  private fractions = false;

  constructor() {
    super('time', '时间');
    this.styles += `
      .time-heading { display: flex; align-items: center; gap: 10px; padding-block-end: 10px; }
      .time-clock { flex: none; width: 34px; height: 34px; padding: 3px; border: 1px solid var(--_ink); border-radius: 50% 46% 50% 44%; background: var(--_accent); color: var(--_on-accent); }
      .time-clock path { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; }
      .time-title { font-size: 12px; font-weight: 750; letter-spacing: .12em; }
      .time-preview { display: block; font-size: 22px; font-weight: 750; line-height: 1.3; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      .time-rule { height: 3px; margin-block-end: 12px; background: var(--_ink); transform-origin: left; clip-path: polygon(0 0, 100% 20%, 98% 100%, 0 75%); }
      .time-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .time-columns[data-seconds] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .time-column { min-width: 0; }
      .time-column[hidden], .time-precision[hidden] { display: none; }
      .time-column-label { display: block; margin-block-end: 6px; color: var(--_muted); font-size: 11px; font-weight: 750; letter-spacing: .08em; }
      .time-list { display: grid; gap: 3px; max-height: 150px; padding: 4px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; border: 1px solid var(--_line); border-radius: 2px 5px 2px 5px; background: repeating-linear-gradient(transparent 0 33px, color-mix(in srgb, var(--_ink) 6%, transparent) 33px 34px); }
      .time-option { appearance: none; min-width: 0; width: 100%; min-height: 31px; padding: 5px 3px; border: 1px solid transparent; border-radius: 2px 4px 2px 3px; background: transparent; font-weight: 650 !important; font-variant-numeric: tabular-nums; }
      .time-option:hover { border-color: var(--_line); background: color-mix(in srgb, var(--_accent) 25%, var(--_paper)); }
      .time-option[aria-selected="true"] { border-color: var(--_ink); background: var(--_accent); color: var(--_on-accent); box-shadow: 1px 1px 0 var(--_ink); }
      .picker-panel button:focus-visible, .time-precision input:focus-visible { outline: 2px solid var(--_ink); outline-offset: 2px; }
      .time-precision { display: flex; gap: 10px; align-items: center; margin-block-start: 12px; padding-block-start: 10px; border-block-start: 1px dashed var(--_line); }
      .time-precision label { flex: 1; min-width: 0; font-size: 12px; font-weight: 650; }
      .time-precision small { display: block; color: var(--_muted); font-size: 11px; font-weight: 400; }
      .time-precision input { appearance: none; width: 76px; min-height: 36px; padding: 6px 9px; border: 1px solid var(--_ink); border-radius: 3px 6px 2px 4px; background: var(--_paper); color: var(--_ink); font: 700 16px/1.2 var(--koma-font-family, ui-sans-serif, system-ui, sans-serif); font-variant-numeric: tabular-nums; box-shadow: 2px 2px 0 var(--_accent); }
      .time-precision input[aria-invalid="true"] { border-color: var(--_danger); }
      .time-status { min-height: 2.8em; margin-block: 10px; color: var(--_muted); font-size: 11px; line-height: 1.4; }
      .time-status[data-invalid] { color: var(--_danger); }
      .time-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; padding-block-start: 10px; border-block-start: 1px dashed var(--_line); }
      .time-actions button { appearance: none; min-height: 34px; padding: 6px 11px; border: 1px solid var(--_ink); border-radius: 3px 5px 2px 4px; background: var(--_paper); font-size: 12px; font-weight: 700; }
      .time-actions [data-time-clear] { margin-inline-end: auto; border-color: transparent; text-decoration: underline; text-underline-offset: 3px; }
      .time-actions [data-time-apply] { background: var(--_accent); color: var(--_on-accent); box-shadow: 2px 2px 0 var(--_ink); }
      .time-actions button:hover:not(:disabled) { background: color-mix(in srgb, var(--_accent) 50%, var(--_paper)); }
      .time-actions button:disabled { opacity: .45; box-shadow: none; }
    `;
  }

  protected renderPickerContents(): string {
    const column = (part: TimePart, label: string, count: number): string => `<section class="time-column" data-column="${part}"><span class="time-column-label" id="${part}-label">${label}</span><div class="time-list" role="listbox" aria-labelledby="${part}-label" data-time-list="${part}">${Array.from({ length: count }, (_, value) => `<button type="button" class="time-option" role="option" aria-selected="false" tabindex="-1" data-time-part="${part}" data-time-value="${value}">${pad(value)}</button>`).join('')}</div></section>`;
    return `<header class="time-heading"><svg class="time-clock" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 3v3m11 8h-3M14 25v-3M3 14h3M14 8v6l5 3"/></svg><div><span class="time-title">本地时间 / 24H</span><output class="time-preview" aria-label="待选时间"></output></div></header><div class="time-rule" aria-hidden="true"></div><div class="time-columns">${column('hour', '时', 24)}${column('minute', '分', 60)}${column('second', '秒', 60)}</div><div class="time-precision" hidden><label for="time-millisecond">毫秒<small>000–999 · 1 毫秒 = 0.001 秒</small></label><input id="time-millisecond" type="text" inputmode="numeric" role="spinbutton" aria-valuemin="0" aria-valuemax="999" aria-describedby="time-status" autocomplete="off" spellcheck="false"></div><p id="time-status" class="time-status" role="status" aria-live="polite"></p><footer class="time-actions"><button type="button" data-time-clear>清空</button><button type="button" data-picker-close>取消</button><button type="button" data-time-apply>应用</button></footer>`;
  }

  protected bindPickerContents(): void {
    this.listen(this.pickerPanel, 'click', event => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLButtonElement>('[data-time-part]');
      if (option) {
        const part = option.dataset.timePart as TimePart;
        this.choose(part, Number(option.dataset.timeValue));
      } else if (target?.closest('[data-time-apply]')) {
        const value = this.candidate();
        if (value !== null) this.commitPickerValue(value);
      } else if (target?.closest('[data-time-clear]')) this.commitPickerValue('');
    });
    const precision = this.query<HTMLInputElement>('#time-millisecond');
    this.listen(precision, 'input', event => {
      event.stopPropagation();
      this.pending.millisecond = precision.value;
      this.updateDraft();
      this.markDraft();
    });
    this.listen(precision, 'change', event => event.stopPropagation());
    this.listen(this.pickerPanel, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const option = target?.closest<HTMLButtonElement>('[data-time-part]');
      if (option) {
        const part = option.dataset.timePart as TimePart;
        const current = this.pending[part];
        const maximum = part === 'hour' ? 23 : 59;
        let next: number;
        switch (keyboard.key) {
          case 'ArrowDown': next = (current + 1) % (maximum + 1); break;
          case 'ArrowUp': next = (current + maximum) % (maximum + 1); break;
          case 'Home': next = 0; break;
          case 'End': next = maximum; break;
          case 'ArrowLeft':
          case 'ArrowRight': {
            keyboard.preventDefault();
            const parts: TimePart[] = this.seconds ? ['hour', 'minute', 'second'] : ['hour', 'minute'];
            const direction = keyboard.key === 'ArrowRight' ? 1 : parts.length - 1;
            const nextPart = parts[(parts.indexOf(part) + direction) % parts.length];
            this.focusPart(nextPart);
            return;
          }
          default: return;
        }
        keyboard.preventDefault();
        this.choose(part, next);
        this.focusPart(part);
      } else if (target === precision) {
        let next: number;
        const current = /^\d{1,3}$/.test(precision.value) ? Number(precision.value) : 0;
        switch (keyboard.key) {
          case 'ArrowUp': next = Math.min(999, current + 1); break;
          case 'ArrowDown': next = Math.max(0, current - 1); break;
          case 'PageUp': next = Math.min(999, current + 10); break;
          case 'PageDown': next = Math.max(0, current - 10); break;
          case 'Home': next = 0; break;
          case 'End': next = 999; break;
          case 'Enter': keyboard.preventDefault(); return;
          default: return;
        }
        keyboard.preventDefault();
        this.pending.millisecond = String(next).padStart(3, '0');
        precision.value = this.pending.millisecond;
        this.updateDraft();
        this.markDraft();
      }
    });
  }

  protected syncPickerContents(opening: boolean): void {
    if (opening || !this.pickerOpen) {
      const value = this.pickerControl.value || this.pickerControl.min || '00:00';
      const match = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value);
      this.pending = { hour: Number(match?.[1] || 0), minute: Number(match?.[2] || 0), second: Number(match?.[3] || 0), millisecond: (match?.[4] || '').padEnd(3, '0') };
      this.seconds = Boolean(match?.[3]);
      this.fractions = Boolean(match?.[4]);
    }
    const step = this.pickerControl.step;
    const numericStep = Number(step);
    const constraints = [this.pickerControl.value, this.pickerControl.min, this.pickerControl.max, this.pickerControl.defaultValue];
    this.fractions = this.fractions || step === 'any' || (numericStep > 0 && !Number.isInteger(numericStep)) || constraints.some(value => value.includes('.'));
    this.seconds = this.seconds || this.fractions || (numericStep > 0 && numericStep % 60 !== 0) || constraints.some(value => value.split(':').length > 2);
    this.query('[data-column="second"]').hidden = !this.seconds;
    this.query('.time-columns').toggleAttribute('data-seconds', this.seconds);
    this.query('.time-precision').hidden = !this.fractions;
    this.query<HTMLInputElement>('#time-millisecond').value = this.pending.millisecond;
    this.updateDraft();
  }

  protected focusPickerContents(): void {
    for (const option of this.root.querySelectorAll<HTMLButtonElement>('.time-column:not([hidden]) .time-option[aria-selected="true"]')) {
      const list = option.parentElement!;
      const selected = option.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      list.scrollTop += selected.top - bounds.top - (list.clientHeight - selected.height) / 2;
    }
    this.focusPart('hour');
  }

  private candidate(): string | null {
    if (this.fractions && !/^\d{1,3}$/.test(this.pending.millisecond)) return null;
    const { hour, minute, second, millisecond } = this.pending;
    return `${pad(hour)}:${pad(minute)}${this.seconds ? `:${pad(second)}` : ''}${this.fractions ? `.${millisecond.padStart(3, '0')}` : ''}`;
  }

  private choose(part: TimePart, value: number): void {
    this.pending[part] = value;
    this.updateDraft();
    this.markDraft();
  }

  private updateDraft(): void {
    for (const option of this.root.querySelectorAll<HTMLButtonElement>('[data-time-part]')) {
      const selected = this.pending[option.dataset.timePart as TimePart] === Number(option.dataset.timeValue);
      option.setAttribute('aria-selected', String(selected));
      option.tabIndex = selected ? 0 : -1;
    }
    const value = this.candidate();
    const allowed = value !== null && this.pickerValueAllowed(value);
    this.query('.time-preview').textContent = value ?? `${pad(this.pending.hour)}:${pad(this.pending.minute)}:${pad(this.pending.second)}.---`;
    this.query<HTMLButtonElement>('[data-time-apply]').disabled = !allowed;
    const status = this.query('#time-status');
    status.toggleAttribute('data-invalid', !allowed);
    const constraints: string[] = [];
    if (this.pickerControl.min) constraints.push(`最早 ${this.pickerControl.min}`);
    if (this.pickerControl.max) constraints.push(`最晚 ${this.pickerControl.max}`);
    if (this.pickerControl.min && this.pickerControl.max && this.pickerControl.min > this.pickerControl.max) constraints.push('跨午夜范围');
    constraints.push(this.pickerControl.step === 'any' ? '任意毫秒精度' : `步长 ${Number(this.pickerControl.step) > 0 ? this.pickerControl.step : '60'} 秒`);
    status.textContent = value === null ? '请输入 0–999 的整数毫秒。尚未更改原时间。' : `${allowed ? '应用后生效' : '待选时间不符合原生范围或步长，请调整各列'} · ${constraints.join(' · ')}`;
    const precision = this.query<HTMLInputElement>('#time-millisecond');
    precision.setAttribute('aria-invalid', String(value === null));
    if (value === null) precision.removeAttribute('aria-valuenow');
    else precision.setAttribute('aria-valuenow', String(Number(this.pending.millisecond)));
  }

  private focusPart(part: TimePart): void {
    const option = this.query<HTMLButtonElement>(`[data-time-part="${part}"][aria-selected="true"]`);
    option.focus({ preventScroll: true });
    option.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private markDraft(): void {
    const rule = this.query('.time-rule');
    cancelMotion(rule);
    animateMotion(this, rule, richMotion(this)
      ? [{ transform: 'scaleX(.7)', opacity: .5 }, { transform: 'scaleX(1)', opacity: 1 }]
      : [{ opacity: .65 }, { opacity: 1 }], { duration: richMotion(this) ? 180 : 100, easing: 'ease-out' });
  }
}

define('koma-time-picker', KomaTimePicker);
