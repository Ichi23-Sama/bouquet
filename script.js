'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d'), { sin, cos, sqrt, PI, abs, min, max, random: R } = Math;
const tau = 2 * PI;

// Particle layout: x, y, z, palette index, brightness, edge and three random seeds.
let cursor = 0;
const points = new Float32Array(900000 * 9), clamp = (x, l = 0, h = 1) => min(h, max(l, x));

function dot(x, y, z, type, light, edge = 0) {
  const fuzz = R() < .035 ? .09 : .009;
  points.set([x + fuzz * (R() - .5), y + fuzz * (R() - .5), z + fuzz * (R() - .5), type, light * (.93 + .14 * R()), edge, R(), R(), R()], cursor);
  cursor += 9;
}

// Local flower coordinates: the z axis points out through the corolla.

function createFlower(x, y, z, size, yaw, tilt, tone) {
  const c = cos(yaw), s = sin(yaw), a = cos(tilt), b = sin(tilt);
  function local(u, v, w, k, l, e) {
    dot(x + size * (c * u + s * (a * w - b * v)), y + size * (a * v + b * w), z + size * (c * (a * w - b * v) - s * u), k, l, e);
  }
  if (tone === 4) {
    // Two offset whorls of recurved tepals and six pollen-bearing anthers.
    for (let j = 0; j < 6; j++) {
      const axis = yaw * .34 + j * PI / 3 + .24;
      for (let n = 0; n < 4200; n++) {
        const t = R();
        const u = 2 * R() - 1;
        const r = .04 + 1.11 * t ** 1.35;
        const w = u * (j % 2 ? .275 : .35) * sin(PI * t) ** .79;
        const h = -.12 + .81 * sin(t * 2.2) - .32 * t ** 6 + .13 * u * u * sin(PI * t) + .027 * sin(14 * t + j) * u * u;
        const light = .88 + .06 * t + .03 * cos(u * 4) + .045 * sin(axis), 
        // Deep raspberry along the midrib, fading toward the curled edges.
        fade = clamp((t - .37) * 1.32 + .71 * u * u + .13 * abs(u) + .07 * cos(6 * t + j)), shade = 7 + Math.round(127 * fade);
        local(r * cos(axis) - w * sin(axis), r * sin(axis) + w * cos(axis), h, t < .14 && abs(u) < .25 ? 5 : shade, light, abs(u) ** 10 * .38);
      }
      let q = axis + .36;
      for (let n = 0; n < 550; n++) {
        const tip = n > 325;
        const t = tip ? 1 : R();
        const r = .04 + .22 * t * t + (R() - .5) * (tip ? .06 : .025);
        const w = (R() - .5) * (tip ? .16 : .025);
        local(r * cos(q) - w * sin(q), r * sin(q) + w * cos(q), .2 + .76 * t + .04 * cos(j * 3) + w * .33, tip ? 6 : 5, .99, 0);
      }
    }
    return;
  }
  // Peonies have broad guard petals around densely folded inner petals.
  for (let k = 0; k < 68; k++) {
    const f = (k + .5) / 68;
    const guard = k >= 51;
    const phase = k * 2.39996 + yaw + .26 * R();
    const radius = .025 + .94 * f;
    const span = guard ? .54 : .22 + .84 / (1 + 10 * f);
    const peak = .63 - .57 * f * f + .14 * (R() - .5);
    const curl = R() * .14;
    const seed = tau * R();
    for (let j = 0; j < (guard ? 1050 : 315); j++) {
      const u = 2 * R() - 1;
      const t = R() ** .36;
      const rim = t ** 6;
      const wave = sin(9 * u + seed) + .48 * sin(18 * u + phase) + .24 * cos(32 * u + seed);
      const h = -.55 + (peak + .55) * t - .21 * u * u * t + rim * (guard ? .024 : .044) * wave;
      const theta = phase + span * u * (.65 + .35 * t) + .12 * sin(t * 4 + seed);
      const r = radius * (.17 + .91 * sin(t * 1.69) - .12 * u * u) + rim * (.022 * wave + curl - .13) + .035 * sin(5 * u + seed) * t;
      const light = .47 + .34 * t ** 3 + .25 * rim - .1 * u * u + .06 * cos(theta + 2) + .05 * wave;
      local(
        r * cos(theta),
        r * sin(theta),
        h,
        135 + Math.round(127 * clamp(.08 + .65 * t ** 3 + .19 * rim + .07 * (tone - 2) + .05 * wave)),
        .9 + .06 * cos(theta + 2) - .05 * u * u + .04 * t,
        t ** 16
      );
    }
  }
}

