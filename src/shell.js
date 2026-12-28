// The first thing on the page, before the game itself. It does two jobs:
// 1. it tells the browser how to install the game as an app (Windows, Mac, Android and iPhone), where the page comes from a web server;
// 2. on phones it makes the game lie on its side, however the phone is held and even when its rotation is locked: the page puts itself into a frame and turns that frame.
// The game inside only ever sees a wide window, so nothing else has to know about it.
(() => {
  const q = new URLSearchParams(location.search), first = window.top === window, web = /^https?:$/.test(location.protocol) && !/\.example$/.test(location.hostname) /* the address inside the Windows app, where there is nothing to install */, head = document.head; let frame = null;
  const tell = () => { for (const w of [window, frame?.contentWindow]) w?.dispatchEvent(new Event('rivermere:install')); };
  if (web && first) {
    for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['icon', 'icon-192.png'], ['apple-touch-icon', 'apple-touch-icon.png']]) { const l = document.createElement('link'); l.rel = rel; l.href = href; head.append(l); }
    if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || q.has('offline'))) navigator.serviceWorker.register('sw.js').catch(() => { /* played without being kept for later */ });
    // the browser offers to install the game: kept until the player presses the button in the settings
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.offer = e; tell(); }); addEventListener('appinstalled', () => { window.offer = null; tell(); });
  }
  const touch = matchMedia('(pointer: coarse)').matches || q.has('phone'); if (!first || !touch || q.has('framed') || q.has('upright')) return; window.shell = true;
  // Called by the first line of the body, see index.html. The rest of this page is not needed: the frame loads it again, from what the browser has kept.
  // It must not stop any sooner. Chrome waits for the body before it draws a page, and a page that has never been drawn gets no touches: on Android nobody could press a button
  window.frameUp = () => { window.stop();
  const { body } = document, css = document.createElement('style'), probe = document.createElement('i'); q.set('framed', '1');
  css.textContent = 'html,body{margin:0;height:100%;background:#07080a;overflow:hidden;touch-action:none;overscroll-behavior:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}body{position:fixed;inset:0}iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0;background:#07080a}i{position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}'; head.append(css);
  frame = document.createElement('iframe'); frame.title = 'Rivermere GP'; frame.allow = 'fullscreen; autoplay; gamepad; clipboard-write; web-share; screen-wake-lock; accelerometer; gyroscope'; frame.allowFullscreen = true; frame.src = `${location.pathname}?${q}${location.hash}`;
  // turned a quarter to the right while the screen is upright; the notch and the rounded corners turn with it
  const lay = () => {
    const w = innerWidth, h = innerHeight, tall = h > w, p = getComputedStyle(probe), [t, r, b, l] = ['Top', 'Right', 'Bottom', 'Left'].map(k => p['padding' + k]), at = tall ? [r, b, l, t] : [t, r, b, l];
    frame.style.width = `${tall ? h : w}px`; frame.style.height = `${tall ? w : h}px`; frame.style.transform = tall ? `translateX(${w}px) rotate(90deg)` : 'none';
    try { const s = frame.contentDocument.documentElement.style; ['t', 'r', 'b', 'l'].forEach((k, i) => s.setProperty('--sa-' + k, at[i])); } catch { /* not loaded yet */ }
  };
  body.append(probe, frame); lay(); addEventListener('resize', lay); addEventListener('orientationchange', () => setTimeout(lay, 250)); frame.addEventListener('load', () => { lay(); frame.contentWindow.focus(); tell(); });
  addEventListener('hashchange', () => { try { frame.contentWindow.location.hash = location.hash; } catch { /* the game starts without it */ } }); };
})();
