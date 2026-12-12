import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultState} from '../src/core/config.mjs';
import {normalizeSettings} from '../src/daemon.mjs';
import {uiToSetting,settingToUi} from '../src/wallpaper/inapp-panel.mjs';
test('rename background opacity defaults to 62 percent and saves separately from global opacity',()=>{
  assert.equal(defaultState().wallpaper.renameDialogOpacity,.62);
  assert.deepEqual(normalizeSettings({renameDialogOpacity:.62,opacity:0}),{renameDialogOpacity:.62,opacity:0});
  assert.equal(normalizeSettings({renameDialogOpacity:2}).renameDialogOpacity,1);
  assert.throws(()=>normalizeSettings({renameDialogOpacity:'bad'}));
  assert.equal(uiToSetting('renameDialogOpacity',62),.62);
  assert.equal(settingToUi('renameDialogOpacity',.62),62);
});
