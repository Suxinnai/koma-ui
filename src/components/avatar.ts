import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion } from '../core/motion.js';

export class KomaAvatar extends KomaElement {
  static observedAttributes = ['name', 'src', 'alt', 'size', 'motion'];
  private source = '';
  protected override styles = `
    :host { display: inline-flex; width: 40px; height: 40px; vertical-align: middle; }
    :host([size="sm"]) { width: 28px; height: 28px; }
    :host([size="lg"]) { width: 56px; height: 56px; }
    .avatar { position: relative; display: grid; width: 100%; height: 100%; place-items: center; overflow: hidden; border: 1px solid var(--_line); border-radius: 44% 48% 46% 47%; background: color-mix(in srgb, var(--_accent) 10%, var(--_paper)); color: var(--_ink); font-size: calc(var(--_font) * 1.1); font-weight: 700; letter-spacing: -.03em; }
    .initials { position: relative; z-index: 1; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    :host([size="sm"]) .avatar { font-size: 11px; }
    :host([size="lg"]) .avatar { font-size: 20px; }
  `;
  protected override render(): string { return '<span class="avatar" part="avatar" role="img"><span class="initials" aria-hidden="true"></span><img alt="" hidden decoding="async"></span>'; }
  protected override bind(): void {
    const image = this.query<HTMLImageElement>('img');
    this.listen(image, 'load', () => {
      if (!this.source || !image.complete || !image.naturalWidth) return;
      image.hidden = false;
      this.query('.initials').hidden = true;
      animateMotion(this, image, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    });
    this.listen(image, 'error', () => {
      if (image.complete && image.naturalWidth) return;
      image.hidden = true;
      this.query('.initials').hidden = false;
      cancelMotion(this.root);
    });
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
  }
  protected override sync(): void {
    const box = this.query<HTMLElement>('.avatar');
    const name = this.getAttribute('name')?.trim() || '';
    const src = this.getAttribute('src')?.trim() || '';
    const alt = this.getAttribute('alt') ?? name;
    const image = this.query<HTMLImageElement>('img');
    const fallback = this.query('.initials');
    const initials = name.split(/\s+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('');
    fallback.textContent = initials || '?';
    box.setAttribute('aria-label', alt || name || '头像');
    cancelMotion(this.root);
    if (src !== this.source) {
      this.source = src;
      image.hidden = true;
      fallback.hidden = false;
      if (src) image.src = src;
      else image.removeAttribute('src');
    } else {
      const ready = Boolean(src && image.complete && image.naturalWidth);
      image.hidden = !ready;
      fallback.hidden = ready;
    }
  }
  override disconnectedCallback(): void { cancelMotion(this.root); super.disconnectedCallback(); }
}
define('koma-avatar', KomaAvatar);
