import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export type KomaImageState = 'empty' | 'loading' | 'loaded' | 'error';
export type KomaImageFit = 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
export interface KomaImageLoadDetail { src: string; naturalWidth: number; naturalHeight: number }
export interface KomaImageErrorDetail { src: string }

/** A content image with a stable reserved frame and one accessible identity. */
export class KomaImage extends KomaElement {
  static observedAttributes = ['src', 'alt', 'width', 'height', 'loading', 'fit', 'fallback', 'motion', 'hidden'];
  private currentImage?: HTMLImageElement;
  private requestedSource?: string;
  private imageListeners?: AbortController;
  private policyObserver?: MutationObserver;
  private requestVersion = 0;
  private imageState: KomaImageState = 'empty';
  protected override styles = `
    :host { display: inline-block; inline-size: var(--_image-width, 320px); max-inline-size: 100%; vertical-align: middle; }
    .frame { position: relative; display: block; inline-size: 100%; aspect-ratio: var(--_image-ratio, 16 / 9); overflow: hidden; border: 1px solid color-mix(in srgb, var(--_ink) 64%, var(--_line)); border-radius: 9px 3px 9px 3px; background: var(--_paper); box-shadow: 2px 2px 0 color-mix(in srgb, var(--_ink) 24%, transparent); }
    .frame::before { content: ''; position: absolute; z-index: 1; inset: 3px 3px auto auto; inline-size: 11px; block-size: 11px; border-block-start: 1px solid var(--_ink); border-inline-end: 1px solid var(--_ink); pointer-events: none; }
    .frame::after { content: ''; position: absolute; inset-inline: 8px; inset-block-end: 6px; border-block-end: 1px dashed color-mix(in srgb, var(--_ink) 34%, transparent); pointer-events: none; }
    img { position: absolute; inset: 7px 7px 15px; display: block; inline-size: calc(100% - 14px); block-size: calc(100% - 22px); border-radius: 3px 5px 2px 3px; background: var(--_paper); }
    .fallback { position: absolute; inset: 7px 7px 15px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 12px; color: var(--_muted); background: repeating-linear-gradient(0deg, transparent 0 20px, color-mix(in srgb, var(--_line) 40%, transparent) 20px 21px); text-align: center; overflow: hidden; overflow-wrap: anywhere; font-size: 12px; line-height: 1.45; }
    slot { display: contents; }
    .fallback svg { flex: 0 1 54px; inline-size: 72px; min-block-size: 0; max-block-size: 46%; max-inline-size: 100%; overflow: visible; color: var(--_ink); }
    .fallback-label, ::slotted(*) { max-inline-size: 100%; overflow-wrap: anywhere; }
    .print { fill: var(--_paper); stroke: currentColor; stroke-width: 1.2; stroke-linejoin: round; }
    .tape { fill: var(--_accent); stroke: var(--_on-accent); stroke-width: .8; }
    .tape-ink { fill: none; stroke: var(--_on-accent); stroke-width: 1; opacity: .55; }
    .sketch { fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: square; stroke-linejoin: round; }
  `;

  protected override render(): string {
    return '<span class="frame" part="frame"><span class="fallback" part="fallback" aria-hidden="true" inert><svg viewBox="0 0 72 54" fill="none" aria-hidden="true" focusable="false"><path class="sketch" opacity=".3" d="M13 10h45v35H13zM7 17v-5h5m47 34h5v-5"/><path class="print" d="m19 7 45 5-4 35-45-5z"/><path class="sketch" d="m23 30 10-9 7 10 7-5 10 13M26 15l8 1m-9 2 5 .6"/><path class="tape" d="m9 7 19-3 2 9-19 3z"/><path class="tape-ink" d="m15 8 1 5m3-6 1 5"/><path class="sketch" opacity=".45" d="m53 42 5-4"/></svg><slot name="fallback"><span class="fallback-label"></span></slot></span></span>';
  }

