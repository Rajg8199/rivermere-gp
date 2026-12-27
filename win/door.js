// Runs before the game, inside its page. The game looks for a door like this one to find out whether it runs inside an app (the Mac app has the same):
// then the sound starts at once, the race pauses when another window comes to the front, and the app hears what is going on.
(() => {
  const app = m => (top.chrome?.webview || window.chrome?.webview)?.postMessage(m), page = document;
  const door = { postMessage(m) {
    // the pointer is only in the way while driving; it comes back as soon as the mouse moves
    if (typeof m === 'string') { if (m === 'play' && page.documentElement) page.documentElement.style.cursor = 'none'; return app(m); }
    // a photograph: handed over as a file, which App.cs puts into Pictures
    if (!m?.save) return; const a = page.createElement('a'), file = new Blob([Uint8Array.from(atob(m.data), c => c.charCodeAt(0))], { type: 'image/jpeg' }); a.href = URL.createObjectURL(file); a.download = m.save; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } };
  Object.defineProperty(window, 'webkit', { value: { messageHandlers: { rivermere: door } } });
  // without a graphics chip the game explains what to do in a browser. In here there is no browser with settings
  addEventListener('DOMContentLoaded', () => { const say = page.querySelectorAll('#plain p'); if (say.length !== 2) return; say[0].textContent = 'The game cannot use the graphics chip of this computer, so it will run very slowly.'; say[1].textContent = 'A newer driver often helps. Look in Windows Update, or on the website of the maker of the chip.'; });
  addEventListener('mousemove', e => { if ((e.movementX || e.movementY) && page.documentElement.style.cursor) page.documentElement.style.cursor = ''; }, true);
  addEventListener('keydown', e => { if (e.code !== 'F11' && !(e.altKey && (e.code === 'Enter' || e.code === 'NumpadEnter'))) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) app('whole screen'); }, true);
})();
