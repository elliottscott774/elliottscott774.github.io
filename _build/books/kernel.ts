// y = W x for 32-bit floats, four at a time. The column count is always a multiple of 4.
export function matvec(W: usize, x: usize, y: usize, rows: i32, cols: i32): void {
  const end = x + ((<usize>cols) << 2);
  for (let r = 0; r < rows; r++) {
    let a = f32x4.splat(0), b = f32x4.splat(0), p = x;
    for (; p + 32 <= end; p += 32, W += 32) {
      a = f32x4.add(a, f32x4.mul(v128.load(W), v128.load(p)));
      b = f32x4.add(b, f32x4.mul(v128.load(W, 16), v128.load(p, 16)));
    }
    if (p < end) { a = f32x4.add(a, f32x4.mul(v128.load(W), v128.load(p))); W += 16; }
    a = f32x4.add(a, b);
    f32.store(y, f32x4.extract_lane(a, 0) + f32x4.extract_lane(a, 1) + f32x4.extract_lane(a, 2) + f32x4.extract_lane(a, 3));
    y += 4;
  }
}
