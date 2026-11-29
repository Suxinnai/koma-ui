/** Safe to import in Vite/Node config: does not register elements or access the DOM. */
export function isKomaElement(tag: string): boolean {
  return tag.startsWith('koma-');
}
