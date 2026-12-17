// 3D scroll: the page scrolls normally, and that scroll moves a camera forward
// through sections placed one behind another in depth. Without JavaScript, or
// with reduced motion turned on, the page stays a normal flat page.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;

  const root = document.documentElement;
  root.classList.add('is-3d');

  const world = document.getElementById('world');
  const dust = document.getElementById('dust');
  const bar = document.getElementById('progress');
  const frames = [...document.querySelectorAll('.frame')];
  const rail = [...document.querySelectorAll('.rail a')];

  const GAP = 1500; // distance between sections, in px of depth
  let perFrame = 0; // px of scroll per section
  let cam = 0; // current camera depth (smoothed)
  let target = 0;
  let mx = 0, my = 0, tx = 0, ty = 0; // pointer tilt

  // Each section's resting place: centred, the work pieces set slightly off-axis.
  const place = frames.map((f, i) => {
    let x = 0, ry = 0;
    if (f.classList.contains('work')) {
      const side = f.id.endsWith('1') || f.id.endsWith('3') ? -1 : 1;
      x = side * 0.04;
      ry = -side * 5;
    }
    return { z: -i * GAP, x, ry };
  });

  const depthEls = frames.map((f) => [...f.querySelectorAll('.depth')]);
  depthEls.flat().forEach((el) => {
    el.style.transform = `translateZ(${el.dataset.depth || 0}px)`;
  });

  // Floating squares, the contribution graph scattered through space.
  const shades = ['#5a0d12', '#9a1218', '#e1141a', '#ff5a5e', '#24100f'];
  const specks = [];
  const count = window.innerWidth < 760 ? 70 : 150;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    let x = (rand() - 0.5) * 3400;
    let y = (rand() - 0.5) * 2000;
    if (Math.abs(x) < 620 && Math.abs(y) < 420) x += x < 0 ? -620 : 620; // keep text clear
    const z = 600 - rand() * (frames.length * GAP + 1200);
    const s = 6 + rand() * 18;
    const b = document.createElement('b');
    b.style.width = b.style.height = `${s}px`;
    b.style.background = shades[Math.floor(rand() * shades.length)];
    b.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${rand() * 90}deg) rotateY(${rand() * 60}deg)`;
    dust.appendChild(b);
    specks.push({ el: b, z, base: 0.25 + rand() * 0.55 });
  }

  function layout() {
    perFrame = Math.max(window.innerHeight * 1.15, 700);
    document.body.style.height = `${(frames.length - 1) * perFrame + window.innerHeight}px`;
    frames.forEach((f, i) => {
      const p = place[i];
      f.style.transform =
        `translate(-50%, -50%) translate3d(${p.x * window.innerWidth}px, 0, ${p.z}px) rotateY(${p.ry}deg)`;
    });
    target = (window.scrollY / perFrame) * GAP;
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function fadeFor(rel) {
    // rel < 0: still ahead of the camera. rel > 0: passing behind it.
    // Full at the focal plane, gone by ~85% of the way to the next section,
    // so the section ahead never shows through the current one.
    if (rel <= 0) return clamp((rel + GAP * 0.85) / (GAP * 0.6), 0, 1);
    return clamp(1 - rel / 520, 0, 1);
  }

  let current = -1;
  function frame() {
    cam += (target - cam) * 0.085;
    if (Math.abs(target - cam) < 0.05) cam = target;
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;

    world.style.transform = `rotateX(${(-my * 2.2).toFixed(3)}deg) rotateY(${(mx * 3.2).toFixed(3)}deg) translateZ(${cam.toFixed(2)}px)`;

    let nearest = 0, best = Infinity;
    frames.forEach((f, i) => {
      const rel = place[i].z + cam;
      const o = fadeFor(rel);
      f.style.opacity = o.toFixed(3);
      f.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      if (Math.abs(rel) < best) { best = Math.abs(rel); nearest = i; }
    });
    if (nearest !== current) {
      frames.forEach((f, i) => f.classList.toggle('on', i === nearest));
      const id = frames[nearest].id;
      rail.forEach((a) => {
        const h = a.getAttribute('href').slice(1);
        a.classList.toggle('on', h === id || (h === 'work-1' && id.startsWith('work')));
      });
      current = nearest;
    }

    for (const s of specks) {
      const rel = s.z + cam;
      const o = rel > 0 ? clamp(1 - rel / 500, 0, 1) : clamp(1 + rel / (GAP * 2.2), 0, 1);
      s.el.style.opacity = (o * s.base).toFixed(3);
    }

    const max = (frames.length - 1) * perFrame;
    bar.style.width = `${clamp(window.scrollY / max, 0, 1) * 100}%`;
    requestAnimationFrame(frame);
  }

  function goTo(id) {
    const i = frames.findIndex((f) => f.id === id);
    if (i < 0) return false;
    window.scrollTo({ top: i * perFrame, behavior: 'smooth' });
    return true;
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    if (goTo(a.getAttribute('href').slice(1))) {
      e.preventDefault();
      history.replaceState(null, '', a.getAttribute('href'));
    }
  });

  // Keyboard users: tabbing into a section flies the camera to it.
  document.addEventListener('focusin', (e) => {
    const f = e.target.closest('.frame');
    if (f && !f.classList.contains('on')) goTo(f.id);
  });

  window.addEventListener('scroll', () => { target = (window.scrollY / perFrame) * GAP; }, { passive: true });
  window.addEventListener('resize', layout);
  window.addEventListener('pointermove', (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
    ty = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  // If the visitor turns on reduced motion mid-visit, fall back to the flat page.
  reduce.addEventListener('change', () => location.reload());

  layout();
  if (location.hash) {
    const i = frames.findIndex((f) => f.id === location.hash.slice(1));
    if (i > 0) window.scrollTo(0, i * perFrame);
  }
  target = cam = (window.scrollY / perFrame) * GAP;
  requestAnimationFrame(frame);
})();
