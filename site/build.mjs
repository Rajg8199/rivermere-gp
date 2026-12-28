// node site/build.mjs : the website and the game together in out/, as the web server offers them: the site at /, the game at /play/
// node site/build.mjs --serve : the same, and shows it at http://localhost:5190
import { execFileSync } from 'child_process'; import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(root, ...p), out = at('out'), HOST = 'https://rivermere-gp.vercel.app';
execFileSync(process.execPath, ['build.mjs'], { cwd: root, stdio: 'inherit' }); fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(at('site'), out, { recursive: true, filter: f => !/(^|\/)(build\.mjs|\.DS_Store)$/.test(f) });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true }); for (const s of ['normal', 'italic']) fs.copyFileSync(at(`node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-${s}.woff2`), path.join(out, 'fonts', `archivo-${s}.woff2`));
// the game, with what a browser needs to install it and to start it without a connection
const play = path.join(out, 'play'); fs.mkdirSync(play); for (const f of fs.readdirSync(at('dist'))) if (/^(manifest\.webmanifest|sw\.js|(icon|apple)-[\w-]+\.png)$/.test(f)) fs.copyFileSync(at('dist', f), path.join(play, f)); fs.copyFileSync(at('dist/rivermere-gp.html'), path.join(play, 'index.html'));
// the game used to be at /: what it left in browsers there is taken away again
fs.copyFileSync(at('web/gone.js'), path.join(out, 'sw.js')); for (const n of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) fs.copyFileSync(at('dist', n), path.join(out, n));
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${HOST}/sitemap.xml\n`); fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${HOST}/</loc></url><url><loc>${HOST}/play/</loc></url></urlset>\n`);
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0); console.log('out/', (size(out) / 1048576).toFixed(1), 'MB');
if (process.argv.includes('--serve')) {
  const KIND = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.xml': 'text/xml', '.txt': 'text/plain' }, port = +process.env.PORT || 5190;
  http.createServer((q, r) => {
    const u = new URL(q.url, 'http://localhost'), f = path.join(out, path.normalize(decodeURIComponent(u.pathname))); if (!f.startsWith(out)) return r.writeHead(403).end(); if (fs.existsSync(f) && fs.statSync(f).isDirectory() && !u.pathname.endsWith('/')) return r.writeHead(308, { location: u.pathname + '/' + u.search }).end();
    const file = u.pathname.endsWith('/') ? path.join(f, 'index.html') : f; if (!fs.existsSync(file)) return r.writeHead(404).end('Not here'); const all = fs.statSync(file).size, part = /bytes=(\d*)-(\d*)/.exec(q.headers.range || ''), a = part ? +part[1] || 0 : 0, b = part && part[2] ? Math.min(+part[2], all - 1) : all - 1; // films are fetched in parts
    r.writeHead(part ? 206 : 200, { 'content-type': KIND[path.extname(file)] || 'application/octet-stream', 'content-length': b - a + 1, 'accept-ranges': 'bytes', ...(part ? { 'content-range': `bytes ${a}-${b}/${all}` } : {}) }); fs.createReadStream(file, { start: a, end: b }).pipe(r);
  }).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
}
