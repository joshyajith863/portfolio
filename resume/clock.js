// The watermark behind the resume: a large black watch dial whose centre sits on
// the left edge of the screen, so only its right half shows. Polished steel hands
// with a luminous strip turn as the page scrolls. Every GitHub project has a hand,
// and the one being read glows as it reaches 3 o'clock and points at its entry.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry,
  RingGeometry, CircleGeometry, CylinderGeometry, SphereGeometry, BufferGeometry,
  Float32BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture,
  PMREMGenerator, Color, AdditiveBlending, DoubleSide, BackSide, SRGBColorSpace,
  ACESFilmicToneMapping, InstancedMesh, Object3D,
} from './vendor/three.js';

const LUME = new Color('#7dffd0');
const LUME_REST = new Color('#1d5c49');
const STEEL_TEXT = new Color('#59626a');
const FOV = 28;

// A dark room with a few long softboxes, the way watches are photographed. This
// is what the steel reflects, so the hands glint as they turn.
function studio(renderer) {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#23292e', side: BackSide })));
  const box = (w, h, x, y, z, power, tint) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  box(9, 2.2, 0, 8, 5, 9, '#f4f8ff');
  box(2, 9, 8, 1, 5, 5, '#dfeaff');
  box(2, 8, -8, -1, 6, 3, '#cfe0f5');
  box(8, 1.6, 1, -8, 5, 3, '#cfe9e2');
  box(3, 3, 6, 6, 5, 3.2, '#eef4fa');
  box(3, 3, -6, 6, 5, 2.2, '#e4edf6');
  box(3, 3, 6, -6, 5, 1.8, '#d6e4ee');
  box(3, 3, -6, -6, 5, 1.4, '#d6e4ee');
  const pmrem = new PMREMGenerator(renderer);
  const map = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  return map;
}

// A faceted (dauphine) hand: two polished slopes meeting at a central ridge.
// Unit length along +x, so one shape can be scaled to any size.
function handGeometry(tail, half, ridge) {
  const s = 0.13;
  const T = [-tail, 0, 0], U = [s, half, 0], D = [s, -half, 0], P = [1, 0, 0], R = [s, 0, ridge];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([T, R, U, U, R, P, T, D, R, D, P, R].flat(), 3));
  g.computeVertexNormals(); // no shared vertices, so every facet stays crisp
  return g;
}

function softGlow() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.scale(4, 1);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.5)');
  g.addColorStop(0.2, 'rgba(255,255,255,.22)');
  g.addColorStop(0.5, 'rgba(255,255,255,.055)');
  g.addColorStop(0.75, 'rgba(255,255,255,.012)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function nameTexture(text) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  const font = '64px "Instrument Serif", serif';
  x.font = font;
  c.width = Math.ceil(x.measureText(text).width) + 16;
  c.height = 88;
  x.font = font;
  x.fillStyle = '#fff';
  x.textBaseline = 'middle';
  x.fillText(text, 8, 46);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return { t, ratio: c.width / c.height };
}

