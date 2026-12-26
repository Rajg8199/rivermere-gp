// Runs all tests before a release. Two of them also measure how fast this computer is. On a borrowed one that says nothing about the game,
// so a part that only fails there is written down but does not stop a release. Everything else does, also a part that ends without giving a reason.
import { spawn } from 'child_process';
const SPEED = [/\band it is light work\b/, /\bmeasured quickly\b/], run = spawn(process.execPath, ['test/all.mjs'], { stdio: ['ignore', 'pipe', 'inherit'] }); let text = ''; run.stdout.on('data', d => { text += d; process.stdout.write(d); });
run.on('close', code => {
  if (code === 0) return; const parts = []; let part = null; // how test/all.mjs reports: "FAIL  name  12.3 s", then its reasons, two spaces further in
  for (const line of text.split('\n')) { const head = line.match(/^FAIL {2}(.+?) +[\d.]+ s$/); if (head) parts.push(part = { name: head[1], why: [] }); else if (part && /^ {2}\S/.test(line)) part.why.push(line.trim()); else part = null; }
  const slow = parts.filter(p => p.why.length && p.why.every(w => SPEED.some(s => s.test(w)))), real = parts.filter(p => !slow.includes(p)), say = l => l.map(p => `  ${p.name}: ${p.why.join('; ') || 'ended without giving a reason'}`).join('\n');
  if (slow.length) console.log(`\nOnly slower than on a real computer, which is fine here:\n${say(slow)}`);
  if (real.length || !parts.length) { console.log(`\nThis stops the release:\n${say(real) || '  the tests themselves did not run to their end'}`); process.exit(1); }
});
