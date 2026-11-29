export const controlStyles = `
  :host {
    --_ink: var(--koma-ink, #202820);
    --_paper: var(--koma-paper, #fffef8);
    --_muted: var(--koma-muted, #606b59);
    --_accent: var(--koma-accent, #d5f36b);
    --_on-accent: var(--koma-accent-ink, #202820);
    --_line: var(--koma-border, #dcded3);
    --_radius: var(--koma-radius, 12px);
    --_height: var(--koma-control-height, 44px);
    --_font: var(--koma-font-size, 14px);
    --_danger: var(--koma-danger, #b84335);
    --_success: var(--koma-success, #3d7446);
    --_warning: var(--koma-warning, #946514);
    --_info: var(--koma-info, #3e6b93);
    display: inline-block;
    max-width: 100%;
    color: var(--_ink);
    font: 500 var(--_font)/1.5 var(--koma-font-family, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
    vertical-align: middle;
    -webkit-tap-highlight-color: transparent;
  }
  :host([size="sm"]) { --_height: 36px; --_font: 12px; }
  :host([size="lg"]) { --_height: 52px; --_font: 16px; }
  @media (pointer: coarse) { :host([size="sm"]) { --_height: 44px; } }
  *, *::before, *::after { box-sizing: border-box; }
  button, input { font: inherit; color: inherit; }
  button { touch-action: manipulation; }
  button, input { accent-color: var(--_accent); }
  button:focus-visible, input:focus-visible, [tabindex]:focus-visible {
    outline: 2px solid var(--_ink); outline-offset: 3px;
  }
  button:disabled, input:disabled { cursor: not-allowed; }
  [hidden] { display: none !important; }
  :host([hidden]) { display: none !important; }
  :host([disabled]) { opacity: .45; }
  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
  }
  :host([motion="off"]) *, :host([motion="off"]) *::before, :host([motion="off"]) *::after,
  :host([data-koma-still]) *, :host([data-koma-still]) *::before, :host([data-koma-still]) *::after {
    animation: none !important; transition: none !important; scroll-behavior: auto !important;
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
  }
`;
