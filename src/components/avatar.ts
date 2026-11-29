import { KomaElement, define } from '../core/element.js';

export class KomaAvatar extends KomaElement {
  static observedAttributes = ['name', 'src', 'alt', 'size'];
  private failedSrc = '';
  protected override styles = `
    :host { display: inline-flex; width: 40px; height: 40px; vertical-align: middle; }
    :host([size="sm"]) { width: 28px; height: 28px; }
    :host([size="lg"]) { width: 56px; height: 56px; }
    .avatar { display: grid; width: 100%; height: 100%; place-items: center; overflow: hidden; border: 1px solid var(--_line); border-radius: 50%; background: var(--_paper); color: var(--_ink); font-size: calc(var(--_font) * 1.1); font-weight: 700; }
    img { width: 100%; height: 100%; object-fit: cover; }
  `;
  protected override render(): string { return '<span class="avatar" part="avatar"></span>'; }
  protected override bind(): void {}
  protected override sync(): void {
    const box = this.query<HTMLElement>('.avatar');
    const name = this.getAttribute('name')?.trim() || '';
    const src = this.getAttribute('src')?.trim() || '';
    const alt = this.getAttribute('alt') ?? name;
    box.replaceChildren();
    if (src && src !== this.failedSrc) {
      const image = document.createElement('img');
      image.src = src;
      // The wrapper owns the accessible name in both image and fallback states.
      image.alt = '';
      image.addEventListener('error', () => { this.failedSrc = src; this.sync(); }, { once: true });
      box.append(image);
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', alt || name || '头像');
      return;
    }
    const initials = name.split(/\s+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('');
    box.textContent = initials || '?';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', alt || name || '头像');
  }
}
define('koma-avatar', KomaAvatar);
