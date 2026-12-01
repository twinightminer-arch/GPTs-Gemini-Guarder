import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildSelectionScript } from '../src/wallpaper/selection-menu.mjs';

test('selection actions copy verbatim, append quotes and guard native new chat', async () => {
  const selected = '  first\n' + 'long '.repeat(400);
  const actions = {};
  const events = {};
  const makeEditor = textContent => ({
    textContent, isConnected: true, getClientRects: () => [1],
    closest: () => null, querySelector: () => null,
    focus() { focused = this; },
  });
  let editor = makeEditor('existing draft');
  let focused;
  let clicks = 0;
  let clipboard;
  const menu = { style: {}, addEventListener() {} };
  const host = { attachShadow: () => ({
    querySelector: selector => selector === '.menu' ? menu : {},
    querySelectorAll: () => ['copy', 'quote', 'new-chat'].map(action => ({
      dataset: { action },
      addEventListener: (_, handler) => { actions[action] = handler; },
    })),
  }) };
  const newChat = {
    textContent: 'New chat', getClientRects: () => [1], getAttribute: () => null,
    matches: () => false,
    click() { clicks++; editor.isConnected = false; editor = makeEditor(''); },
  };
  const selection = { toString: () => selected, removeAllRanges() {}, addRange() {} };
  vm.runInNewContext(buildSelectionScript(), {
    AbortController, setTimeout: () => 0,
    navigator: { clipboard: { writeText: async text => { clipboard = text; } } },
    window: { getSelection: () => selection, innerWidth: 1200, innerHeight: 800 },
    document: {
      getElementById: () => null, createElement: () => host, body: { append() {} },
      addEventListener: (name, handler) => { events[name] = handler; },
      querySelectorAll: selector => selector.startsWith('[data-codex-composer') ? [editor] : [newChat],
      createRange: () => ({
        selectNodeContents: node => assert.equal(node, focused),
        collapse: start => assert.equal(start, false),
      }),
      execCommand(command, _showUI, text) {
        assert.equal(command, 'insertText');
        focused.textContent += text;
        return true;
      },
    },
  });

  events.contextmenu({ preventDefault() {}, composedPath: () => [], clientX: 10, clientY: 10 });
  await actions.copy();
  assert.equal(clipboard, selected);
  await actions.quote();
  assert.equal(editor.textContent, 'existing draft\n\n>   first\n> ' + 'long '.repeat(400) + '\n\n');
  await actions['new-chat']();
  assert.equal(clicks, 0);
  editor = makeEditor('');
  await actions['new-chat']();
  assert.equal(clicks, 1);
  assert.equal(editor.textContent, selected);
});
