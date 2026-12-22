// A QR code for a short address (up to 53 letters): version 3, error level L, mask 0. Gives rows of true and false, 29 by 29.
(function (root) {
  root.qr = function (text) {
    const N = 29, bytes = [...new TextEncoder().encode(text)]; if (bytes.length > 53) return null;
    // The data: "bytes" mode, how many, the letters, then filling up to 55.
    let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('') + '0000'; bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
    const data = bits.match(/.{8}/g).map(b => parseInt(b, 2)).slice(0, 55); for (let i = 0; data.length < 55; i++) data.push(i % 2 ? 17 : 236);
    // Reed-Solomon: 15 numbers that repair a dirty or bent code.
    const exp = [], log = []; for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x = x << 1 ^ (x > 127 ? 285 : 0); } const mul = (a, b) => a && b ? exp[(log[a] + log[b]) % 255] : 0;
    let gen = [1]; for (let i = 0; i < 15; i++) gen = [...gen, 0].map((c, j) => c ^ mul(gen[j - 1] || 0, exp[i]));
    const rest = [...data, ...Array(15).fill(0)]; for (let i = 0; i < 55; i++) { const f = rest[i]; if (f) gen.forEach((g, j) => { rest[i + j] ^= mul(g, f); }); }
    const all = [...data, ...rest.slice(55)].map(b => b.toString(2).padStart(8, '0')).join('');
    const m = Array.from({ length: N }, () => Array(N).fill(null)), put = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) m[r][c] = !!v; };
    for (const [R, C] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); put(R + r, C + c, d !== 2 && d < 4); }
    for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) put(22 + r, 22 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
    for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = i % 2 === 0;
    const F = '111011111000100'; // level L with mask 0, in the standard's own code
    for (let i = 0; i < 15; i++) { const v = F[i] === '1'; if (i < 6) m[8][i] = v; else if (i < 8) m[8][i + 1] = v; else if (i === 8) m[7][8] = v; else m[14 - i][8] = v; if (i < 7) m[N - 1 - i][8] = v; else m[8][N - 15 + i] = v; }
    m[N - 8][8] = true;
    for (let c = N - 1, up = true, k = 0; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < N; i++) for (const x of [c, c - 1]) { const r = up ? N - 1 - i : i; if (m[r][x] === null) m[r][x] = (all[k++] === '1') !== ((r + x) % 2 === 0); } }
    return m;
  };
})(typeof window === 'undefined' ? module.exports : window);
