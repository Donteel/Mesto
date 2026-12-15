/**
 * Lot: a quarter of 5 × 5 city blocks on a rounded plinth, each block at its
 * own height. One cell is an empty lot, a thin plate where a building should
 * stand: the page that is not here. At rest the lot carries the bright
 * stroke. The pointer is projected onto the ground and the block under it
 * lifts on its spring and takes the bright stroke; over the lot nothing
 * rises. The slider is the lift, in world units.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, unproj, spring, stepS,
  mk, pointer, put, register, disposer, solid,
} = HL;

const N = 5, CELL = 24, FOOT = 18, PB = 5, EXT = N * CELL;
const LOT = [3, 3];
// Rest heights: a low edge toward the viewer, a taller middle and a tower.
const H = [
  [30, 44, 26, 34, 20],
  [40, 58, 46, 30, 22],
  [28, 42, 36, 24, 14],
  [22, 30, 18, 0, 10],
  [14, 18, 12, 8, 8],
];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.62);
  fit(C, [[-6, -6, -PB], [EXT + 6, EXT + 6, -PB], [EXT + 6, -6, -PB], [-6, EXT + 6, -PB], [CELL * 1.5, CELL * 1.5, 58 + 34]], 200, 166);
  const P = proj(C), front = facing(C);
  let lift = value, over = null;

  const g = mk("g", {}, svg), cells = [];
  const [pr, pi] = rings(-6, -6, EXT + 6, EXT + 6, 9, 2.2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));
  // Diagonal by diagonal from the back corner: appending is painting back to front.
  for (let s = 0; s <= 2 * (N - 1); s++) for (let i = 0; i < N; i++) {
    const j = s - i;
    if (j < 0 || j >= N) continue;
    const lot = i === LOT[0] && j === LOT[1];
    const x0 = i * CELL + (CELL - FOOT) / 2, y0 = j * CELL + (CELL - FOOT) / 2;
    const [ring, inner] = rings(x0, y0, x0 + FOOT, y0 + FOOT, lot ? 2 : 3, lot ? 0.8 : 1.1);
    const h0 = lot ? 0.8 : H[j][i];
    cells.push({ i, j, lot, h0, ring, inner, sp: spring(h0, { eps: 0.04 }), el: solid(g), drawn: NaN, hi: null });
  }
  const byCell = new Map();
  cells.forEach((c) => byCell.set(c.i + "," + c.j, c));
  let chosen = null;

  function draw(c) {
    const h = Math.max(0.6, c.sp.x);
    const hi = chosen ? c === chosen : c.lot;
    if (h === c.drawn && hi === c.hi) return;
    c.drawn = h; c.hi = hi;
    put(c.el, prism(P, front, c.ring, c.inner, 0, h));
    c.el.sil.classList.toggle("hi", hi);
  }

  const B = register(stage, (dt) => {
    let m = false;
    for (const c of cells) { if (stepS(c.sp, dt)) m = true; draw(c); }
    return m;
  });
  bag.add(B.unregister);

  function retarget() {
    chosen = null;
    if (over) {
      const i = Math.floor(over[0] / CELL), j = Math.floor(over[1] / CELL);
      if (i >= 0 && j >= 0 && i < N && j < N) chosen = byCell.get(i + "," + j);
    }
    for (const c of cells) c.sp.t = c === chosen && !c.lot ? c.h0 + clamp(lift, 0, 34) : c.h0;
    read.textContent = !chosen ? "rest" : chosen.lot ? "empty" : `block ${chosen.i}·${chosen.j}`;
    for (const c of cells) c.hi = undefined;
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 0); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "lot",
  means: "A city quarter with one empty lot: the block under the pointer rises, the lot stays empty.",
  rules: [1, 4, 5, 9],
  range: [12, 22, 34],
  tour: [[150, 150], [250, 165], [232, 232], null],
  mount,
});