// A low collar, two staggered tiers and a crown.
const tiers = [[13, 1.91, .49, .32, .565], [9, 1.41, 1.27, .76, .61], [4, .78, 1.91, 1.14, .65], [1, 0, 2.28, 1.57, .61]];
tiers.forEach(([count, r, y, tilt, size], row) => {
  for (let j = 0; j < count; j++) {
    const q = j * tau / count + [.06, .34, -.12, 0][row];
    const lily = [[0, 4, 7, 10], [2, 6], [0], []][row].includes(j);
    const radius = r + (lily ? .075 : 0) + .04 * cos(5 * q);
    const tone = [2, 1, 3, 2, 3, 1, 2][(j + row * 3) % 7];
    createFlower(
      radius * sin(q),
      y - .35 + .05 * sin(4 * q) + .035 * lily,
      radius * cos(q),
      size * (lily ? 1.06 : 1.19 + .05 * cos(3 * q)),
      q,
      tilt,
      lily ? 4 : tone
    );
  }
});
const data = points.subarray(0, cursor);

// Camera and canvas buffers
let W, H, im, pix, depth, scale, center;
let mode = 0;
let angle = 0;
let pitch = .37;
let zoom = 1;
let spin = false;
let dirty = true;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
spin = !reduced;
let start = reduced ? -5000 : performance.now() - 450;

function resize() {
  let d = min(2, 1300 / innerHeight, 2200 / innerWidth);
  W = canvas.width = Math.round(innerWidth * d);
  H = canvas.height = Math.round(innerHeight * d);
  im = ctx.createImageData(W, H);
  pix = new Uint32Array(im.data.buffer);
  depth = new Float32Array(W * H);
  scale = min(W / 7.45, (H - d * (innerHeight < 550 ? 90 : 155)) / 7.25);
  center = H / 2 - 43 * d;
  dirty = true;
}
onresize = resize;
resize();

// Color ramps for lilies, peonies and the alternate swatches
const colors = [[255, 248, 240], [255, 176, 113], [255, 146, 177], [255, 232, 196], [255, 251, 237], [220, 182, 107], [108, 54, 43]];

function ramp(stops) {
  for (let i = 0; i < 128; i++) {
    const t = i / 127 * (stops.length - 1), a = min(stops.length - 2, Math.floor(t));
    colors.push(stops[a].map((v, c) => v + (stops[a + 1][c] - v) * (t - a)));
  }
}
ramp([[151, 8, 58], [192, 19, 82], [223, 73, 135], [247, 166, 202], [255, 235, 243]]);
ramp([[151, 60, 96], [197, 110, 149], [229, 156, 189], [246, 191, 213], [255, 221, 233]]);
for (let i = 1; i <= 3; i++)
  for (let j = 0; j < 128; j++)
    colors.push(colors[i].map(v => v * (.61 + .44 * j / 127)));

// Rasterize folded paper and satin into the same depth buffer as the flowers.

function triangle(a, b, c, color) {
  if (a[1] > b[1])
    [a, b] = [b, a];
  if (b[1] > c[1])
    [b, c] = [c, b];
  if (a[1] > b[1])
    [a, b] = [b, a];
  for (let y = max(0, Math.ceil(a[1])); y < min(H, c[1]); y++) {
    let p = y < b[1] ? a : b;
    let q = y < b[1] ? b : c;
    let f = (y - a[1]) / (c[1] - a[1]);
    let g = (y - p[1]) / (q[1] - p[1]);
    let x = a[0] + f * (c[0] - a[0]);
    let u = p[0] + g * (q[0] - p[0]);
    let z = a[2] + f * (c[2] - a[2]);
    let v = p[2] + g * (q[2] - p[2]);
    let l = a[3] + f * (c[3] - a[3]);
    let m = p[3] + g * (q[3] - p[3]);
    for (let i = max(0, Math.ceil(min(x, u))); i < min(W, max(x, u)); i++) {
      let t = (i - x) / (u - x), d = z + (v - z) * t, n = y * W + i;
      if (depth[n] > d)
        continue;
      let k = l + (m - l) * t;
      depth[n] = d;
      pix[n] = 0xff000000 | min(255, color[0] * k) | (min(255, color[1] * k) << 8) | (min(255, color[2] * k) << 16);
    }
  }
}

