import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, basename } from 'node:path';
import { CdpClient } from '../src/codex/cdp-client.mjs';
import { installSurfaceAdapter } from '../src/wallpaper/surface-adapter.mjs';
import { buildInjectionScript } from '../src/wallpaper/injection-script.mjs';

const browser = [process.env.GPTDADDY_TEST_BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => p && existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('real Chromium: document-start and route changes stay transparent from first frame',
  {skip: !browser, timeout: 45000}, async t => {
  const profile = await mkdtemp(join(tmpdir(), 'gptdaddy-prepaint-'));
  const process = spawn(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
    {stdio:'ignore', windowsHide:true});
  let client, browserClient;
  try {
    let port;
    for (let i=0; i<120; i++) {
      try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); } catch {}
      if (port) break;
      await sleep(100);
    }
    assert.ok(port, 'isolated test browser started');
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    client = new CdpClient(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
    await client.connect(); await client.call('Page.enable');
    async function evaluate(expression) {
      const r = await client.call('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
      assert.equal(r.exceptionDetails, undefined, r.exceptionDetails?.exception?.description);
      return r.result.value;
    }
    const fixture = `<style>
      .toolbar {position:sticky;top:0}
      .toolbar::before {content:"";position:absolute;inset:0;background:white;pointer-events:none}
    </style><div id="root"><div class="toolbar"><h1>Arbitrary product page</h1><button>Search</button></div></div>
    <script>window.firstPaint = new Promise(resolve => requestAnimationFrame(() => resolve({
      background:getComputedStyle(document.querySelector('.toolbar'),'::before').backgroundColor,
      marked:document.querySelector('.toolbar').hasAttribute('data-gptdaddy-adapted-header')
    })));<\/script>`;
    const registration = await client.call('Page.addScriptToEvaluateOnNewDocument', {source:
      `window.earlyBodyPresent=!!document.body;window.fixtureInstaller=${installSurfaceAdapter.toString()};window.fixtureInstaller();`});
    await client.call('Page.navigate', {url:`data:text/html,${encodeURIComponent(fixture)}`});
    await sleep(100);
    const first = await evaluate('window.firstPaint');
    assert.equal(await evaluate('window.earlyBodyPresent'), false, 'installed before body exists');
    assert.equal(first.background, 'rgba(0, 0, 0, 0)'); assert.equal(first.marked, true);

    await t.test('new route and late CSS are repaired before the next animation frame', async () => {
      const result = await evaluate(`(async()=>{
        const root=document.getElementById('root');
        root.innerHTML='<div id="newRoute"><h1>Unlisted localized page</h1><button>Create</button></div>';
        const css=document.createElement('style');
        css.textContent='#newRoute{position:sticky;top:0}#newRoute::before{content:"";position:absolute;inset:0;background:white;pointer-events:none}';
        document.head.append(css);
        return new Promise(resolve=>requestAnimationFrame(()=>resolve(getComputedStyle(document.getElementById('newRoute'),'::before').backgroundColor)));
      })()`);
      assert.equal(result, 'rgba(0, 0, 0, 0)');
    });
    await t.test('deleted style recovers before paint and reinstall is idempotent', async () => {
      const result=await evaluate(`(async()=>{
        const old=window.__gptDaddySurfaceAdapter;
        document.getElementById('gptdaddy-surface-adapter').remove();
        return new Promise(resolve=>requestAnimationFrame(()=>resolve({
          background:getComputedStyle(document.getElementById('newRoute'),'::before').backgroundColor,
          same:window.fixtureInstaller()===old,
          count:document.querySelectorAll('#gptdaddy-surface-adapter').length
        })));
      })()`);
      assert.deepEqual(result, {background:'rgba(0, 0, 0, 0)', same:true, count:1});
    });
    await t.test('unknown decorative surfaces and interactive dialogs remain intact', async () => {
      const result=await evaluate(`(()=>{
        const unknown=document.createElement('div');unknown.id='unknown';unknown.setAttribute('aria-hidden','true');
        unknown.style.cssText='pointer-events:none;background-image:linear-gradient(red,blue)';
        document.getElementById('root').append(unknown);
        const dialog=document.createElement('div');dialog.role='dialog';dialog.className='toolbar';
        dialog.innerHTML='<h1>Important dialog</h1><button>Confirm</button>';document.getElementById('root').append(dialog);
        window.__gptDaddySurfaceAdapter.check();
        return {gradient:getComputedStyle(unknown).backgroundImage,dialog:getComputedStyle(dialog,'::before').backgroundColor};
      })()`);
      assert.match(result.gradient, /gradient/); assert.equal(result.dialog, 'rgb(255, 255, 255)');
    });
    await t.test('remove restores paint and releases observer ownership', async () => {
      const result=await evaluate(`(()=>{window.__gptDaddySurfaceAdapter.remove();return {
        count:document.querySelectorAll('#gptdaddy-surface-adapter').length,
        marked:document.querySelectorAll('[data-gptdaddy-adapted-header]').length,
        background:getComputedStyle(document.getElementById('newRoute'),'::before').backgroundColor,
        absent:!window.__gptDaddySurfaceAdapter
      }})()`);
      assert.deepEqual(result,{count:0,marked:0,background:'rgb(255, 255, 255)',absent:true});
    });
    await client.call('Page.removeScriptToEvaluateOnNewDocument', {identifier:registration.identifier});
    await t.test('full injection waits for body without throwing or losing first-paint protection', async () => {
      await client.call('Page.addScriptToEvaluateOnNewDocument', {source:buildInjectionScript({pluginVersion:'test',opacity:0,muted:true})});
      await client.call('Page.navigate', {url:`data:text/html,${encodeURIComponent(fixture)}`});
      await sleep(150);
      assert.equal((await evaluate('window.firstPaint')).background, 'rgba(0, 0, 0, 0)');
      assert.equal(await evaluate('document.querySelectorAll("#gptdaddy-wallpaper-host").length'), 1);
    });
    const version=await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    browserClient=new CdpClient(version.webSocketDebuggerUrl);await browserClient.connect();
    await browserClient.call('Browser.close').catch(()=>{});
  } finally {
    client?.close();browserClient?.close();process.kill();
    // Only the freshly created test profile may be removed recursively.
    if (resolve(profile).startsWith(resolve(tmpdir()) + '/') || resolve(profile).startsWith(resolve(tmpdir()) + '\\')) {
      if (basename(profile).startsWith('gptdaddy-prepaint-')) await rm(profile,{recursive:true,force:true,maxRetries:15,retryDelay:100}).catch(()=>{});
    }
  }
});
