import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('minified panel keeps setting helpers within its serialized scope', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'guarder-panel-'));
  try {
    const outfile = join(dir, 'panel.mjs');
    await build({ entryPoints: ['src/wallpaper/inapp-panel.mjs'], bundle: true, minify: true, platform: 'node', format: 'esm', outfile });
    copyFileSync('src/wallpaper/gemini.png', join(dir, 'gemini.png'));
    const { buildInappPanelScript } = await import(pathToFileURL(outfile).href);
    const script = buildInappPanelScript();
    assert.doesNotThrow(() => new Function(script));
    const opening = script.slice(0, script.indexOf('gptdaddy-desktop-panel'));
    assert.match(opening, /scrimOpacity/);
    assert.match(opening, /zoom/);
    assert.match(script, /data:image\/png;base64,/);
    assert.match(script, /__gptDaddyRemovePanel/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
