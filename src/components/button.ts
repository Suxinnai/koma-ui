import { KomaFormElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonType = 'button' | 'submit' | 'reset';

export class KomaButton extends KomaFormElement {
  static observedAttributes = ['disabled', 'required', 'name', 'value', 'label', 'aria-label', 'variant', 'type', 'loading', 'size', 'motion'];

  private doneState = false;
  private completionTimer?: number;
  private pressed: 'pointer' | 'keyboard' | null = null;
  private pressedPointer?: number;
  private inkSequence = 0;
  protected override styles = `
    :host { display: inline-block; }
    .stamp { position: relative; display: inline-flex; isolation: isolate; vertical-align: middle; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      position: relative; z-index: 1; min-height: var(--_height); min-width: var(--_height); padding: 8px 17px;
      border: 1px solid var(--_ink); border-radius: var(--_radius); cursor: pointer;
      background: var(--_accent); color: var(--_on-accent); box-shadow: 3px 3px 0 var(--_ink);
      font-weight: 650; transform-origin: 50% 80%;
    }
    button:hover:not(:disabled) { box-shadow: 4px 4px 0 var(--_ink); }
    button[data-variant="secondary"] { background: var(--_paper); color: var(--_ink); }
    button[data-variant="ghost"] { background: transparent; color: var(--_ink); box-shadow: none; }
    button[data-variant="danger"] { background: var(--_danger); border-color: var(--_danger); color: var(--koma-danger-ink, #fff); }
    button:disabled { box-shadow: none; opacity: .55; }
    button[aria-busy="true"] { cursor: progress; opacity: .8; }
    .spinner { width: 14px; height: 14px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin calc(.7s / var(--koma-motion-rate, 1)) linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    :host([motion="off"]) .spinner, :host([data-koma-still]) .spinner { animation: none; }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
    button[data-done="true"] { background: var(--_ink); color: var(--_paper); }
    button[data-done="true"][data-variant="danger"] { background: var(--_danger); color: var(--koma-danger-ink, #fff); }
    .result { display: inline-flex; align-items: center; gap: 5px; position: relative; font-size: .85em; font-weight: 600; white-space: nowrap; }
    .result[hidden] { display: none; }
    .check-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .completion-mark { width: 18px; height: 18px; overflow: visible; flex: none; }
    .check { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
    .glint { position: absolute; width: 20px; height: 20px; left: 8px; top: -12px; opacity: 0; overflow: visible; fill: currentColor; pointer-events: none; }
    .ink-layer { position: absolute; inset: 0; z-index: 0; pointer-events: none; color: var(--_ink); }
    .ink-layer svg { position: absolute; overflow: visible; pointer-events: none; }
    .imprint { inset: -5px -7px; width: calc(100% + 14px); height: calc(100% + 10px); opacity: 0; fill: currentColor; transform-origin: 48% 60%; }
    .ink-left { left: -66px; top: 50%; width: 112px; height: 96px; transform: translateY(-50%); }
    .ink-right { right: -61px; top: 50%; width: 108px; height: 96px; transform: translateY(-50%); }
    .ink-cloud, .wedge, .fragments, .stamp-mark { opacity: 0; transform-box: fill-box; transform-origin: center; }
    .ink-cloud, .fragments { fill: currentColor; }
    .wedge { fill: var(--_accent); stroke: currentColor; stroke-width: 1.5; stroke-linejoin: bevel; }
    .stamp[data-variant="danger"] .wedge { fill: var(--_danger); }
    .stamp-mark { fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: square; stroke-linejoin: miter; }
  `;

  protected override render(): string {
    return `<span class="stamp">
      <span class="ink-layer" aria-hidden="true" hidden>
        <svg class="imprint" viewBox="0 0 100 40" preserveAspectRatio="none" focusable="false"><path d="M3 4 24 2 27 4 69 1 72 3 96 2 98 14 96 17 100 34 81 37 76 35 43 39 38 36 4 38 6 27 1 23Z"/></svg>
        <svg class="ink-left" viewBox="0 0 112 96" focusable="false">
          <path class="ink-cloud cloud-left" d="M89 39 57 29 61 36 29 23 36 38 13 35 31 49 20 55 48 58 36 70 69 60 91 62Z"/>
          <path class="wedge wedge-left" d="M53 40 24 29 42 47 27 51 65 55Z"/>
          <g class="fragments fragments-left"><path d="m14 25 7 2-3 5-6-3Zm8 42 9-3-3 7-7 2ZM5 48l6-2 2 4-7 2Z"/><path d="m44 17 4 2-2 6-4-3Z"/></g>
          <path class="stamp-mark" d="m49 12 10-2m-5 1 2 10m8-12 1 11m7-12-7 6 9 4m5-12 1 7m1 4 .1 1"/>
        </svg>
        <svg class="ink-right" viewBox="0 0 108 96" focusable="false">
          <path class="ink-cloud cloud-right" d="M18 35 49 31 44 38 75 27 69 40 94 38 79 49 96 57 70 57 82 70 55 61 56 67 19 58Z"/>
          <path class="wedge wedge-right" d="m48 46 36-12-15 15 17 5-40 2Z"/>
          <g class="fragments fragments-right"><path d="m90 28 7-4 4 5-8 3Zm5 38 7 2-1 5-8-4ZM73 76l6-3 3 6-8 2Z"/><path d="m57 20 5 2-2 5-4-2Z"/></g>
        </svg>
      </span>
      <button part="control" type="button"><span class="spinner" aria-hidden="true" hidden></span><slot name="icon"></slot><slot></slot><span class="result" aria-live="polite" hidden><span class="check-text">✓ </span><svg class="completion-mark" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path class="check" pathLength="1" d="m3 10 5 5L18 4"/></svg><span class="result-label"></span><svg class="glint" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m10 0 2 7 7 3-7 2-2 8-2-8-8-2 8-3Z"/></svg></span></button>
    </span>`;
  }

  protected override bind(): void {
    const button = this.query<HTMLButtonElement>('button');
    this.listen(this.query('slot[name="icon"]'), 'slotchange', () => this.sync());
    this.listen(button, 'pointerdown', (event) => {
      if (!(event instanceof PointerEvent) || event.button !== 0 || !event.isPrimary || button.disabled) return;
      this.pressedPointer = event.pointerId;
      this.press('pointer');
    });
    this.listen(document, 'pointerup', (event) => {
      if (event instanceof PointerEvent && this.pressed === 'pointer' && event.pointerId === this.pressedPointer) this.cancelPress();
    });
    this.listen(button, 'pointerleave', () => this.cancelPress());
    this.listen(button, 'pointercancel', () => this.cancelPress());
    this.listen(button, 'lostpointercapture', () => this.cancelPress());
    this.listen(button, 'blur', () => this.cancelPress());
    this.listen(window, 'blur', () => this.cancelPress());
    this.listen(button, 'keydown', (event) => {
      if (event instanceof KeyboardEvent && (event.key === ' ' || event.key === 'Enter') && !event.repeat && !button.disabled) this.press('keyboard');
    });
    this.listen(button, 'keyup', (event) => {
      if (event instanceof KeyboardEvent && (event.key === ' ' || event.key === 'Enter') && this.pressed === 'keyboard') this.cancelPress();
    });
    this.listen(document, 'koma:motionchange', () => this.stopMotion());
    this.listen(button, 'click', (event) => {
      if (this.disabled || this.loading) {
        event.preventDefault();
        return;
      }
      // Do this before consumer listeners: a synchronous done() owns the new pose.
      this.reset();
      this.impact();
      // Microtasks can run between native listeners; wait for the entire event dispatch.
      setTimeout(() => {
        if (event.defaultPrevented || !this.isConnected || this.disabled || this.loading) return;
        const form = this.form;
        if (!form || this.type === 'button') return;
        // A control named/id="reset" or "requestSubmit" can shadow the form's methods.
        if (this.type === 'submit') HTMLFormElement.prototype.requestSubmit.call(form);
        else HTMLFormElement.prototype.reset.call(form);
      }, 0);
    });
  }

  protected override sync(): void {
    this.stopMotion();
    const button = this.query<HTMLButtonElement>('button');
    button.disabled = this.disabled || this.loading;
    button.setAttribute('aria-busy', String(this.loading));
    this.query('.spinner').hidden = !this.loading;
    const icon = this.query<HTMLSlotElement>('slot[name="icon"]');
    icon.hidden = this.loading || icon.assignedNodes().length === 0;
    button.type = 'button';
    button.dataset.variant = this.variant;
    button.dataset.done = String(this.doneState);
    this.query('.stamp').dataset.variant = this.variant;
    const label = this.getAttribute('aria-label') || this.getAttribute('label');
    if (label) button.setAttribute('aria-label', label);
    else button.removeAttribute('aria-label');
    button.setAttribute('aria-disabled', String(button.disabled));
    this.query('.result').hidden = !this.doneState;
    this.query('.result-label').textContent = this.doneState ? '已完成' : '';
  }

  private stopMotion(): void {
    this.pressed = null;
    this.pressedPointer = undefined;
    cancelMotion(this.root);
    this.inkSequence++;
    this.query('.ink-layer').hidden = true;
  }

  private cancelPress(): void {
    if (this.pressed) this.stopMotion();
  }

  private press(source: 'pointer' | 'keyboard'): void {
    const pointer = this.pressedPointer;
    this.reset();
    this.pressed = source;
    this.pressedPointer = source === 'pointer' ? pointer : undefined;
    if (!motionEnabled(this)) return;
    const strong = richMotion(this) && (this.variant === 'primary' || this.variant === 'danger');
    animateMotion(this, this.query('button'), [
      { transform: 'none' },
      { transform: strong ? 'translate(3px, 6px) rotate(-2deg) scale(1.04, .72)' : 'translate(2px, 2px) scale(.99, .96)', boxShadow: '0 0 0 var(--_ink)' },
    ], { duration: strong ? 135 : 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
  }

  private impact(): void {
    if (!motionEnabled(this)) return;
    const button = this.query('button');
    const strong = richMotion(this) && (this.variant === 'primary' || this.variant === 'danger');
    if (!strong) {
      const ghost = this.variant === 'ghost';
      animateMotion(this, button, [
        { transform: ghost ? 'translateX(-2px)' : 'translate(2px, 2px) scale(.99, .97)' },
        { transform: ghost ? 'translateX(1px)' : 'translate(-1px, -1px)', offset: .48 },
        { transform: 'none' },
      ], { duration: ghost ? 190 : 245, easing: 'cubic-bezier(.2,.7,.25,1)' });
      return;
    }
    const sequence = this.inkSequence;
    const ink = this.query('.ink-layer');
    ink.hidden = false;
    const invert = this.variant === 'primary';
    animateMotion(this, button, [
      { transform: 'translate(3px, 6px) rotate(-2deg) scale(1.04, .72)', boxShadow: '0 0 0 var(--_ink)' },
      { transform: 'translate(-1px, -3px) rotate(-3deg) scale(.96, 1.18)', boxShadow: '5px 6px 0 var(--_ink)', ...(invert ? { backgroundColor: 'var(--_ink)', color: 'var(--_paper)' } : {}), offset: .16 },
      { transform: 'translate(1px, 1px) rotate(.8deg) scale(.99, .98)', offset: .38 },
      { transform: 'translate(-.5px, -.5px) rotate(-.35deg) scale(1.008, 1.01)', offset: .64 },
      { transform: 'none' },
    ], { duration: 510, easing: 'cubic-bezier(.2,.65,.25,1)' });
    const play = (selector: string, frames: Keyframe[], duration: number, delay = 0) => {
      const target = this.root.querySelector(selector);
      return target ? animateMotion(this, target, frames, { duration, delay, easing: 'cubic-bezier(.16,.72,.24,1)' }) : undefined;
    };
    play('.imprint', [
      { opacity: 0, transform: 'translate(2px, 3px) scale(.98, .85)' },
      { opacity: .95, transform: 'translate(-1px, 1px) rotate(-1deg) scale(1.025, 1.06)', offset: .2 },
      { opacity: .55, transform: 'translate(1px, 2px) scale(1.01, 1.01)', offset: .45 },
      { opacity: 0, transform: 'translate(2px, 2px) scale(1.02, .95)' },
    ], 340);
    play('.cloud-left', [
      { opacity: 0, transform: 'translate(23px, 3px) scale(.4, .7)' },
      { opacity: 1, transform: 'translate(-2px, -1px) scale(1.04, 1)', offset: .19 },
      { opacity: 1, transform: 'translate(-5px, 0) scale(1, .93)', offset: .42 },
      { opacity: 0, transform: 'translate(-12px, 5px) scale(.8, .55)' },
    ], 410);
    play('.cloud-right', [
      { opacity: 0, transform: 'translate(-19px, -2px) scale(.4, .6)' },
      { opacity: 1, transform: 'translate(1px, 1px) scale(1, 1.1)', offset: .21 },
      { opacity: .85, transform: 'translate(5px, 3px) scale(.97, 1)', offset: .46 },
      { opacity: 0, transform: 'translate(12px, 8px) scale(.7, .55)' },
    ], 430, 15);
    play('.wedge-left', [
      { opacity: 0, transform: 'translate(16px, 4px) scale(.3)' },
      { opacity: 1, transform: 'translate(-3px, -2px) rotate(-8deg)', offset: .24 },
      { opacity: 0, transform: 'translate(-17px, -9px) rotate(-18deg) scale(.6)' },
    ], 390, 30);
    play('.wedge-right', [
      { opacity: 0, transform: 'translate(-14px, -3px) scale(.3)' },
      { opacity: 1, transform: 'translate(4px, 1px) rotate(7deg)', offset: .24 },
      { opacity: 0, transform: 'translate(17px, 7px) rotate(19deg) scale(.55)' },
    ], 420, 35);
    play('.stamp-mark', [
      { opacity: 0, transform: 'translate(6px, 9px) rotate(-12deg) scale(.6)' },
      { opacity: 1, transform: 'translate(0, 0) rotate(-7deg) scale(1.1)', offset: .22 },
      { opacity: 1, transform: 'translate(-1px, -1px) rotate(-7deg)', offset: .55 },
      { opacity: 0, transform: 'translate(-3px, -6px) rotate(-10deg) scale(.95)' },
    ], 450, 35);
    play('.fragments-left', [
      { opacity: 0, transform: 'translate(15px, 2px) scale(.3)' },
      { opacity: 1, transform: 'translate(-3px, -3px)', offset: .2 },
      { opacity: .8, transform: 'translate(-9px, 0) rotate(-8deg) scale(.8)', offset: .48 },
      { opacity: 0, transform: 'translate(-17px, 11px) rotate(-20deg) scale(.25)' },
    ], 550, 65);
    const finish = play('.fragments-right', [
      { opacity: 0, transform: 'translate(-14px, -1px) scale(.3)' },
      { opacity: 1, transform: 'translate(3px, -3px)', offset: .2 },
      { opacity: .75, transform: 'translate(10px, 2px) rotate(12deg) scale(.75)', offset: .5 },
      { opacity: 0, transform: 'translate(18px, 13px) rotate(24deg) scale(.2)' },
    ], 570, 80);
    finish?.addEventListener('finish', () => {
      if (sequence === this.inkSequence) ink.hidden = true;
    }, { once: true });
  }

  get variant(): ButtonVariant {
    const value = this.getAttribute('variant');
    return value === 'secondary' || value === 'ghost' || value === 'danger' ? value : 'primary';
  }
  set variant(value: ButtonVariant) { this.setAttribute('variant', value); }

  get type(): ButtonType {
    const value = this.getAttribute('type');
    return value === 'submit' || value === 'reset' ? value : 'button';
  }
  set type(value: ButtonType) { this.setAttribute('type', value); }

  get loading(): boolean { return this.hasAttribute('loading'); }
  set loading(value: boolean) { this.toggleAttribute('loading', Boolean(value)); }

  done(hold = 1800): void {
    clearTimeout(this.completionTimer);
    this.completionTimer = undefined;
    this.doneState = true;
    if (this.mounted) {
      this.sync();
      if (!this.disabled && !this.loading && motionEnabled(this)) {
        const check = this.root.querySelector('.check');
        if (check) animateMotion(this, check, [
          { strokeDasharray: '1', strokeDashoffset: '1', transform: 'translate(-2px, -1px)' },
          { strokeDasharray: '1', strokeDashoffset: '0', transform: 'translate(1px, 1px)', offset: .72 },
          { strokeDasharray: '1', strokeDashoffset: '0', transform: 'none' },
        ], { duration: richMotion(this) ? 330 : 170, easing: 'cubic-bezier(.22,.72,.3,1)' });
        if (richMotion(this)) {
          animateMotion(this, this.query('button'), [
            { transform: 'translateY(-3px) rotate(-.8deg)' },
            { transform: 'translate(1px, 2px) rotate(.4deg) scale(1.015, .97)', offset: .5 },
            { transform: 'none' },
          ], { duration: 330, easing: 'cubic-bezier(.2,.7,.25,1)' });
          const glint = this.root.querySelector('.glint');
          if (glint) animateMotion(this, glint, [
            { opacity: 0, transform: 'scale(.15) rotate(-20deg)' },
            { opacity: 1, transform: 'scale(1) rotate(0)', offset: .35 },
            { opacity: 0, transform: 'scale(.2) rotate(30deg)' },
          ], { duration: 230, delay: 190, easing: 'ease-out' });
        }
      }
    }
    if (hold > 0) this.completionTimer = window.setTimeout(() => this.reset(), hold);
  }

  reset(): void {
    clearTimeout(this.completionTimer);
    this.completionTimer = undefined;
    this.doneState = false;
    if (this.mounted) this.sync();
  }

  formResetCallback(): void { this.reset(); }

  override disconnectedCallback(): void {
    this.stopMotion();
    clearTimeout(this.completionTimer);
    this.completionTimer = undefined;
    this.doneState = false;
    super.disconnectedCallback();
  }
}

define('koma-button', KomaButton);