// names: project names. reading(): which one is being read, as a fraction.
export async function startClock(canvas, names, reading, reduce) {
  await document.fonts.load('64px "Instrument Serif"').catch(() => {});

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000);

  const steel = new MeshStandardMaterial({ color: '#c9d0d6', metalness: 1, roughness: 0.2, side: DoubleSide });
  const darkSteel = new MeshStandardMaterial({ color: '#4a5157', metalness: 1, roughness: 0.34, side: DoubleSide });
  const black = new MeshStandardMaterial({ color: '#08090a', metalness: 1, roughness: 0.42 });
  const glow = softGlow();

  // Everything is built at radius 1 and scaled to the window.
  const clock = new Group();
  clock.rotation.order = 'YXZ'; // keeps 3 o'clock level however the dial leans
  scene.add(clock);
  clock.add(new Mesh(new CircleGeometry(1.04, 128), black));

  const ring = (r, w, z, mat) => {
    const m = new Mesh(new RingGeometry(r - w / 2, r + w / 2, 200), mat);
    m.position.z = z;
    clock.add(m);
  };
  ring(1.03, 0.022, 0.012, darkSteel);
  ring(0.8, 0.0025, 0.004, darkSteel);
  ring(0.385, 0.0025, 0.004, darkSteel);

  // Minute track, plus twelve raised steel markers with luminous inserts.
  const o = new Object3D();
  const track = new InstancedMesh(new PlaneGeometry(0.03, 0.0028), darkSteel, 240);
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2;
    o.position.set(Math.cos(a) * 0.965, Math.sin(a) * 0.965, 0.004);
    o.rotation.z = a;
    o.scale.set(i % 4 ? 0.5 : 1, 1, 1);
    o.updateMatrix();
    track.setMatrixAt(i, o.matrix);
  }
  clock.add(track);
  const batons = new InstancedMesh(new BoxGeometry(0.085, 0.016, 0.018), steel, 12);
  const inserts = new InstancedMesh(new PlaneGeometry(0.066, 0.006), new MeshBasicMaterial({ color: '#2a7d65', toneMapped: false }), 12);
  o.scale.set(1, 1, 1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    o.rotation.z = a;
    o.position.set(Math.cos(a) * 0.875, Math.sin(a) * 0.875, 0.01);
    o.updateMatrix();
    batons.setMatrixAt(i, o.matrix);
    o.position.z = 0.0196;
    o.updateMatrix();
    inserts.setMatrixAt(i, o.matrix);
  }
  clock.add(batons, inserts);

  const plane = new PlaneGeometry(1, 1);
  function makeHand(length, width, z, tail) {
    const g = new Group();
    const body = new Mesh(handGeometry(tail, width / length, (width / length) * 0.62), steel);
    body.scale.setScalar(length);
    const lumeMat = new MeshBasicMaterial({ color: LUME_REST.clone(), toneMapped: false });
    const lume = new Mesh(plane, lumeMat);
    lume.scale.set(length * 0.5, Math.max(width * 0.24, 0.0026), 1);
    lume.position.set(length * 0.47, 0, width * 0.62 + 0.001);
    const haloMat = new MeshBasicMaterial({ map: glow, color: '#2fe0a4', toneMapped: false, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
    const halo = new Mesh(plane, haloMat);
    halo.scale.set(length * 1.15, 0.16, 1);
    halo.position.set(length * 0.52, 0, width + 0.004);
    g.add(body, lume, halo);
    g.position.z = z;
    clock.add(g);
    return { g, lumeMat, haloMat };
  }

  // One slim hand per project (or twelve plain ones if GitHub is unreachable).
  const count = names.length || 12;
  const step = (Math.PI * 2) / count;
  const hands = Array.from({ length: count }, (_, i) => {
    const h = makeHand(0.375, 0.0135, 0.03, 0.12);
    if (names[i]) {
      const { t, ratio } = nameTexture(names[i]);
      const height = Math.min(0.05, 0.36 / ratio);
      h.nameMat = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: STEEL_TEXT.clone() });
      h.name = new Mesh(plane, h.nameMat);
      h.name.scale.set(height * ratio, height, 1);
      h.name.position.set(0.405 + (height * ratio) / 2, 0, 0.012);
      h.g.add(h.name);
    }
    return h;
  });

  const hour = makeHand(0.25, 0.034, 0.062, 0.2);
  const minute = makeHand(0.36, 0.025, 0.094, 0.2);
  for (const h of [hour, minute]) { h.lumeMat.color.set('#46c49c'); h.haloMat.opacity = 0.3; }

  const hub = new Mesh(new CylinderGeometry(0.03, 0.034, 0.12, 64), steel);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.06;
  const cap = new Mesh(new SphereGeometry(0.022, 48, 24), steel);
  cap.position.z = 0.118;
  clock.add(hub, cap);

  // -------------------------------------------------------------- motion

  let dirty = true;
  function size() {
    const w = window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const phone = w <= 900;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = h / 2 / Math.tan((FOV * Math.PI) / 360); // 1 unit = 1 pixel
    camera.updateProjectionMatrix();
    clock.scale.setScalar(h * (phone ? 0.46 : 0.72));
    clock.position.x = -w / 2; // the centre rides on the left edge
    hands.forEach((n) => { if (n.name) n.name.visible = !phone; });
    dirty = true;
  }

  let f = reading() - (reduce ? 0 : 1.4); // swings into place on load
  let y = window.scrollY;
  let px = 0, py = 0, mx = 0, my = 0;

  function frame() {
    requestAnimationFrame(frame);
    const goalF = reading();
    const goalY = window.scrollY;
    const k = reduce ? 1 : 0.075;
    const moving = Math.abs(goalF - f) > 0.0004 || Math.abs(goalY - y) > 0.2 || Math.abs(mx - px) + Math.abs(my - py) > 0.001;
    if (!moving && !dirty) return; // nothing changed: let the GPU rest
    dirty = false;
    f += (goalF - f) * k;
    y += (goalY - y) * k;
    px += (mx - px) * 0.05;
    py += (my - py) * 0.05;

    // The whole dial leans slowly as you go, which slides light along the steel.
    const sway = reduce ? 0 : Math.sin(y * 0.0011);
    clock.rotation.set(-0.3 + sway * 0.1 + py * 0.08, 0.3 + sway * 0.07 + px * 0.1, 0);

    hands.forEach((h, i) => {
      const a = (f - i) * step; // the next project waits below and rises with the text
      h.g.rotation.z = a;
      const on = names.length ? Math.max(0, 1 - Math.abs(f - i) / 0.75) : 0;
      const lit = on * on * (3 - 2 * on);
      h.lumeMat.color.copy(LUME_REST).lerp(LUME, lit);
      h.haloMat.opacity = lit;
      if (h.nameMat) h.nameMat.color.copy(STEEL_TEXT).lerp(LUME, lit);
    });
    minute.g.rotation.z = 0.95 - y * 0.0034;
    hour.g.rotation.z = -0.62 - (y * 0.0034) / 12;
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
  frame();
  canvas.classList.add('ready');
}
