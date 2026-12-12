// Self-contained: serialized into the renderer and run at document start.
export function installSurfaceAdapter() {
  const KEY = '__gptDaddySurfaceAdapter';
  const VERSION = 'prepaint-1';
  if (window[KEY]?.version === VERSION) {
    window[KEY].check();
    return window[KEY];
  }
  window[KEY]?.remove();
  const style = document.createElement('style');
  style.id = 'gptdaddy-surface-adapter';
  const rules = [
    { name: 'catalog-header-semantic', selector: '#root [data-gptdaddy-adapted-header]::before', paint: 'background:transparent!important' },
    { name: 'shell-fade-v2', selector: '#root [data-app-shell-fade="true"][aria-hidden="true"]', paint: 'background:transparent!important' },
    { name: 'shell-fade-legacy', selector: '#root [aria-hidden="true"][class*="--app-shell-content-fade"]', paint: 'background:transparent!important' },
    { name: 'summary-header-before', selector: '#root header[class*="before:bg-surface-elevated-secondary"]::before', paint: 'background:rgb(var(--gptdaddy-surface-rgb,248 250 253) / var(--gptdaddy-panel-opacity,0))!important' }
  ];
  style.textContent = rules.map(r => `${r.selector}{${r.paint}}`).join('\n');
  let timer = null, stopped = false, last = '';
  const events = [], marked = new Set(), cleanups = new Set();
  function ensureStyle() {
    const parent = document.head || document.documentElement;
    if (parent && style.parentNode !== parent) parent.append(style);
  }
  function isToolbar(e) {
    const pseudo = getComputedStyle(e, '::before');
    return getComputedStyle(e).position === 'sticky' && pseudo.position === 'absolute' &&
      pseudo.content !== 'none' && pseudo.content !== 'normal' && pseudo.pointerEvents === 'none' &&
      !!e.querySelector('button,input,[role="searchbox"]');
  }
  function repairPaint() {
    if (stopped) return;
    ensureStyle();
    const root = document.getElementById('root');
    for (const e of marked) {
      if (!e.isConnected || !e.querySelector('h1,h2') || !isToolbar(e)) {
        e.removeAttribute('data-gptdaddy-adapted-header');
        marked.delete(e);
      }
    }
    for (const heading of root?.querySelectorAll('h1,h2') || []) {
      if (heading.closest('[inert],article,[role="dialog"],.ProseMirror,[data-message-author-role]')) continue;
      for (let e = heading.parentElement; e && e !== root; e = e.parentElement) {
        if (marked.has(e)) break;
        if (isToolbar(e)) {
          e.setAttribute('data-gptdaddy-adapted-header', '');
          marked.add(e);
          break;
        }
      }
    }
  }
  function diagnose() {
    clearTimeout(timer);
    timer = null;
    if (stopped) return;
    const root = document.getElementById('root');
    const known = [...new Set(rules.filter(r => r.name.startsWith('shell-fade')).flatMap(r => [...document.querySelectorAll(r.selector)]))];
    const unknown = root ? [...root.querySelectorAll('[aria-hidden="true"]')].filter(e => {
      if (known.includes(e)) return false;
      const s = getComputedStyle(e);
      return s.pointerEvents === 'none' && s.backgroundImage.includes('gradient');
    }).slice(0, 12).map(e => ({tag:e.tagName, classes:String(e.className).slice(0, 300)})) : [];
    const failures = known.filter(e => getComputedStyle(e).backgroundImage !== 'none').length +
      [...marked].filter(e => {
        const p = getComputedStyle(e, '::before');
        return p.backgroundImage !== 'none' || !['rgba(0, 0, 0, 0)', 'transparent'].includes(p.backgroundColor);
      }).length;
    const record = {known:known.length, headers:marked.size, failures, unknown, root:!!root};
    const signature = JSON.stringify(record);
    if (signature !== last) {
      last = signature;
      events.push({time:new Date().toISOString(), ...record});
      if (events.length > 30) events.shift();
      if (unknown.length || failures) console.warn('[GPTDaddy surfaces: safe fallback]', record);
      try { sessionStorage.setItem('gptdaddy-surface-diagnostics', JSON.stringify(events)); } catch {}
    }
  }
  function scheduleDiagnostics() {
    if (!timer) timer = setTimeout(diagnose, 160);
  }
  // Critical paint runs before rendering; only diagnostics are debounced.
  const observer = new MutationObserver(records => {
    if (records.every(r => r.target === style || r.target.parentNode === style)) return;
    repairPaint();
    scheduleDiagnostics();
  });
  // Document exists even before <html>, unlike document.documentElement.
  observer.observe(document, {subtree:true, childList:true, attributes:true,
    attributeFilter:['class', 'style', 'aria-hidden', 'data-app-shell-fade']});
  function check() { repairPaint(); diagnose(); }
  const interval = setInterval(check, 10000);
  function onLayout() { repairPaint(); scheduleDiagnostics(); }
  function onStylesheetLoad(event) {
    if (event.target?.matches?.('link[rel~="stylesheet"]')) onLayout();
  }
  window.addEventListener('resize', onLayout);
  window.addEventListener('popstate', onLayout);
  document.addEventListener('load', onStylesheetLoad, true);
  const api = {version:VERSION, rules, events, check,
    onRemove(fn) { cleanups.add(fn); return () => cleanups.delete(fn); },
    remove() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer); clearInterval(interval); observer.disconnect();
      window.removeEventListener('resize', onLayout); window.removeEventListener('popstate', onLayout);
      document.removeEventListener('load', onStylesheetLoad, true);
      for (const fn of cleanups) fn();
      cleanups.clear();
      for (const e of marked) e.removeAttribute('data-gptdaddy-adapted-header');
      marked.clear(); style.remove();
      if (window[KEY] === api) delete window[KEY];
    }
  };
  window[KEY] = api;
  check();
  return api;
}
