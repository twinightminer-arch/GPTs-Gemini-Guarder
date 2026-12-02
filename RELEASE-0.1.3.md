# GPT’s Gemini Guarder 0.1.3

Fix the opaque white background in newly introduced Bot embedded conversations. The main-renderer `.messaging-root.messaging-embedded` wrappers and direct `.thread-pane` child now use transparent backgrounds. Message bubbles, composer, character iframe and file-drop overlay are preserved.

Validation: 35 tests passed. Final Setup installed in the stable per-user directory and daemon activation exited 0. On the real Bot conversation, all three affected surfaces changed from opaque white to transparent; screenshot inspected with wallpaper visible. Existing Codex conversation also checked. This release does not claim new Windows reboot testing or full Bot feature coverage.

Assets: Setup.exe, portable runtime ZIP, source ZIP and SHA256SUMS. No conversation data, screenshots, credentials or browser profiles are included. Existing license and third-party credits retained.