function wrap(ca, sa, cp, sp, S) {
  const paper = [255, 248, 240], satin = [212, 132, 149];
  function sheet(n, m, col, point) {
    // Animation loop
    let last = [];
    for (let j = 0; j <= m; j++) {
      let row = [];
      for (let i = 0; i <= n; i++) {
        let [x, y, z, l] = point(i / n, j / m);
        let X = ca * x + sa * z;
        let Z = ca * z - sa * x;
        let Y = cp * y - sp * Z;
        Z = cp * Z + sp * y;
        let d = S * 12 / (12 - Z);
        row.push([W * .5 + X * d, center - Y * d, Z, l * (.96 + .04 * Z - .035 * X)]);
        if (i && j) {
          triangle(last[i - 1], last[i], row[i], col);
          triangle(row[i], row[i - 1], last[i - 1], col);
        }
      }
      last = row;
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, offset = .14 * sin(i * 4);
    sheet(32, 16, paper, (u, t) => {
      const q = a + .86 * (u - .5) + .31 * t;
      const r = .33 + t * (2.54 + .22 * cos(6 * u) + offset + .26 * u);
      const y = -1.94 + t * (1.59 + .39 * sin(PI * u) + offset + .27 * (u - .5));
      const l = .52 + .34 * t + .11 * cos(6 * u + 1) + .09 * u + (t === 1 ? .11 : 0);
      return [r * sin(q), y, r * cos(q), l];
    });
  }
  sheet(120, 8, paper, (u, t) => {
    let a = u * tau, r = .35 + t * (.4 + .068 * sin(a * 10));
    return [r * sin(a), -1.91 - t * (1.25 + .09 * cos(a * 5)), r * cos(a), .8 + .11 * cos(10 * a) + .07 * sin(a)];
  });
  sheet(96, 10, satin, (u, t) => {
    let a = u * tau, r = .51 + .035 * cos(6 * t);
    return [r * sin(a), -2.1 + .29 * t, r * cos(a), .78 + .35 * sin(PI * t)];
  });
  for (let sign of [-1, 1]) {
    sheet(40, 8, satin, (t, u) => [
      sign * (.81 * sin(PI * t) + .12 * (u - .5)),
      -2.04 + .22 * sin(t * tau) + .18 * (u - .5) + .14 * sin(PI * t),
      .7 + .18 * sin(PI * t) + .1 * cos(t * PI),
      .86 + .28 * cos(10 * t + u)
    ]);
    sheet(30, 8, satin, (t, u) => [
      sign * (.82 * t + .105 * sin(t * 5) + .24 * (u - .5)),
      -1.94 - t * (1.31 + sign * .19 - .14 * abs(2 * u - 1)),
      .57 + .2 * t + .1 * sin(6 * t + u),
      .87 + .25 * sin(9 * t + u)
    ]);
  }
  sheet(24, 12, satin, (t, u) => [
    .17 * sin(t * tau) * sin(u * PI),
    -2.04 + .15 * cos(PI * u),
    .82 + .14 * cos(t * tau) * sin(u * PI),
    .96 + .26 * sin(t * tau)
  ]);
}

// Project the 3D particles and resolve visibility against the wrapping.

function draw(time) {
  pix.fill(0);
  depth.fill(-100);
  const ca = cos(angle), sa = sin(angle), cp = cos(pitch), sp = sin(pitch), S = scale * zoom;
  wrap(ca, sa, cp, sp, S);
  for (let i = 0; i < data.length; i += 9) {
    let x = data[i], y = data[i + 1], z = data[i + 2], k = data[i + 3], l = data[i + 4], e = data[i + 5];
    if (time < 1.95) {
      let t = clamp((time - .125 * (y + 3.3) - .41 * data[i + 6]) / .71);
      if (!t)
        continue;
      let m = (1 - t) ** 3;
      x += m * 9 * (data[i + 7] - .5);
      z += m * 6 * (data[i + 8] - .5);
      y -= m * (y + 3.3);
      l *= t;
    }
    let X = ca * x + sa * z, Z = ca * z - sa * x, Y = cp * y - sp * Z;
    Z = cp * Z + sp * y;
    let d = S * 12 / (12 - Z), u = Math.floor(W * .5 + X * d), v = Math.floor(center - Y * d);
    if (u < 0 || u >= W - 1 || v < 0 || v >= H - 1)
      continue;
    let n = v * W + u;
    if (depth[n] > Z)
      continue;
    let rgb = colors[k >= 135 ? k + 128 * mode : k], highlight = e * 24 + (data[i + 8] > .994 ? 48 : 0);
    l *= 1.015 + .017 * Z;
    let col = 0xff000000 | min(255, rgb[0] * l + highlight) | (min(255, rgb[1] * l + highlight) << 8) | (min(255, rgb[2] * l + highlight) << 16);
    pix[n] = col;
    depth[n] = Z;
    if (S > 79) {
      if (depth[n + 1] < Z) {
        pix[n + 1] = col;
        depth[n + 1] = Z;
      }
      if (depth[n + W] < Z) {
        pix[n + W] = col;
        depth[n + W] = Z;
      }
    }
  }
  ctx.putImageData(im, 0, 0);
}
let last = performance.now();

function tick(now) {
  let t = (now - start) / 1000;
  if (spin && t > 1.95)
    angle += min(60, now - last) * .00022;
  if (spin || dirty || t < 2) {
    draw(t);
    dirty = t < 1.95;
  }
  last = now;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// Toolbar, pointer gestures and keyboard shortcuts
const $ = s => document.querySelector(s), buttons = document.querySelectorAll('section button');

function bloom() {
  start = performance.now();
  dirty = true;
}
buttons.forEach((b, i) => b.onclick = () => {
  mode = i;
  buttons.forEach(a => a.setAttribute('aria-pressed', a === b));
  dirty = true;
});

function spinning(v) {
  spin = v;
  $('#spin').setAttribute('aria-pressed', v);
}
spinning(spin);
$('#spin').onclick = () => spinning(!spin);
$('#bloom').onclick = bloom;
$('#reset').onclick = () => {
  angle = 0;
  pitch = .37;
  zoom = 1;
  spinning(false);
  dirty = true;
};
const fingers = new Map(), dist = () => {
  let [a, b] = fingers.values();
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
};

function magnify(k) {
  zoom = clamp(zoom * k, .5, 3);
  dirty = true;
}
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
  spinning(false);
};
canvas.onpointermove = e => {
  let p = fingers.get(e.pointerId);
  if (!p)
    return;
  let r = fingers.size === 2 ? dist() : 0;
  fingers.set(e.pointerId, e);
  if (r)
    magnify(dist() / r);
  else {
    angle += (e.clientX - p.clientX) * .009;
    pitch = clamp(pitch + (e.clientY - p.clientY) * .008, -1.57, 1.57);
    dirty = true;
  }
};
canvas.onlostpointercapture = canvas.onpointercancel = canvas.onpointerup = e => fingers.delete(e.pointerId);
canvas.onwheel = e => {
  e.preventDefault();
  magnify(Math.exp(-e.deltaY * .0015));
};
canvas.ondblclick = $('#reset').onclick;
onkeydown = e => {
  switch (e.key) {
    case 'ArrowLeft':
      angle -= .15;
      break;
    case 'ArrowRight':
      angle += .15;
      break;
    case 'ArrowUp':
      pitch = max(-1.57, pitch - .15);
      break;
    case 'ArrowDown':
      pitch = min(1.57, pitch + .15);
      break;
    case '+':
    case '=':
      magnify(1.1);
      break;
    case '-':
      magnify(.91);
      break;
    default: return;
  }
  dirty = true;
};
