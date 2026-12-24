/* Runs the team's PyTorch LSTM in the browser. Source: _build/books/reader.js, weights packed by export.py. */
const EMB = 300, HID = 512, LEN = 250, AUTHORS = 1932, LAYERS = 3, CORE = 12000, PER = 109002, ROW = 4 + EMB;
const KERNEL = 'AGFzbQEAAAABCQFgBX9/f39/AAIPAQNlbnYGbWVtb3J5AgAAAwIBAAcTAgZtYXR2ZWMAAAZtZW1vcnkCAArrAQHoAQIDfwJ7IAEgBEECdGohBgNAIAMgB0oEQP0MAAAAAAAAAAAAAAAAAAAAACEI/QwAAAAAAAAAAAAAAAAAAAAAIQkgASEEA0AgBEEgaiIFIAZNBEAgCCAA/QAEACAE/QAEAP3mAf3kASEIIAkgAP0ABBAgBP0ABBD95gH95AEhCSAFIQQgAEEgaiEADAELCyAEIAZJBEAgCCAA/QAEACAE/QAEAP3mAf3kASEIIABBEGohAAsgAiAIIAn95AEiCP0fACAI/R8BkiAI/R8CkiAI/R8DkjgCACACQQRqIQIgB0EBaiEHDAELCws=';
let model;

async function get(url, tell) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!tell || !r.body) return r.arrayBuffer();
  const parts = []; let n = 0;
  for (const s = r.body.getReader(); ;) { const { done, value } = await s.read(); if (done) break; parts.push(value); tell(n += value.length) }
  const all = new Uint8Array(n); n = 0;
  for (const p of parts) { all.set(p, n); n += p.length }
  return all.buffer;
}

async function load(base, tell) {
  const [bin, text] = await Promise.all([get(base + 'core.bin', tell), get(base + 'words.txt')]);
  const words = new Map(new TextDecoder().decode(text).split('\n').map((w, i) => [w, i]));
  const mem = new WebAssembly.Memory({ initial: 480 }), view = new DataView(bin); let at = 0, top = 0;
  const room = n => { const a = new Float32Array(mem.buffer, top, n); top += Math.ceil(n * 4 / 16) * 16; return a };
  const floats = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++, at += 4) a[i] = view.getFloat32(at, true); return a };
  const matrix = (rows, cols) => {
    const scale = floats(rows), bias = floats(rows), q = new Int8Array(bin, at, rows * cols), w = room(rows * cols); at += rows * cols;
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) w[i] = q[i] * scale[r];
    return { w, bias, rows, cols };
  };
  const layers = []; for (let n = 0; n < LAYERS; n++) layers.push(matrix(4 * HID, (n ? HID : EMB) + HID));
  const out = matrix(AUTHORS, HID), x = room(2 * HID), y = room(4 * HID);
  let times;
  try {
    const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(KERNEL), c => c.charCodeAt(0)), { env: { memory: mem } });
    times = m => instance.exports.matvec(m.w.byteOffset, x.byteOffset, y.byteOffset, m.rows, m.cols);
  } catch { // no SIMD in this browser: slower, same answer
    times = ({ w, rows, cols }) => { for (let r = 0, i = 0; r < rows; r++) { let s = 0; for (let c = 0; c < cols; c++, i++) s += w[i] * x[c]; y[r] = s } };
  }
  return { base, words, layers, out, x, y, times, vectors: new Map(), core: new Uint8Array(bin, at) };
}

// The same clean-up as the Python tokenizer: lower case, punctuation to spaces, split
const split = text => text.toLowerCase().replace(/[^\p{L}\p{N}_\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, LEN);

function unpack(bytes, at) {
  const v = new DataView(bytes.buffer, bytes.byteOffset + at, ROW), s = v.getFloat32(0, true), a = new Float32Array(EMB);
  for (let i = 0; i < EMB; i++) a[i] = v.getInt8(4 + i) * s;
  return a;
}

// Common words are already here. Each rare one is a 304-byte slice of a bigger file.
async function vector(id, again = true) {
  const { vectors, core, base } = model;
  if (vectors.has(id)) return;
  if (id < CORE) return void vectors.set(id, unpack(core, id * ROW));
  const n = id - CORE, at = (n % PER) * ROW, stop = new AbortController();
  try {
    const r = await fetch(`${base}rare-${Math.floor(n / PER)}.bin`, { headers: { Range: `bytes=${at}-${at + ROW - 1}` }, signal: stop.signal });
    if (r.status !== 206) { stop.abort(); throw new Error('range ' + r.status) }
    vectors.set(id, unpack(new Uint8Array(await r.arrayBuffer()), 0));
  } catch (e) { if (!again) throw e; await vector(id, false) }
}

async function read(text) {
  const words = split(text), ids = words.map(w => model.words.get(w) ?? 1), { layers, out, x, y, times, vectors } = model;
  await Promise.all([...new Set([0, 1, ...ids])].map(vector));
  const h = layers.map(() => new Float32Array(HID)), c = layers.map(() => new Float32Array(HID)), sig = v => 1 / (1 + Math.exp(-v));
  for (let t = 0; t < LEN; t++) { // short passages are padded, as they were in training
    let input = vectors.get(ids[t] ?? 0);
    for (let n = 0; n < LAYERS; n++) {
      x.set(input); x.set(h[n], input.length); times(layers[n]);
      const b = layers[n].bias, H = h[n], C = c[n];
      for (let i = 0; i < HID; i++) {
        C[i] = sig(y[HID + i] + b[HID + i]) * C[i] + sig(y[i] + b[i]) * Math.tanh(y[2 * HID + i] + b[2 * HID + i]);
        H[i] = sig(y[3 * HID + i] + b[3 * HID + i]) * Math.tanh(C[i]);
      }
      input = H;
    }
  }
  x.set(h[LAYERS - 1]); times(out);
  return { scores: Array.from({ length: AUTHORS }, (_, i) => y[i] + out.bias[i]), count: words.length, unknown: [...new Set(words.filter((_, i) => ids[i] === 1))] };
}

onmessage = async ({ data: { id, base, text } }) => {
  try {
    model ??= await load(base, n => postMessage({ id, loaded: n }));
    postMessage({ id, ...await read(text) });
  } catch (e) { postMessage({ id, error: String(e) }) }
};
