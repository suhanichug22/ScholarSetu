export const catalogStyles = `
  :root { color-scheme: light; color: #123d2e; background: #f8f5ec; font: 100%/1.55 system-ui, sans-serif; }
  body { margin: 0; }
  header { background: #123d2e; color: #f8f5ec; }
  header div, main { max-width: 54rem; margin: auto; padding: 1rem clamp(1rem, 4vw, 2rem); }
  header a { font: bold 1.4rem Georgia, serif; }
  a { color: inherit; text-underline-offset: .24em; overflow-wrap: anywhere; }
  a:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  .notice, article, nav { padding: 1rem clamp(1rem, 4vw, 1.5rem); border: 1px solid #123d2e30; border-radius: .75rem; }
  .notice { border-color: #d4a853; background: #f4e7c9; }
  article, nav { background: white; }
  nav { margin-top: 1rem; }
  h1, h2, h3 { font-family: Georgia, serif; line-height: 1.25; overflow-wrap: anywhere; }
  h2, h3, p { margin: 0 0 .75rem; }
  ul { margin: 0; padding-inline-start: 1.25rem; }
  li a { display: inline-flex; align-items: center; min-height: 2.75rem; }
  .level, .note { color: #46564d; }
  .level { font-weight: bold; }
  .note { font-size: .95rem; margin-top: .5rem; }
`
