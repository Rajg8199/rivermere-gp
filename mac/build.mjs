// Builds "Rivermere GP.app" from the game and mac/App.swift, with the tools that come with macOS.
//   node mac/build.mjs          the app
//   node mac/build.mjs --dmg    the app and a disk image to pass on
//   node mac/build.mjs --test   a separate copy that can be driven by a script, for testing (see App.swift)
import { execFile } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url'; import { promisify } from 'util';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), test = process.argv.includes('--test'), run = async (cmd, ...a) => (await promisify(execFile)(cmd, a, { cwd: root, maxBuffer: 1e8 })).stdout;
const VERSION = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version, OLDEST = '14.0', name = 'Rivermere GP', id = test ? 'games.rivermere.gp.test' : 'games.rivermere.gp', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rivermere-')), app = path.join(tmp, name + '.app'), inside = (...p) => path.join(app, 'Contents', ...p);
for (const d of ['MacOS', 'Resources']) fs.mkdirSync(inside(d), { recursive: true });

// the game: one page with everything in it
const game = async () => { await run(process.execPath, 'build.mjs'); fs.copyFileSync(path.join(root, 'dist/rivermere-gp.html'), inside('Resources/game.html')); };
// the icon. macOS makes the tiny sizes from these by itself, in its own shape; given small pictures, it would put them in a frame
const icon = async () => { const set = path.join(tmp, 'AppIcon.iconset'); fs.mkdirSync(set); await Promise.all([128, 256, 512].flatMap(s => [1, 2].map(k => run('sips', '-z', String(s * k), String(s * k), 'mac/icon.png', '--out', path.join(set, `icon_${s}x${s}${k > 1 ? '@2x' : ''}.png`))))); await run('iconutil', '-c', 'icns', set, '-o', inside('Resources/AppIcon.icns')); };
// one program for both kinds of Mac; the test copy is only made for this one
const program = async () => { const exe = inside('MacOS', name), cpus = test ? [process.arch === 'arm64' ? 'arm64' : 'x86_64'] : ['arm64', 'x86_64'], parts = await Promise.all(cpus.map(async cpu => { const out = path.join(tmp, cpu); await run('swiftc', ...(test ? ['-Onone', '-D', 'TESTING'] : ['-O']), '-target', `${cpu}-apple-macosx${OLDEST}`, 'mac/App.swift', '-o', out); return out; })); await run('lipo', '-create', ...parts, '-output', exe); await run('strip', '-x', exe); };
await Promise.all([game(), icon(), program()]);

const plist = { CFBundleName: name, CFBundleDisplayName: name, CFBundleExecutable: name, CFBundleIdentifier: id, CFBundleIconFile: 'AppIcon', CFBundlePackageType: 'APPL', CFBundleInfoDictionaryVersion: '6.0', CFBundleShortVersionString: VERSION, CFBundleVersion: '1', CFBundleDevelopmentRegion: 'en', LSMinimumSystemVersion: OLDEST, LSApplicationCategoryType: 'public.app-category.racing-games', NSHumanReadableCopyright: 'All circuits, teams, drivers and sponsors are fictional.', NSPrincipalClass: 'NSApplication', NSHighResolutionCapable: true, LSSupportsGameMode: true, GCSupportsGameMode: true, GCSupportsControllerUserInteraction: true };
const xml = v => v === true ? '<true/>' : `<string>${v.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>`; fs.writeFileSync(inside('Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n${Object.entries(plist).map(([k, v]) => `  <key>${k}</key>${xml(v)}`).join('\n')}\n</dict></plist>\n`); fs.writeFileSync(inside('PkgInfo'), 'APPL????'); await run('plutil', '-lint', inside('Info.plist'));

// signed for this Mac only; passing it on without a warning would need an Apple Developer ID
await run('codesign', '--force', '--sign', '-', '--identifier', id, app); await run('codesign', '--verify', '--strict', app);
const out = path.join(root, test ? 'mac/test' : '.', name + '.app'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.rmSync(out, { recursive: true, force: true }); await run('ditto', app, out);
const size = p => fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((n, f) => n + size(path.join(p, f)), 0) : fs.statSync(p).size; console.log(path.relative(root, out), (size(out) / 1048576).toFixed(1) + ' MB,', (await run('lipo', '-archs', path.join(out, 'Contents/MacOS', name))).trim());

if (process.argv.includes('--dmg')) { const box = path.join(tmp, 'box'); fs.mkdirSync(box); await run('ditto', app, path.join(box, name + '.app')); fs.symlinkSync('/Applications', path.join(box, 'Applications')); const dmg = path.join(root, name + '.dmg'); await run('hdiutil', 'create', '-volname', name, '-srcfolder', box, '-ov', '-format', 'UDZO', dmg); console.log(path.relative(root, dmg), (fs.statSync(dmg).size / 1048576).toFixed(1) + ' MB'); }
fs.rmSync(tmp, { recursive: true, force: true });
