# GPT’s Gemini Guarder 0.1.2

- Fix Gemini false success when saved host windows are stale or the Gemini window is detached; validate the owner and reattach when needed.
- Avoid repeated backdrop filters on nested Codex surfaces; remove settings sticky-heading white gradients.
- Match native popup and composer suggestion surfaces to configured composer background and contrast text.
- Fix serialized browser installers by preserving lexical helper scope in the shipped bundle; wallpaper library verified with 46 entries.
- Prepare upgrades by stopping only this installation’s daemon, runner and window helper before replacing locked files. Host Codex and Chrome are not terminated.
- Remove personal note destination defaults from shipped source.

Validation: 35 tests passed; Windows Setup installed successfully in the stable per-user directory; installed runtime hash matched the build. Gemini webpage visually verified logged in and docked to the official Codex package. Settings 29 primary entries inspected, billing heading computed background transparent / pseudo-element gradient none / backdrop-filter none. Deep remote settings flows, Windows reboot and quota chooser were not revalidated in this release; quota chooser was deferred by the user. Existing settings/media use the shared data directory; original host shortcuts are preserved.

Assets: Setup.exe, portable runtime ZIP, source ZIP and SHA256SUMS. No user state, session cookies or screenshots are included. Third-party credits and AGPL license remain in the repository and runtime.
