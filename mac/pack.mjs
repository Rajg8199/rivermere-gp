// Packs the Mac app into dist/Rivermere-GP.dmg, the file that people download.
//   node mac/pack.mjs [1.2.3]     builds the app first; without a version it takes the one from package.json
import { execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), name = 'Rivermere GP', out = path.join(root, 'dist/Rivermere-GP.dmg'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rivermere-dmg-')), run = (cmd, ...a) => execFileSync(cmd, a, { cwd: root, encoding: 'utf8', maxBuffer: 1e8 });
const version = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version; if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`A version looks like 1.2.3, not like ${version}`);
const NOTE = `Rivermere GP

Drag Rivermere GP onto Applications, then open it from there.

The first time, your Mac asks. The game is free and not signed with a paid certificate from Apple,
so macOS says that it could not check it. This is how you open it:

  1. Open Rivermere GP. A message appears. Press Done.
  2. Open System Settings, then Privacy & Security, and scroll down.
  3. Next to "Rivermere GP was blocked", press Open Anyway, and confirm it.

You only do this once. It needs macOS 14 or newer.
`;
let disk = null; try {
  process.stdout.write(run(process.execPath, 'mac/build.mjs')); const box = path.join(tmp, 'box'), app = path.join(box, name + '.app'), plist = path.join(app, 'Contents/Info.plist'), id = 'games.rivermere.gp'; fs.mkdirSync(box); run('ditto', path.join(root, name + '.app'), app);
  // the version of this release; after that the signature has to be made again
  run('plutil', '-replace', 'CFBundleShortVersionString', '-string', version, plist); run('plutil', '-replace', 'CFBundleVersion', '-string', version, plist); run('codesign', '--force', '--sign', '-', '--identifier', id, app); run('codesign', '--verify', '--deep', '--strict', app);
  const cpus = run('lipo', '-archs', path.join(app, 'Contents/MacOS', name)).trim(); if (!/x86_64/.test(cpus) || !/arm64/.test(cpus)) throw new Error('The app must run on both kinds of Mac, not only on ' + cpus);
  fs.symlinkSync('/Applications', path.join(box, 'Applications')); fs.writeFileSync(path.join(box, 'If your Mac asks.txt'), NOTE); fs.copyFileSync(path.join(app, 'Contents/Resources/AppIcon.icns'), path.join(box, '.VolumeIcon.icns'));
  // first a disk that can be written on, to give it the icon of the game; then a small one to pass on
  const draft = path.join(tmp, 'draft.dmg'), place = path.join(tmp, 'disk'); run('hdiutil', 'create', '-quiet', '-volname', name, '-fs', 'HFS+', '-srcfolder', box, '-format', 'UDRW', draft); fs.mkdirSync(place); run('hdiutil', 'attach', '-quiet', '-nobrowse', '-noautoopen', '-mountpoint', place, draft); disk = place;
  run('xattr', '-wx', 'com.apple.FinderInfo', '0000000000000000' + '0400' + '0'.repeat(44), place); // this disk has an icon of its own
  for (let i = 0; ; i++) { try { run('hdiutil', 'detach', '-quiet', place); disk = null; break; } catch (e) { if (i > 5) throw e; execFileSync('sleep', ['1']); } } // the system may still be looking at it
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.rmSync(out, { force: true }); run('hdiutil', 'convert', '-quiet', draft, '-format', 'ULFO', '-o', out); run('hdiutil', 'verify', '-quiet', out);
  console.log(`${path.relative(root, out)}, version ${version}, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB, ${cpus}`);
} finally { if (disk) try { run('hdiutil', 'detach', '-force', '-quiet', disk); } catch { /* already gone */ } fs.rmSync(tmp, { recursive: true, force: true }); }
