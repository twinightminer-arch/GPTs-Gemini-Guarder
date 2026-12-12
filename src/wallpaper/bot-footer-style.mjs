// Codex 0.1.3.1 local: verified against the renderer on CDP 9335.
// Bot DOM: .messaging-root .conversation-footer [data-role="composer"]
// > ... > [data-codex-composer-root] > .transcriptBackdrop-* > [aria-hidden].
// The child paints a white-to-transparent background-image; neither pseudo
// element paints it. Keep ComposerLayoutRoot and all interactive controls intact.
export const BOT_FOOTER_CSS = `
  /* The visible Bot footer reserves 16px below the composer with a solid
     white border. Preserve that spacing; clear only its paint. */
  #root .messaging-root .conversation-footer .composer-wrap {
    border-bottom-color: transparent !important;
  }

  #root .messaging-root .conversation-footer [data-role="composer"]
    [data-codex-composer-root] > [class*="transcriptBackdrop-"],
  #root .messaging-root .conversation-footer [data-role="composer"]
    [data-codex-composer-root] > [class*="transcriptBackdrop-"] > [aria-hidden="true"] {
    background-color: transparent !important;
    background-image: none !important;
  }
`;
