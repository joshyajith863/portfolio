// The watermark behind the resume: a large black wall clock whose centre sits on
// the left edge of the screen, so only its right half shows. Roman numerals, brass
// hands and a brass rim, modelled in 3D.
//
// The page drives the time. The minute hand makes one turn per GitHub project and
// is at 3 o'clock, pointing at the entry, whenever a project is in the middle of
// the screen. The hour hand moves on one hour each time: project 1 is I o'clock,
// project 2 is II, and that numeral lights up.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry,
  RingGeometry, CircleGeometry, CylinderGeometry, TorusGeometry, ExtrudeGeometry, Shape,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, PMREMGenerator, Color,
  AdditiveBlending, DoubleSide, BackSide, ACESFilmicToneMapping, InstancedMesh, Object3D,
} from './vendor/three.js';

const TURN = Math.PI * 2;
const FOV = 28;
const LUME = new Color('#3fe6ac');
const NUMERALS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// A dark room with a few softboxes, the way watches are photographed. This is
// what the metal reflects, so the hands glint as they turn.
function studio(renderer) {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#2b2a28', side: BackSide })));
  const box = (w, h, x, y, z, power, tint) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  box(9, 2.4, 0, 8, 5, 9, '#fffaf0');
  box(2, 9, 8, 1, 5, 5, '#fff6e6');
  box(2, 8, -8, -1, 6, 3, '#e6eef5');
  box(8, 1.6, 1, -8, 5, 3, '#dcefe8');
  // Lights in front of the dial, with dark gaps between them. As the room turns,
  // these are the bands of light that glide over the flat, polished faces.
  box(1.6, 9, 3.4, 1.5, 9, 4.2, '#fff3df');
  box(0.7, 8, 0.6, 2, 9.4, 2.6, '#f3f6fa');
  box(3, 5, -4.5, 3, 8, 1.1, '#e9eef2');
  const pmrem = new PMREMGenerator(renderer);
  const map = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  return map;
}

function softGlow() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.scale(4, 1);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 0.5], [0.2, 0.22], [0.5, 0.055], [0.75, 0.012], [1, 0]].forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function polygon(points) {
  const s = new Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}
const solid = (shapes, depth, bevel) => new ExtrudeGeometry(shapes, {
  depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 24,
});

// Roman numerals built from strokes: heavy stems, light diagonals, thin serifs.
function numeral(text) {
  const H = 0.098, heavy = 0.0135, light = 0.0045, serif = 0.0035, out = 0.0085;
  const width = { I: 0.044, V: 0.09, X: 0.092 };
  const shapes = [];
  const stroke = (x0, y0, x1, y1, w) => shapes.push(polygon([[x0 - w, y0], [x0 + w, y0], [x1 + w, y1], [x1 - w, y1]]));
  const foot = (x, w, side) => shapes.push(polygon([[x - w - out, side * H - serif], [x + w + out, side * H - serif], [x + w + out, side * H + serif], [x - w - out, side * H + serif]]));
  let x = -[...text].reduce((n, c) => n + width[c], 0) / 2;
  for (const c of text) {
    const m = x + width[c] / 2;
    if (c === 'I') {
      stroke(m, -H, m, H, heavy);
      foot(m, heavy, 1); foot(m, heavy, -1);
    } else if (c === 'V') {
      stroke(m - 0.027, H, m + 0.002, -H, heavy);
      stroke(m + 0.029, H, m + 0.008, -H, light);
      foot(m - 0.027, heavy, 1); foot(m + 0.029, light, 1);
    } else {
      stroke(m - 0.027, H, m + 0.027, -H, heavy);
      stroke(m + 0.03, H, m - 0.03, -H, light);
      foot(m - 0.027, heavy, 1); foot(m + 0.03, light, 1); foot(m + 0.027, heavy, -1); foot(m - 0.03, light, -1);
    }
    x += width[c];
  }
  return solid(shapes, 0.007, 0.0022);
}

// The leaf-shaped hour hand, drawn along +x.
function leafHand() {
  const s = new Shape();
  s.moveTo(-0.03, -0.0115);
  s.lineTo(0.232, -0.0085);
  s.bezierCurveTo(0.236, -0.026, 0.256, -0.037, 0.281, -0.036);
  s.bezierCurveTo(0.326, -0.034, 0.338, -0.0085, 0.412, -0.0045);
  s.lineTo(0.412, 0.0045);
  s.bezierCurveTo(0.338, 0.0085, 0.326, 0.034, 0.281, 0.036);
  s.bezierCurveTo(0.256, 0.037, 0.236, 0.026, 0.232, 0.0085);
  s.lineTo(-0.03, 0.0115);
  s.closePath();
  return s;
}

