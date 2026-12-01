import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = (path) => readFileSync(join(process.cwd(), path), 'utf8');

// The shipped installer uses HKCU Run; the retired task-based contract was stale.
test('installer starts the stable per-user daemon hidden and preserves shared state', () => {
  const installer = source('installer/GPTDaddy.iss');
  assert.match(installer, /Software\\Microsoft\\Windows\\CurrentVersion\\Run/);
  assert.match(installer, /-WindowStyle Hidden/);
  assert.match(installer, /scripts\\runtime-daemon\.ps1/);
  assert.match(installer, /activate-installed-daemon\.ps1/);
  assert.match(installer, /prepare-upgrade\.ps1/);
  assert.doesNotMatch(installer, /\[InstallDelete\]/);
});

test('Codex activation selects exact visible process windows without sending global Quit keys', () => {
  const activation = source('scripts/activate-packaged-codex.ps1');
  assert.match(activation, /owner == pid && IsWindowVisible\(window\)/);
  assert.match(activation, /VisibleWindows\(\[uint32\]\$ExpectedProcessId\)/);
  assert.match(activation, /application-menu-trigger-file-menu/);
  assert.doesNotMatch(activation, /SendKeys|keybd_event/);
});

test('Gemini show rejects stale or detached host windows before reporting success', () => {
  const helper = source('scripts/gemini-window.cs');
  assert.match(helper, /!IsWindow\(state.Parent\) \|\| GetParent\(state.Child\) != state.Parent/);
  const daemon = source('src/daemon.mjs');
  assert.match(daemon, /await this.geminiDock\('attach', geometry\)/);
});
