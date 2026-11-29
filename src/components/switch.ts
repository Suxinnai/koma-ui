import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

let gelSequence = 0;

interface GelPose {
  travel: string;
  body: string;
  fluid: string;
  fill: string;
  position: number;
}

export class KomaSwitch extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'checked', 'motion'];
  private currentChecked?: boolean;
  private currentValue?: string;
  private readonly clipId = `koma-gel-${++gelSequence}`;
  protected override styles = `
    label { display: inline-flex; align-items: center; gap: 20px; min-height: var(--_height); max-width: 100%; cursor: pointer; }
    .toggle { --gel-height: min(38px, var(--_height)); position: relative; display: inline-flex; flex: none; width: calc(var(--gel-height) * 2.105263); height: var(--gel-height); }
    :host([size="lg"]) .toggle { --gel-height: 50px; }
    input { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; touch-action: manipulation; }
    .track { position: absolute; inset: 0; border: 1.5px solid var(--_ink); border-radius: 99px; background: var(--_line); box-shadow: 2px 2px 0 var(--_ink); pointer-events: none; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
    .fluid { fill: var(--_accent); transform: translateX(-90px); }
    .thumb { transform: translateX(0); fill: var(--_paper); }
    .body { transform-origin: 19px 19px; stroke: var(--_ink); stroke-width: 1.4; }
    .highlight { fill: none; stroke: var(--_ink); stroke-width: 1.5; stroke-linecap: round; opacity: .55; }
    .track[data-checked] .fluid { transform: translateX(14px); }
    .track[data-checked] .thumb { transform: translateX(42px); fill: var(--_ink); }
    .track[data-checked] .highlight { stroke: var(--_paper); }
    .smear, .crown, .droplet { fill: var(--_ink); stroke: var(--_ink); stroke-width: .7; stroke-linejoin: round; opacity: 0; }
    .track:not([data-checked]) .smear, .track:not([data-checked]) .crown, .track:not([data-checked]) .droplet { fill: var(--_paper); }
    .crown, .droplet { transform-origin: 8px -3px; }
    .glint { fill: none; stroke: var(--_paper); stroke-width: 1.5; stroke-linecap: round; opacity: 0; }
    .track:not([data-checked]) .glint { stroke: var(--_ink); }
    input:focus-visible + .track { outline: 2px solid var(--_ink); outline-offset: 3px; }
    label:has(input:disabled) { cursor: not-allowed; opacity: .55; }
    :host([disabled]) label { opacity: 1; }
    .text { min-width: 0; overflow-wrap: anywhere; }
  `;

  get checked(): boolean { return this.currentChecked ?? this.hasAttribute('checked'); }
  set checked(value: boolean) { this.currentChecked = Boolean(value); if (this.mounted) this.sync(); }
  get value(): string { return this.currentValue ?? this.getAttribute('value') ?? 'on'; }
  set value(value: string) { this.currentValue = String(value); if (this.mounted) this.sync(); }

  override attributeChangedCallback(name?: string): void {
    if (name === 'checked') this.currentChecked = this.hasAttribute('checked');
    if (name === 'value') this.currentValue = this.getAttribute('value') ?? 'on';
    super.attributeChangedCallback();
  }

  protected render(): string {
    return `<label part="label"><span class="toggle"><input part="control" type="checkbox" role="switch"><span class="track" part="track">
      <svg viewBox="0 0 80 38" aria-hidden="true" focusable="false">
        <defs><clipPath id="${this.clipId}"><rect width="80" height="38" rx="19"/></clipPath></defs>
        <g clip-path="url(#${this.clipId})"><path class="fluid" d="M-90-4H70Q86 0 81 10Q75 19 84 29Q88 38 72 42H-90Z"/></g>
        <g class="tail-origin"><path class="smear"/></g>
        <g class="thumb"><g class="body"><circle cx="19" cy="19" r="12.5"/><path class="highlight" d="M12 16Q13 12 17 12"/></g></g>
        <g class="landing">
          <path class="crown" d="M7-1Q9-8 4-16Q9-14 12-9L14-27Q20-20 17-11Q23-15 24-22Q29-12 21-5L25 0Q16 4 7-1Z"/>
          <path class="droplet drop-a" d="M11-29Q5-40 10-39Q17-37 11-29Z"/>
          <path class="droplet drop-b" d="M24-22Q26-32 30-29Q34-25 24-22Z"/>
          <path class="droplet drop-c" d="M24 3Q34 1 32 7Q29 12 24 3Z"/>
          <path class="glint" d="M-5-6Q-2-9 2-9"/>
        </g>
      </svg>
    </span></span><span class="text" part="text"></span></label>`;
  }

  protected override bind(): void {
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      const changed = this.checked !== input.checked;
      const pose = changed ? this.capturePose() : undefined;
      this.currentChecked = input.checked;
      this.updateState();
      if (pose) this.play(pose);
      this.emit(type, { checked: this.checked, value: this.value });
    });
    this.listen(document, 'koma:motionchange', () => this.snap());
  }

  override disconnectedCallback(): void {
    this.snap();
    super.disconnectedCallback();
  }

  protected sync(): void {
    this.updateState();
    this.snap();
  }

  private updateState(): void {
    const input = this.query<HTMLInputElement>('input');
    input.checked = this.checked;
    input.value = this.value;
    input.disabled = this.disabled;
    input.required = this.required;
    this.query('.track').toggleAttribute('data-checked', this.checked);
    this.applyAriaLabel(input, '开关');
    this.query('.text').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '开关';
    this.formValue(this.checked ? this.value : null, this.checked ? 'checked' : 'unchecked');
    this.validate(input.validity, input.validationMessage, input);
  }

  private art(selector: string): SVGElement {
    return this.root.querySelector<SVGElement>(selector)!;
  }

  private capturePose(): GelPose {
    const thumb = getComputedStyle(this.art('.thumb'));
    const travel = thumb.transform;
    return {
      travel,
      body: getComputedStyle(this.art('.body')).transform,
      fluid: getComputedStyle(this.art('.fluid')).transform,
      fill: thumb.fill,
      position: travel === 'none' ? 0 : Math.min(42, Math.max(0, new DOMMatrixReadOnly(travel).m41)),
    };
  }

  private snap(): void {
    cancelMotion(this.root);
  }

  private play(pose: GelPose): void {
    this.snap();
    if (this.disabled || !motionEnabled(this)) return;
    const thumb = this.art('.thumb');
    const end = this.checked ? 42 : 0;
    const distance = Math.abs(end - pose.position);
    const direction = end >= pose.position ? 1 : -1;
    const targetFill = getComputedStyle(thumb).fill;
    const travel = (x: number) => `translateX(${x}px)`;
    const full = richMotion(this);
    if (!full) {
      animateMotion(this, thumb, [
        { transform: pose.travel, fill: pose.fill },
        { transform: travel(end), fill: targetFill },
      ], { duration: 150, easing: 'cubic-bezier(.2,.7,.2,1)' });
      return;
    }

    // Translation and deformation are separate so a reversal starts at the actual gel pose.
    const duration = 640;
    animateMotion(this, thumb, [
      { offset: 0, transform: pose.travel, fill: pose.fill, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { offset: .24, transform: travel(pose.position + (end - pose.position) * .28), fill: pose.fill, easing: 'cubic-bezier(.1,.45,.2,1)' },
      { offset: .56, transform: travel(end), fill: targetFill },
      { offset: 1, transform: travel(end), fill: targetFill },
    ], { duration });
    animateMotion(this, this.art('.body'), [
      { offset: 0, transform: pose.body },
      { offset: .15, transform: `rotate(${-direction * 9}deg) scale(.91,1.09)` },
      { offset: .35, transform: `rotate(${direction * 7}deg) scale(1.3,.78)` },
      { offset: .56, transform: `rotate(${-direction * 5}deg) scale(.82,1.17)` },
      { offset: .7, transform: 'rotate(0deg) scale(1.09,.93)' },
      { offset: .86, transform: 'rotate(0deg) scale(.98,1.02)' },
      { offset: 1, transform: 'rotate(0deg) scale(1)' },
    ], { duration, easing: 'ease-in-out' });
    animateMotion(this, this.art('.fluid'), [
      { offset: 0, transform: pose.fluid },
      { offset: .18, transform: pose.fluid, easing: 'cubic-bezier(.2,.6,.2,1)' },
      { offset: .66, transform: `translateX(${this.checked ? 14 : -90}px)` },
      { offset: 1, transform: `translateX(${this.checked ? 14 : -90}px)` },
    ], { duration });

    const tail = this.art('.tail-origin');
    tail.setAttribute('transform', `translate(${19 + pose.position} 19) scale(${direction} 1)`);
    const smear = this.art('.smear');
    const length = Math.max(1, distance);
    smear.setAttribute('d', `M0-1C${length * .35}-1 ${length * .58}-7 ${length}-6Q${length + 5} 0 ${length} 6C${length * .58} 7 ${length * .35} 1 0 1Z`);
    animateMotion(this, smear, [
      { offset: 0, opacity: 0, transform: 'scaleX(.01)' },
      { offset: .16, opacity: .75, transform: 'scaleX(.16)' },
      { offset: .36, opacity: .9, transform: 'scaleX(.7)' },
      { offset: .55, opacity: .8, transform: 'scaleX(1)' },
      { offset: .7, opacity: .45, transform: `translateX(${length * .65}px) scale(.35,.3)` },
      { offset: .84, opacity: 0, transform: `translateX(${length}px) scale(.01,.1)` },
      { offset: 1, opacity: 0 },
    ], { duration, easing: 'ease-in-out' });

    this.art('.landing').setAttribute('transform', `translate(${19 + end} 19) scale(${direction} 1)`);
    animateMotion(this, this.art('.crown'), [
      { offset: 0, opacity: 0, transform: 'scale(.1,.2)' },
      { offset: .5, opacity: 0, transform: 'scale(.1,.2)' },
      { offset: .6, opacity: 1, transform: 'scale(1,1)' },
      { offset: .73, opacity: .7, transform: 'translate(-1px,2px) scale(.8,.7)' },
      { offset: .85, opacity: 0, transform: 'translate(-3px,5px) scale(.3,.1)' },
      { offset: 1, opacity: 0 },
    ], { duration, easing: 'ease-out' });
    const drops = [
      { selector: '.drop-a', x: -2, y: -2, peak: .67 },
      { selector: '.drop-b', x: 1, y: -1, peak: .71 },
      { selector: '.drop-c', x: 0, y: 2, peak: .64 },
    ];
    for (const drop of drops) animateMotion(this, this.art(drop.selector), [
      { offset: 0, opacity: 0, transform: 'scale(.1)' },
      { offset: .54, opacity: 0, transform: 'scale(.2)' },
      { offset: drop.peak, opacity: 1, transform: `translate(${drop.x}px,${drop.y}px) scale(1)` },
      { offset: .88, opacity: 0, transform: `translate(${drop.x}px,${drop.y + 4}px) scale(.2)` },
      { offset: 1, opacity: 0 },
    ], { duration, easing: 'ease-out' });
    animateMotion(this, this.art('.glint'), [
      { offset: 0, opacity: 0, transform: 'translateX(-3px)' },
      { offset: .74, opacity: 0, transform: 'translateX(-3px)' },
      { offset: .86, opacity: .9, transform: 'translateX(0)' },
      { offset: 1, opacity: 0, transform: 'translateX(2px)' },
    ], { duration, easing: 'ease-out' });
  }

  formResetCallback(): void {
    this.currentChecked = this.hasAttribute('checked');
    this.currentValue = this.getAttribute('value') ?? 'on';
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.checked = state === 'checked';
  }
}

define('koma-switch', KomaSwitch);
