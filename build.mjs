import { build } from 'esbuild'; import fs from 'fs'; import http from 'http'; import path from 'path';
const bundle = async entry => (await build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', legalComments: 'none', loader: { '.webp': 'dataurl' } })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const face = style => `@font-face{font-family:"Archivo Variable";font-style:${style};font-display:block;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-${style}.woff2`).toString('base64')}) format("woff2")}`, fontFace = () => face('normal') + face('italic');
async function make() {
  const js = await bundle('src/main.js'), css = fs.readFileSync('src/style.css', 'utf8').replace('/*FONT*/', fontFace), html = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
  fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/rivermere-gp.html', html); return html;
}
const h = await make(); console.log('dist/rivermere-gp.html', (h.length / 1024).toFixed(0) + ' KB');
if (process.argv.includes('--serve')) {
  const port = +process.env.PORT || 5188, page = (r, t) => r.writeHead(200, { 'content-type': 'text/html' }).end(t);
  http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://localhost'); try {
      if (u.pathname === '/') return page(r, await make());
      if (u.pathname === '/export') return page(r, `<!DOCTYPE html><meta charset="utf-8"><title>Asset export</title><style>${fontFace()}body{font:16px system-ui;padding:24px}</style><body><script type="module">${await bundle('src/export.js')}</script>`);
      if (u.pathname === '/bay') return page(r, `<!DOCTYPE html><meta charset="utf-8"><title>Car bay</title><style>${fontFace()}</style><body><script type="module">${await bundle('src/bay.js')}</script>`);
      if (u.pathname === '/lab') return page(r, `<!DOCTYPE html><meta charset="utf-8"><title>Sound lab</title><body><script type="module">${await bundle('src/lab.js')}</script>`);
      if (u.pathname === '/save' && q.method === 'POST' && /^http:\/\/(localhost|127\.0\.0\.1):/.test(q.headers.origin || '')) { // only from pages of this server, only into assets/
        const name = u.searchParams.get('name') || ''; if (!/^(cars|track|textures|cards)\/[a-z0-9_-]+\.(glb|png|webp)$/.test(name)) return r.writeHead(400).end(); const parts = []; for await (const c of q) parts.push(c); const file = path.join('assets', name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.concat(parts)); return r.writeHead(204).end();
      }
      if (/^\/assets\/cars\/[a-z0-9_-]+\.glb$/.test(u.pathname) && fs.existsSync('.' + u.pathname)) return r.writeHead(200, { 'content-type': 'model/gltf-binary' }).end(fs.readFileSync('.' + u.pathname));
      r.writeHead(404).end();
    } catch (e) { r.writeHead(500).end(String(e)); }
  }).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
}