// projects: how many there are. reading(): which one is being read, as a fraction.
export function startClock(canvas, projects, reading, reduce) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  scene.environmentIntensity = reduce ? 1 : 0;
  scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000);

  const brass = new MeshStandardMaterial({ color: '#d3b983', metalness: 1, roughness: 0.27 });
  const oldBrass = new MeshStandardMaterial({ color: '#8d7850', metalness: 1, roughness: 0.4 });
  const silver = new MeshStandardMaterial({ color: '#8b867b', metalness: 0.95, roughness: 0.42, side: DoubleSide });
  const black = new MeshStandardMaterial({ color: '#070707', metalness: 1, roughness: 0.42 });
  const lacquer = new MeshStandardMaterial({ color: '#15151a', metalness: 1, roughness: 0.22 });

  // Everything is built at radius 1 (the brass rim) and scaled to the window.
  const clock = new Group();
  clock.rotation.order = 'YXZ'; // keeps 3 o'clock level however the dial leans
  scene.add(clock);
  const add = (geometry, material, z = 0) => {
    const m = new Mesh(geometry, material);
    m.position.z = z;
    clock.add(m);
    return m;
  };
  add(new CircleGeometry(1.1, 128), black);
  add(new TorusGeometry(0.945, 0.045, 24, 200), lacquer, 0.01);
  add(new TorusGeometry(1.0, 0.0085, 16, 240), brass, 0.052);
  add(new TorusGeometry(1.055, 0.045, 24, 200), lacquer, 0.02);
  add(new TorusGeometry(1.104, 0.004, 12, 240), oldBrass, 0.03);

  // Minute track: two fine rings, a bar for every minute, a pearl for every hour.
  add(new RingGeometry(0.8, 0.8028, 240), silver, 0.004);
  add(new RingGeometry(0.832, 0.8348, 240), silver, 0.004);
  const o = new Object3D();
  const repeat = (geometry, n, radius, skip) => {
    const set = new InstancedMesh(geometry, silver, n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN;
      o.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0.005);
      o.rotation.z = a;
      o.scale.setScalar(skip && i % skip === 0 ? 0.0001 : 1);
      o.updateMatrix();
      set.setMatrixAt(i, o.matrix);
    }
    clock.add(set);
  };
  repeat(new PlaneGeometry(0.032, 0.0026), 60, 0.8174, 5);
  const pearl = new Shape();
  pearl.moveTo(-0.021, 0);
  pearl.bezierCurveTo(-0.006, -0.003, -0.004, -0.0125, 0.006, -0.0125);
  pearl.bezierCurveTo(0.019, -0.0125, 0.019, 0.0125, 0.006, 0.0125);
  pearl.bezierCurveTo(-0.004, 0.0125, -0.006, 0.003, -0.021, 0);
  repeat(solid(pearl, 0.003, 0.002), 12, 0.819);
  repeat(new CircleGeometry(0.0052, 20), 60, 0.425, 5);
  repeat(solid(polygon([[-0.016, 0], [0, -0.0085], [0.016, 0], [0, 0.0085]]), 0.002, 0.0015), 12, 0.425);

  const numerals = NUMERALS.map((text, hour) => {
    const mat = new MeshStandardMaterial({ color: '#cfc7b6', metalness: 1, roughness: 0.24, emissive: LUME, emissiveIntensity: 0 });
    const m = new Mesh(numeral(text), mat);
    const a = TURN / 4 - (hour / 12) * TURN;
    m.position.set(Math.cos(a) * 0.665, Math.sin(a) * 0.665, 0.004);
    m.rotation.z = a - TURN / 4; // every numeral stands with its foot toward the centre
    clock.add(m);
    return mat;
  });

  const hour = add(solid(leafHand(), 0.006, 0.0035), brass, 0.035);
  const minuteMat = brass.clone();
  minuteMat.emissive = LUME;
  minuteMat.emissiveIntensity = 0;
  const minute = add(solid(polygon([[-0.05, -0.0125], [0.625, -0.0052], [0.625, 0.0052], [-0.05, 0.0125]]), 0.006, 0.0035), minuteMat, 0.056);
  const second = add(solid(polygon([[-0.13, -0.0055], [0.6, -0.0018], [0.6, 0.0018], [-0.13, 0.0055]]), 0.002, 0.001), oldBrass, 0.078);
  const halo = new Mesh(new PlaneGeometry(0.72, 0.15), new MeshBasicMaterial({
    map: softGlow(), color: LUME, toneMapped: false, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false,
  }));
  halo.position.set(0.33, 0, 0.012);
  minute.add(halo);

  const post = add(new CylinderGeometry(0.043, 0.046, 0.03, 64), brass, 0.045);
  const cap = add(new CylinderGeometry(0.027, 0.03, 0.03, 64), oldBrass, 0.088);
  post.rotation.x = cap.rotation.x = Math.PI / 2;

  // -------------------------------------------------------------- motion

  let dirty = true;
  let base = 1;
  function size() {
    const w = window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = h / 2 / Math.tan((FOV * Math.PI) / 360); // 1 unit = 1 pixel
    camera.updateProjectionMatrix();
    base = h * (w <= 900 ? 0.46 : 0.69);
    clock.position.x = -w / 2; // the centre rides on the left edge
    dirty = true;
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let f = reading();              // hour hand
  let m = f - (reduce ? 0 : 0.6); // minute hand: swings into place on load
  let y = window.scrollY;
  let px = 0, py = 0, mx = 0, my = 0;
  let last = performance.now();
  const opened = last;

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 12) return;
    const goal = reading();
    const goalY = window.scrollY;
    const seconds = (Date.now() / 1000) % 60;
    const moving = Math.abs(goal - m) > 0.0003 || Math.abs(goal - f) > 0.0003 || Math.abs(goalY - y) > 0.2
      || Math.abs(mx - px) + Math.abs(my - py) > 0.001;
    if (!moving && !dirty && (reduce || now - last < 32)) return; // idle: 30 frames a second is enough
    dirty = false;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 5);

    // On a long scroll, skip whole turns (they look the same) and limit the speed,
    // so the minute hand always sweeps and never whirls.
    let d = goal - m;
    if (Math.abs(d) > 1) { m += Math.trunc(d); d = goal - m; }
    m += reduce ? d : clamp(d * k, -dt * 0.9, dt * 0.9);
    f += (goal - f) * k;
    y += (goalY - y) * k;
    px += (mx - px) * 0.05;
    py += (my - py) * 0.05;

    // Opening shot: the light comes up while the view eases back to its place.
    const t = (now - opened) / 1000;
    const settle = reduce ? 0 : Math.pow(1 - clamp(t / 4.5, 0, 1), 3);
    scene.environmentIntensity = reduce ? 1 : clamp(t / 2.4, 0, 1);
    clock.scale.setScalar(base * (1 + settle * 0.3));

    // The clock leans a little with the scroll and the cursor, and the room turns
    // slowly around it, so light keeps gliding across the metal.
    const sway = reduce ? 0 : Math.sin(y * 0.0011);
    clock.rotation.set(-0.26 - settle * 0.3 + sway * 0.09 + py * 0.07, 0.26 + settle * 0.35 + sway * 0.06 + px * 0.09, 0);
    if (!reduce) scene.environmentRotation.set(Math.sin(t * 0.13) * 0.12, Math.sin(t * 0.21 + y * 0.0009) * 0.42, 0);

    minute.rotation.z = -m * TURN;
    hour.rotation.z = TURN / 4 - ((f + 1.25) / 12) * TURN; // a quarter past, as the minute hand says
    second.rotation.z = TURN / 4 - ((reduce ? 10 : seconds) / 60) * TURN;

    // Light up the hand and the numeral while a project is being read.
    const inList = projects > 0 && f > -0.4 && f < projects - 0.6;
    const near = inList ? clamp(1 - Math.abs(m - Math.round(m)) / 0.2, 0, 1) : 0;
    const lit = near * near * (3 - 2 * near);
    minuteMat.emissiveIntensity = lit * 0.55;
    halo.material.opacity = lit * 0.8;
    numerals.forEach((mat, i) => {
      const goalLit = inList && i === (Math.round(f) + 1) % 12 ? clamp(1 - Math.abs(f - Math.round(f)) / 0.45, 0, 1) : 0;
      mat.emissiveIntensity = goalLit * 0.85;
    });
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', size);
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
  }
  size();
  requestAnimationFrame(frame);
  canvas.classList.add('ready');
}
