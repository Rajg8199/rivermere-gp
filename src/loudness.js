// Perceived loudness the way broadcasters measure it (ITU-R BS.1770, "LUFS"): the ear hears mids more than deep bass.
export function kWeight(a, fs) {
  const run = (x, [b0, b1, b2, a1, a2]) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  let K = Math.tan(Math.PI * 1681.974 / fs), Q = 0.7071752, Vh = 10 ** (3.99984 / 20), Vb = Vh ** 0.4996668, d = 1 + K / Q + K * K; const shelf = [(Vh + Vb * K / Q + K * K) / d, 2 * (K * K - Vh) / d, (Vh - Vb * K / Q + K * K) / d, 2 * (K * K - 1) / d, (1 - K / Q + K * K) / d];
  K = Math.tan(Math.PI * 38.13547 / fs); Q = 0.5003270; d = 1 + K / Q + K * K; return run(run(a, shelf), [1, -2, 1, 2 * (K * K - 1) / d, (1 - K / Q + K * K) / d]);
}
export const toLufs = power => -0.691 + 10 * Math.log10(power + 1e-12);
// loudness in overlapping 0.4 s blocks; the overall figure skips silence and quiet passages
export function loudness(channels, fs) {
  const w = channels.map(c => kWeight(c, fs)), n = Math.round(fs * 0.4), hop = Math.round(fs * 0.1), blocks = []; for (let o = 0; o + n <= w[0].length; o += hop) { let q = 0; for (const c of w) for (let i = o; i < o + n; i++) q += c[i] * c[i]; blocks.push(q / n); }
  const mean = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), loud = blocks.filter(b => toLufs(b) > -70), gate = toLufs(mean(loud)) - 10; return { all: toLufs(mean(loud.filter(b => toLufs(b) > gate))), blocks: blocks.map(toLufs) };
}
// Sliders run 0 to 1 with 0.7 as the designed level; the curve follows how the ear judges "half as loud".
export const law = x => x <= 0 ? 0 : (x / 0.7) ** 1.7;
