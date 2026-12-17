// Continuous 3D scroll. The page scrolls like any normal page; on top of that:
//  - each block rolls in 3D as it enters and leaves the screen, as if the page
//    were wrapped round a drum,
//  - a field of squares behind the page flies past as you scroll,
//  - the portrait sits on its own depth layer, and project cards tilt under the cursor.
// With reduced motion turned on, or without JavaScript, the page stays flat.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;
  document.documentElement.classList.add('is-3d');

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rolls = [...document.querySelectorAll('[data-roll]')].map((el) => ({ el, top: 0, h: 0, hx: 0, hy: 0, tx: 0, ty: 0 }));
  const sections = [...document.querySelectorAll('.frame')];
  const rail = [...document.querySelectorAll('.rail a')];
  const portrait = document.getElementById('portrait');
  const heroText = document.getElementById('heroText');
  const dust = document.getElementById('dust');
  const bar = document.getElementById('progress');

  let vh = window.innerHeight;
  let smooth = window.scrollY;
  let mx = 0, my = 0, pmx = 0, pmy = 0;
  let sectionTops = [];

  // Measure where everything sits in the page, with our own transforms removed.
  function measure() {
    vh = window.innerHeight;
    rolls.forEach((r) => (r.el.style.transform = 'none'));
    const y = window.scrollY;
    rolls.forEach((r) => {
      const b = r.el.getBoundingClientRect();
      r.top = b.top + y;
      r.h = b.height;
    });
    sectionTops = sections.map((s) => s.getBoundingClientRect().top + y);
  }

  // ---- the field of squares ----
  const shades = ['#5a0d12', '#9a1218', '#e1141a', '#ff5a5e', '#3a1414'];
  const DEPTH = 4200;
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const specks = [];
  const n = window.innerWidth < 760 ? 60 : 130;
  for (let i = 0; i < n; i++) {
    let x = (rand() - 0.5) * 3000;
    const y = (rand() - 0.5) * 1800;
    if (Math.abs(x) < 380 && Math.abs(y) < 260) x += x < 0 ? -380 : 380;
    const s = 5 + rand() * 16;
    const b = document.createElement('b');
    b.style.width = b.style.height = `${s}px`;
    b.style.background = shades[Math.floor(rand() * shades.length)];
    dust.appendChild(b);
    specks.push({ el: b, x, y, z: rand() * DEPTH, rz: rand() * 90, ry: rand() * 70, spin: (rand() - 0.5) * 0.08, alpha: 0.2 + rand() * 0.5 });
  }

  function tick() {
    const y = window.scrollY;
    smooth += (y - smooth) * 0.1;
    if (Math.abs(y - smooth) < 0.1) smooth = y;
    pmx += (mx - pmx) * 0.06;
    pmy += (my - pmy) * 0.06;

    // Blocks roll over the drum: flat in the middle of the screen, tilting and
    // sinking back as they near the top or bottom edge.
    for (const r of rolls) {
      const centre = r.top + r.h / 2 - smooth;
      if (centre < -vh * 0.6 || centre > vh * 1.6) continue;
      const p = (centre - vh / 2) / (vh / 2); // -1 top edge, 0 middle, 1 bottom edge
      const e = Math.sign(p) * clamp((Math.abs(p) - 0.3) / 0.8, 0, 1);
      const ease = e * Math.abs(e);
      r.hx += (r.tx - r.hx) * 0.12;
      r.hy += (r.ty - r.hy) * 0.12;
      r.el.style.transform =
        `perspective(1100px) translateZ(${(-Math.abs(ease) * 180).toFixed(1)}px) ` +
        `rotateX(${(-ease * 24 + r.hy).toFixed(2)}deg) rotateY(${r.hx.toFixed(2)}deg)`;
      r.el.style.opacity = (1 - Math.abs(ease) * 0.9).toFixed(3);
    }

    // The portrait sits deeper than the page: it drifts slower and turns with the cursor.
    if (portrait) {
      const t = Math.min(smooth, vh * 1.2);
      portrait.style.transform =
        `perspective(1000px) translate3d(0, ${(t * 0.32).toFixed(1)}px, ${(-t * 0.25).toFixed(1)}px) ` +
        `rotateY(${(pmx * -9).toFixed(2)}deg) rotateX(${(pmy * 6).toFixed(2)}deg)`;
      portrait.style.opacity = clamp(1 - smooth / (vh * 0.9), 0, 1).toFixed(3);
    }
    if (heroText) {
      const t = Math.min(smooth, vh * 1.2);
      heroText.style.transform = `perspective(1000px) translate3d(${(pmx * 10).toFixed(1)}px, ${(t * -0.12).toFixed(1)}px, ${(t * 0.12).toFixed(1)}px)`;
      heroText.style.opacity = clamp(1 - smooth / (vh * 0.75), 0, 1).toFixed(3);
    }

    // Fly forward through the squares as the page scrolls.
    const cam = smooth * 1.4;
    for (const s of specks) {
      const z = ((s.z + cam) % DEPTH) - DEPTH + 600; // -3600 (far) .. 600 (passing)
      const fade = z > 0 ? clamp(1 - z / 600, 0, 1) : clamp(1 + z / 3600, 0, 1);
      s.el.style.transform =
        `translate3d(${(s.x + pmx * -60).toFixed(1)}px, ${(s.y + pmy * -40).toFixed(1)}px, ${z.toFixed(1)}px) rotateZ(${(s.rz + cam * s.spin).toFixed(1)}deg) rotateY(${s.ry}deg)`;
      s.el.style.opacity = (fade * s.alpha).toFixed(3);
    }

    // Section dots and the progress line.
    let active = 0;
    sectionTops.forEach((t, i) => { if (t - vh * 0.45 <= y) active = i; });
    const id = sections[active]?.id;
    rail.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${id}`));
    const max = document.documentElement.scrollHeight - vh;
    bar.style.width = `${clamp(max > 0 ? y / max : 0, 0, 1) * 100}%`;

    requestAnimationFrame(tick);
  }

  // Project cards tilt toward the cursor.
  rolls.filter((r) => r.el.classList.contains('card')).forEach((r) => {
    r.el.addEventListener('pointermove', (e) => {
      const b = r.el.getBoundingClientRect();
      r.tx = ((e.clientX - b.left) / b.width - 0.5) * 12;
      r.ty = -((e.clientY - b.top) / b.height - 0.5) * 10;
    });
    r.el.addEventListener('pointerleave', () => { r.tx = 0; r.ty = 0; });
  });

  window.addEventListener('pointermove', (e) => {
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  document.fonts?.ready.then(measure);
  reduce.addEventListener('change', () => location.reload());

  measure();
  requestAnimationFrame(tick);
})();
