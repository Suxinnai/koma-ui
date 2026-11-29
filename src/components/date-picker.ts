import { define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';
import { KomaTemporalControl } from '../core/temporal-control.js';

interface CalendarDate { year: number; month: number; day: number }

function monthDays(year: number, month: number): number {
  return month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : (month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31);
}

function parseDate(value: string | null): CalendarDate | undefined {
  const match = value?.match(/^(\d{4,})-(\d{2})-(\d{2})$/);
  if (!match) return;
  const [, y, m, d] = match;
  const year = Number(y), month = Number(m), day = Number(d);
  if (!Number.isSafeInteger(year) || year < 1 || month < 1 || month > 12 || day < 1 || day > monthDays(year, month)) return;
  return { year, month, day };
}

function isoDate(date: CalendarDate): string {
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

function monthIndex(date: CalendarDate): number { return (date.year - 1) * 12 + date.month - 1; }

function shiftMonth(date: CalendarDate, amount: number): CalendarDate {
  const index = Math.max(0, monthIndex(date) + amount);
  const year = Math.floor(index / 12) + 1, month = index % 12 + 1;
  return { year, month, day: Math.min(date.day, monthDays(year, month)) };
}

// Civil arithmetic avoids DST, UTC/local conversion and Date's special 0–99 year constructor.
function shiftDay(date: CalendarDate, amount: number): CalendarDate {
  let { year, month, day } = date;
  day += amount;
  while (day < 1) {
    if (--month < 1) { month = 12; year--; }
    day += monthDays(year, month);
  }
  while (day > monthDays(year, month)) {
    day -= monthDays(year, month);
    if (++month > 12) { month = 1; year++; }
  }
  return { year, month, day };
}

function weekday(date: CalendarDate): number {
  const year = date.year - 1;
  let days = 365 * year + Math.floor(year / 4) - Math.floor(year / 100) + Math.floor(year / 400) + date.day;
  for (let month = 1; month < date.month; month++) days += monthDays(date.year, month);
  return days % 7;
}

function localToday(): CalendarDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function calendarStamp(date: CalendarDate): Date {
  const stamp = new Date(0);
  stamp.setUTCFullYear(date.year, date.month - 1, date.day);
  return stamp;
}

/** Native segmented date editing, with an owned six-week paper calendar. */
export class KomaDatePicker extends KomaTemporalControl {
  private view?: CalendarDate;
  private focusedDate?: CalendarDate;
  private weekStart = 0;

  constructor() {
    super('date', '日期');
    this.styles += `
      .calendar-header { display: grid; grid-template-columns: 34px minmax(0, 1fr) 34px; gap: 8px; align-items: center; margin-block-end: 12px; }
      .calendar-heading { position: relative; min-width: 0; margin: 0; padding: 4px 0 7px; text-align: center; font-size: 15px; font-weight: 750; line-height: 1.3; overflow-wrap: anywhere; }
      .calendar-heading::after { position: absolute; content: ''; inset: auto calc(50% - 13px) 0; height: 2px; background: var(--_ink); transform: rotate(-3deg); }
      .picker-panel .calendar-nav, .picker-panel .calendar-action { appearance: none; border: 1px solid var(--_line); border-radius: 3px 6px 3px 5px; background: var(--_paper); box-shadow: 1px 1px 0 var(--_line); }
      .calendar-nav { display: grid; place-items: center; min-width: 0; width: 34px; height: 34px; padding: 7px; }
      .calendar-nav svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.6; }
      .calendar-grid { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 3px; font-variant-numeric: tabular-nums; }
      .calendar-grid th { height: 25px; padding: 0; color: var(--_muted); font-size: 11px; font-weight: 650; text-align: center; overflow-wrap: anywhere; }
      .calendar-grid td { position: relative; height: 34px; padding: 0; text-align: center; }
      .picker-panel .calendar-day { appearance: none; position: relative; display: grid; place-items: center; width: 100%; min-width: 0; height: 34px; padding: 0 1px; border: 1px solid transparent; border-radius: 3px 6px 3px 5px; background: transparent; font-size: 13px; line-height: 1; }
      .calendar-day[data-outside] { color: var(--_muted); }
      .picker-panel .calendar-day[aria-disabled="true"] { color: var(--_muted); text-decoration: line-through; text-decoration-thickness: 1px; cursor: not-allowed; }
      .calendar-day[aria-current="date"]::after { position: absolute; content: ''; inset: auto calc(50% - 7px) 4px; height: 2px; background: currentColor; transform: rotate(-7deg); }
      .picker-panel [aria-selected="true"] .calendar-day { border-color: var(--_ink); background: var(--_accent); color: var(--_on-accent); box-shadow: 1px 1px 0 var(--_ink); font-weight: 750; }
      .picker-panel .calendar-day:hover:not([aria-disabled="true"]), .picker-panel .calendar-nav:hover:not(:disabled), .picker-panel .calendar-action:hover:not(:disabled) { border-color: var(--_ink); background: color-mix(in srgb, var(--_accent) 27%, var(--_paper)); }
      .picker-panel button:focus-visible { outline: 2px solid var(--_ink); outline-offset: 2px; z-index: 1; }
      .picker-panel .calendar-nav:disabled, .picker-panel .calendar-action:disabled { opacity: .42; box-shadow: none; }
      .calendar-footer { display: flex; flex-wrap: wrap; gap: 8px; margin-block-start: 12px; padding-block-start: 12px; border-block-start: 1px dashed var(--_line); }
      .calendar-action { min-height: 32px; min-width: 0; padding: 5px 10px; font-size: 12px; }
      .calendar-action[data-picker-close] { margin-inline-start: auto; }
      .calendar-help { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
      @media (max-width: 360px) { .picker-panel { padding: 10px; } .calendar-grid { border-spacing: 2px; } .calendar-footer { gap: 6px; } }
    `;
  }

  protected renderPickerContents(): string {
    const weekdays = Array.from({ length: 7 }, () => '<th role="columnheader" scope="col"></th>').join('');
    const rows = Array.from({ length: 6 }, (_, row) => `<tr role="row">${Array.from({ length: 7 }, (_, column) => `<td role="gridcell"><button type="button" class="calendar-day" tabindex="-1" data-day-index="${row * 7 + column}"></button></td>`).join('')}</tr>`).join('');
    return `<div class="calendar-header"><button class="calendar-nav" type="button" data-month="-1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5"/></svg></button><h2 class="calendar-heading" id="calendar-heading" aria-live="polite" aria-atomic="true"></h2><button class="calendar-nav" type="button" data-month="1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button></div><p id="calendar-help" class="calendar-help"></p><table class="calendar-grid" role="grid" aria-labelledby="calendar-heading" aria-describedby="calendar-help"><thead><tr role="row">${weekdays}</tr></thead><tbody>${rows}</tbody></table><div class="calendar-footer"><button class="calendar-action" type="button" data-calendar-action="clear"></button><button class="calendar-action" type="button" data-calendar-action="today"></button><button class="calendar-action" type="button" data-picker-close></button></div>`;
  }

  protected bindPickerContents(): void {
    this.listen(this.pickerPanel, 'click', event => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null;
      if (!button || button.disabled || event.defaultPrevented || !this.pickerOpen) return;
      if (button.dataset.date) {
        if (button.getAttribute('aria-disabled') !== 'true') this.commitPickerValue(button.dataset.date);
      } else if (button.dataset.month) this.moveMonth(Number(button.dataset.month));
      else if (button.dataset.calendarAction === 'clear') this.commitPickerValue('');
      else if (button.dataset.calendarAction === 'today') this.commitPickerValue(isoDate(localToday()));
    });
    this.listen(this.query('.calendar-grid'), 'focusin', event => {
      const button = event.target as HTMLElement;
      const date = parseDate(button.dataset.date || null);
      if (!date) return;
      this.focusedDate = date;
      for (const day of this.root.querySelectorAll<HTMLButtonElement>('.calendar-day')) day.tabIndex = day === button ? 0 : -1;
    });
    this.listen(this.query('.calendar-grid'), 'keydown', event => {
      const key = event as KeyboardEvent;
      const button = event.target as HTMLButtonElement;
      const date = parseDate(button.dataset.date || null);
      if (!date || key.defaultPrevented || key.ctrlKey || key.metaKey || key.isComposing) return;
      let next: CalendarDate;
      switch (key.key) {
        case 'ArrowLeft': next = shiftDay(date, -1); break;
        case 'ArrowRight': next = shiftDay(date, 1); break;
        case 'ArrowUp': next = shiftDay(date, -7); break;
        case 'ArrowDown': next = shiftDay(date, 7); break;
        case 'Home': next = shiftDay(date, -((weekday(date) - this.weekStart + 7) % 7)); break;
        case 'End': next = shiftDay(date, 6 - ((weekday(date) - this.weekStart + 7) % 7)); break;
        case 'PageUp': next = shiftMonth(date, key.altKey ? -12 : -1); break;
        case 'PageDown': next = shiftMonth(date, key.altKey ? 12 : 1); break;
        case 'Enter': case ' ':
          key.preventDefault();
          if (button.getAttribute('aria-disabled') !== 'true') this.commitPickerValue(isoDate(date));
          return;
        default: return;
      }
      key.preventDefault();
      if (next.year < 1) return;
      this.setFocusedDate(next);
    });
  }

  protected syncPickerContents(opening: boolean): void {
    const locale = this.calendarLocale();
    const chinese = locale.toLowerCase().startsWith('zh');
    const localeInfo = new Intl.Locale(locale) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } };
    this.weekStart = ((localeInfo.getWeekInfo?.() ?? localeInfo.weekInfo)?.firstDay ?? 7) % 7;
    const selected = parseDate(this.pickerControl.value);
    const today = localToday();
    if (opening || !this.view || !this.focusedDate) {
      this.focusedDate = this.openingDate(selected ?? today);
      this.view = { ...this.focusedDate, day: 1 };
    }
    const view = this.view!;
    const heading = this.formatDate(view, new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', calendar: 'gregory', timeZone: 'UTC' }));
    this.query('#calendar-heading').textContent = heading;
    this.query('#calendar-help').textContent = chinese
      ? '方向键按天或周移动，Home 和 End 移至周首尾，PageUp 和 PageDown 翻月，Alt 加翻页键翻年。不可选日期可聚焦阅读，但不能选择。Enter 或空格选择，Escape 取消。'
      : 'Arrow keys move by day or week; Home and End move to week edges; PageUp and PageDown change month, with Alt to change year. Unavailable dates remain focusable for reading, but cannot be selected. Enter or Space chooses; Escape cancels.';
    const headers = this.root.querySelectorAll<HTMLElement>('.calendar-grid th');
    const narrowWeekday = new Intl.DateTimeFormat(locale, { weekday: 'narrow', calendar: 'gregory', timeZone: 'UTC' });
    const longWeekday = new Intl.DateTimeFormat(locale, { weekday: 'long', calendar: 'gregory', timeZone: 'UTC' });
    headers.forEach((header, index) => {
      const date = shiftDay({ year: 2026, month: 11, day: 1 }, (this.weekStart + index) % 7);
      header.textContent = this.formatDate(date, narrowWeekday);
      header.setAttribute('aria-label', this.formatDate(date, longWeekday));
    });
    const first = shiftDay(view, -((weekday(view) - this.weekStart + 7) % 7));
    const number = new Intl.NumberFormat(locale, { useGrouping: false });
    const fullDate = new Intl.DateTimeFormat(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', calendar: 'gregory', timeZone: 'UTC' });
    const focusValue = isoDate(this.focusedDate!);
    const selectedValue = selected ? isoDate(selected) : '';
    const todayValue = isoDate(today);
    for (const [index, button] of this.root.querySelectorAll<HTMLButtonElement>('.calendar-day').entries()) {
      const date = shiftDay(first, index);
      const value = date.year > 0 ? isoDate(date) : '';
      const allowed = Boolean(value) && this.pickerValueAllowed(value);
      button.dataset.date = value;
      button.textContent = value ? number.format(date.day) : '';
      button.setAttribute('aria-label', value ? this.formatDate(date, fullDate) : (chinese ? '无日期' : 'No date'));
      button.setAttribute('aria-disabled', String(!allowed));
      button.disabled = !value;
      button.tabIndex = value === focusValue ? 0 : -1;
      button.toggleAttribute('data-outside', date.month !== view.month || date.year !== view.year);
      if (value === todayValue) button.setAttribute('aria-current', 'date');
      else button.removeAttribute('aria-current');
      button.parentElement!.setAttribute('aria-selected', String(Boolean(value) && value === selectedValue));
    }
    const previous = this.query<HTMLButtonElement>('[data-month="-1"]');
    const next = this.query<HTMLButtonElement>('[data-month="1"]');
    previous.setAttribute('aria-label', chinese ? '上个月' : 'Previous month');
    next.setAttribute('aria-label', chinese ? '下个月' : 'Next month');
    previous.disabled = monthIndex(view) === 0 || !this.monthInRange(shiftMonth(view, -1));
    next.disabled = !this.monthInRange(shiftMonth(view, 1));
    this.query('[data-calendar-action="clear"]').textContent = chinese ? '清空' : 'Clear';
    const todayButton = this.query<HTMLButtonElement>('[data-calendar-action="today"]');
    todayButton.textContent = chinese ? '今天' : 'Today';
    todayButton.disabled = !this.pickerValueAllowed(todayValue);
    this.query('[data-picker-close]').textContent = chinese ? '取消' : 'Cancel';
  }

  protected focusPickerContents(): void {
    this.query<HTMLButtonElement>('.calendar-day[tabindex="0"]').focus({ preventScroll: true });
  }

  private calendarLocale(): string {
    const language = this.closest('[lang]')?.getAttribute('lang') || this.ownerDocument.documentElement.lang || navigator.language;
    try { return new Intl.Locale(language).toString(); }
    catch { return navigator.language || 'en'; }
  }

  private formatDate(date: CalendarDate, formatter: Intl.DateTimeFormat): string {
    const stamp = calendarStamp(date);
    if (Number.isFinite(stamp.getTime())) return formatter.format(stamp);
    // Native implementations may accept years outside Date's timestamp range.
    const options = formatter.resolvedOptions();
    const number = new Intl.NumberFormat(options.locale, { useGrouping: false });
    const month = new Intl.DateTimeFormat(options.locale, { month: (options.month as Intl.DateTimeFormatOptions['month']) || 'long', calendar: 'gregory', timeZone: 'UTC' }).format(calendarStamp({ ...date, year: 2000 }));
    return `${options.day ? `${number.format(date.day)} ` : ''}${month} ${number.format(date.year)}`;
  }

  private openingDate(date: CalendarDate): CalendarDate {
    const min = parseDate(this.pickerControl.min), max = parseDate(this.pickerControl.max);
    if (min && (monthIndex(date) < monthIndex(min) || (monthIndex(date) === monthIndex(min) && date.day < min.day))) date = min;
    if (max && (monthIndex(date) > monthIndex(max) || (monthIndex(date) === monthIndex(max) && date.day > max.day))) date = max;
    return date;
  }

  private monthInRange(date: CalendarDate): boolean {
    const min = parseDate(this.pickerControl.min), max = parseDate(this.pickerControl.max);
    return (!min || monthIndex(date) >= monthIndex(min)) && (!max || monthIndex(date) <= monthIndex(max));
  }

  private moveMonth(amount: number): void {
    const next = shiftMonth({ ...this.view!, day: Math.min(this.focusedDate!.day, monthDays(this.view!.year, this.view!.month)) }, amount);
    if (this.monthInRange(next)) this.setFocusedDate(next);
  }

  private setFocusedDate(date: CalendarDate): void {
    const previous = monthIndex(this.view!);
    this.focusedDate = date;
    this.view = { ...date, day: 1 };
    this.syncPickerContents(false);
    this.focusPickerContents();
    const direction = Math.sign(monthIndex(date) - previous);
    if (!direction) return;
    const grid = this.query('.calendar-grid');
    cancelMotion(grid);
    animateMotion(this, grid, richMotion(this)
      ? [{ transform: `translateX(${direction * 5}px)`, opacity: .72, clipPath: 'inset(0 1% 0 1%)' }, { transform: 'none', opacity: 1, clipPath: 'inset(0)' }]
      : [{ opacity: .82 }, { opacity: 1 }], { duration: richMotion(this) ? 190 : 100, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }
}

define('koma-date-picker', KomaDatePicker);