  protected override bind(): void {
    if (this.currentImage && this.requestedSource) this.bindImage(this.currentImage, this.requestedSource);
    this.listen(document, 'koma:motionchange', () => this.stopMotion());
    this.listen(document, 'visibilitychange', () => this.stopMotion());
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => this.stopMotion());
    this.policyObserver.observe(this, { attributes: true, attributeFilter: ['data-koma-motion', 'class'] });
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden', 'class', 'style'] });
    }
  }

  protected override sync(): void {
    if (!this.isConnected) return;
    this.stopMotion();
    const frame = this.query('.frame');
    const alt = this.alt;
    if (alt) {
      frame.setAttribute('role', 'img');
      frame.setAttribute('aria-label', alt);
      frame.removeAttribute('aria-hidden');
    } else {
      frame.removeAttribute('role');
      frame.removeAttribute('aria-label');
      frame.setAttribute('aria-hidden', 'true');
    }
    const width = this.width;
    const height = this.height;
    this.style.setProperty('--_image-width', `${width || 320}px`);
    this.style.setProperty('--_image-ratio', `${width || 320} / ${height || (width ? width * 9 / 16 : 180)}`);
    const source = this.src.trim();
    if (!this.currentImage || source !== this.requestedSource) {
      this.imageListeners?.abort();
      this.requestVersion++;
      this.currentImage?.remove();
      const image = document.createElement('img');
      this.currentImage = image;
      this.requestedSource = source;
      image.hidden = true;
      image.setAttribute('aria-hidden', 'true');
      image.setAttribute('part', 'image');
      image.decoding = 'async';
      this.configureImage(image);
      frame.prepend(image);
      this.setState(source ? 'loading' : 'empty');
      if (source) {
        this.bindImage(image, source);
        image.src = source;
      }
    } else {
      this.configureImage(this.currentImage);
    }
    this.updateFallback();
    const image = this.currentImage;
    if (source && this.imageState === 'loading' && image.complete) {
      this.settle(image, source, this.requestVersion, image.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }

  private configureImage(image: HTMLImageElement): void {
    image.alt = this.alt;
    image.loading = this.loading;
    for (const attribute of ['width', 'height'] as const) {
      const value = this[attribute];
      if (value) image.setAttribute(attribute, String(value));
      else image.removeAttribute(attribute);
    }
    image.style.objectFit = this.fit;
  }

  private bindImage(image: HTMLImageElement, source: string): void {
    this.imageListeners?.abort();
    const events = new AbortController();
    this.imageListeners = events;
    const version = ++this.requestVersion;
    image.addEventListener('load', () => {
      if (image.complete && image.naturalWidth > 0) this.settle(image, source, version, 'loaded');
    }, { signal: events.signal });
    image.addEventListener('error', () => {
      if (image.complete && !image.naturalWidth) this.settle(image, source, version, 'error');
    }, { signal: events.signal });
  }

  private settle(image: HTMLImageElement, source: string, version: number, state: 'loaded' | 'error'): void {
    if (!this.isConnected || this.currentImage !== image || this.requestedSource !== source || version !== this.requestVersion || this.imageState !== 'loading') return;
    this.setState(state);
    if (state === 'loaded') {
      this.reveal(image);
      const detail: KomaImageLoadDetail = { src: source, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight };
      this.emit('load', detail);
    } else {
      const detail: KomaImageErrorDetail = { src: source };
      this.emit('error', detail);
    }
  }

  private setState(state: KomaImageState): void {
    this.imageState = state;
    this.setAttribute('data-state', state);
    if (this.currentImage) {
      this.currentImage.hidden = false;
      this.currentImage.style.visibility = state === 'loaded' ? '' : 'hidden';
    }
    this.query('.fallback').hidden = state === 'loaded';
    this.updateFallback();
  }

  private updateFallback(): void {
    this.query('.fallback-label').textContent = this.getAttribute('fallback') ?? (this.imageState === 'error' ? 'Image unavailable' : this.imageState === 'loading' ? 'Loading image' : 'No image');
  }

  private stopMotion(): void {
    cancelMotion(this.root);
  }

  private reveal(image: HTMLImageElement): void {
    if (!motionEnabled(this) || document.hidden || this.closest('[hidden]') || !this.getClientRects().length || getComputedStyle(this).visibility === 'hidden') return;
    const full = richMotion(this);
    animateMotion(this, image, full ? [
      { clipPath: 'inset(0 100% 0 0)', opacity: .7 },
      { clipPath: 'inset(0 0 0 0)', opacity: 1 },
    ] : [
      { opacity: .55 },
      { opacity: 1 },
    ], { duration: full ? 420 : 160, easing: 'cubic-bezier(.2,.65,.25,1)' });
  }

  get state(): KomaImageState { return this.imageState; }
  get src(): string { return this.getAttribute('src') ?? ''; }
  set src(value: string) { this.setAttribute('src', value); }
  get alt(): string { return this.getAttribute('alt') ?? ''; }
  set alt(value: string) { this.setAttribute('alt', value); }
  get width(): number { return this.dimension('width'); }
  set width(value: number) { this.setDimension('width', value); }
  get height(): number { return this.dimension('height'); }
  set height(value: number) { this.setDimension('height', value); }
  get loading(): 'eager' | 'lazy' { return this.getAttribute('loading') === 'lazy' ? 'lazy' : 'eager'; }
  set loading(value: 'eager' | 'lazy') { this.setAttribute('loading', value); }
  get fit(): KomaImageFit {
    const value = this.getAttribute('fit');
    return value === 'contain' || value === 'fill' || value === 'none' || value === 'scale-down' ? value : 'cover';
  }
  set fit(value: KomaImageFit) { this.setAttribute('fit', value); }

  private dimension(attribute: 'width' | 'height'): number {
    const value = Number(this.getAttribute(attribute));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }

  private setDimension(attribute: 'width' | 'height', value: number): void {
    if (Number.isFinite(value) && value > 0) this.setAttribute(attribute, String(Math.floor(value)));
    else this.removeAttribute(attribute);
  }

  override disconnectedCallback(): void {
    this.policyObserver?.disconnect();
    this.stopMotion();
    this.imageListeners?.abort();
    this.requestVersion++;
    super.disconnectedCallback();
  }
}

define('koma-image', KomaImage);
