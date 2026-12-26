import { $ } from './ui.js';
// The game as an app of its own: an icon, the whole screen, and it starts without a connection. Every browser does this in its own way, so the settings say how it works in this one.
export function setupInstall() {
  let host = window; try { if (window.top !== window && window.top.shell) host = window.top; } catch { /* inside somebody else's page */ } // on a phone the browser talks to the outer page, see shell.js
  const nav = navigator, web = /^https?:$/.test(location.protocol) && host.top === host, there = matchMedia('(display-mode: fullscreen), (display-mode: standalone), (display-mode: window-controls-overlay)').matches && !document.fullscreenElement || nav.standalone === true || host.navigator.standalone === true;
  const pad = nav.maxTouchPoints > 1, apple = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Mac/.test(nav.platform) && pad), safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(nav.userAgent);
  const fill = () => {
    const offer = host.offer, how = apple ? 'In Safari, tap Share and then Add to Home Screen. The game gets its own icon, fills the screen and works without a connection.' : safari ? 'In the menu bar, choose File and then Add to Dock.' : /Android/.test(nav.userAgent) && !offer ? 'Open the menu of your browser and choose Install or Add to Home screen.' : '';
    $('fApp').hidden = !web || there || !(offer || how); $('appGo').hidden = !offer; $('appT').textContent = offer ? 'It gets its own icon, fills the screen and works without a connection.' : how;
  };
  $('appGo').onclick = async () => { const offer = host.offer; if (!offer) return; host.offer = null; try { await offer.prompt(); await offer.userChoice; } catch { /* the player thought better of it */ } fill(); }; addEventListener('rivermere:install', fill); fill(); return { fill };
}
