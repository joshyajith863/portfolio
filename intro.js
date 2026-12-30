// The loading screen: a white outline of my face drawn in smoke. The gas drifts in,
// gathers into the outline, holds while the page finishes loading, then blows away
// upward and the page fades in underneath. A click, tap or key skips it.
import { NOISE, makeShader } from './resume/smoke.js';

const FRAG = `
precision highp float;
uniform sampler2D lines; // white outline on black (img/face-lines.webp)
uniform vec2 size;       // canvas pixels
uniform vec4 box;        // where the face sits: left, bottom, right, top (0..1)
uniform float time;
uniform float spread;    // 0 = outline formed, 1 = scattered gas
uniform float lift;      // how far the gas sits above (+) or below (-) the outline
uniform float fade;

${NOISE}

float ink(vec2 f) {
  if (f.x < 0.0 || f.x > 1.0 || f.y < 0.0 || f.y > 1.0) return 0.0;
  return texture2D(lines, vec2(f.x, 1.0 - f.y)).r;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 f = (uv - box.xy) / (box.zw - box.xy);
  vec2 q = vec2(uv.x * size.x / size.y, uv.y) * 3.2;

  // Smoke rises, so the noise is pulled downward over time. Bending noise by
  // noise is what turns blotches into wisps.
  vec2 drift = vec2(time * 0.01, -time * 0.07);
  float a = fbm(q + drift);
  float b = fbm(q + a * 1.8 + drift + 7.3);
  vec2 flow = vec2(a, b) - 0.47;

  // Scattered gas is spread out and below the face, and rises into the lines; when it
  // leaves it blows apart upward. Even when formed, a little drift keeps it breathing.
  float s = spread;
  vec2 at = f - flow * (0.02 + s * 0.6) - vec2(0.0, lift);

  float r1 = 0.0025 + s * 0.02, r2 = 0.012 + s * 0.04;
  float core = ink(at) * 0.4
    + (ink(at + vec2(r1, 0.0)) + ink(at - vec2(r1, 0.0)) + ink(at + vec2(0.0, r1)) + ink(at - vec2(0.0, r1))) * 0.15;
  float glow = (ink(at + vec2(r2, r2)) + ink(at - vec2(r2, r2)) + ink(at + vec2(r2, -r2)) + ink(at - vec2(r2, -r2))
    + ink(at + vec2(r2 * 1.4, 0.0)) + ink(at - vec2(r2 * 1.4, 0.0)) + ink(at + vec2(0.0, r2 * 1.4)) + ink(at - vec2(0.0, r2 * 1.4))) / 8.0;

  // Uneven density along the lines, so they read as gas and not ink.
  float puff = smoothstep(0.22, 0.78, fbm(q * 2.3 + flow * 3.0 - drift * 1.5));

  // Wisps curling up off the lines: look further down the outline, and further
  // sideways along the flow, the higher above it this pixel is.
  float trail = 0.0;
  for (int i = 1; i <= 5; i++) {
    float k = float(i);
    trail += ink(at - vec2(flow.x * 0.05 * k, 0.014 * k + flow.y * 0.02 * k)) * (1.0 - k / 6.0);
  }
  float wisp = smoothstep(0.35, 0.8, fbm(q * 1.7 + vec2(0.0, -time * 0.18) + flow * 2.0));

  float v = core * mix(0.3, 1.0, puff) + glow * 0.4 * (0.3 + puff) + trail * 0.2 * wisp;

  // The photo stops at the shirt, so let the bottom of the drawing trail off.
  v *= smoothstep(-0.02, 0.3, at.y);
  v *= (1.0 - 0.75 * s * s) * fade;
  v = min(v, 1.0);
  v += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // hides banding in the faint smoke
  v = max(v, 0.0);
  gl_FragColor = vec4(vec3(v), v);
}`;

const FORM = 2200;   // ms for the gas to gather into the outline
const MIN_SHOW = 2900; // never lift before this, so the face is seen
const LEAVE = 1100;  // ms to blow away
const MAX_SHOW = 6000;

const root = document.documentElement;
const intro = document.getElementById('intro');

function finish() {
  root.classList.remove('intro-on', 'intro-hold');
  intro?.remove();
}

async function start() {
  if (!intro || !root.classList.contains('intro-on')) return finish();
  root.classList.add('intro-hold'); // keeps the hero's own fade-in waiting underneath

  const canvas = intro.querySelector('canvas');
  const img = new Image();
  img.src = 'img/face-lines.webp';
  await img.decode();

  const { gl, u, draw } = makeShader(canvas, FRAG);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const uTime = u('time'), uSpread = u('spread'), uFade = u('fade'), uLift = u('lift');

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = (canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr)));
    const h = (canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr)));
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u('size'), w, h);
    // Fit the face (600×722) into 78% of the height or 88% of the width, a touch above centre.
    const aspect = img.naturalWidth / img.naturalHeight;
    let fh = 0.78, fw = (fh * h * aspect) / w;
    if (fw > 0.88) { fw = 0.88; fh = (fw * w) / aspect / h; }
    const left = (1 - fw) / 2, bottom = (1 - fh) / 2 + 0.03;
    gl.uniform4f(u('box'), left, bottom, left + fw, bottom + fh);
  }
  window.addEventListener('resize', size);
  size();

  const born = performance.now();
  let loaded = document.readyState === 'complete';
  window.addEventListener('load', () => { loaded = true; }, { once: true });
  let leaving = 0; // time the exit started
  let leaveFor = LEAVE;

  function leave(fast) {
    if (leaving) return;
    leaving = performance.now();
    leaveFor = fast ? 650 : LEAVE;
    root.classList.remove('intro-hold'); // the page starts fading in under the smoke
    setTimeout(() => intro.classList.add('out'), leaveFor * 0.35);
    setTimeout(() => {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      window.removeEventListener('resize', size);
      finish();
    }, leaveFor + 700);
  }
  const skip = () => leave(true);
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchmove']) window.addEventListener(ev, skip, { once: true, passive: true });

  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  function frame(now) {
    const t = now - born;
    let spread, fade, lift;
    if (leaving) {
      const k = Math.min(1, (now - leaving) / leaveFor);
      spread = k * 1.1;
      lift = k * 0.35;
      fade = 1 - ease(k);
    } else {
      spread = 1 - ease(t / FORM);
      lift = -spread * 0.3;
      fade = ease(t / 600);
      if ((loaded && t > MIN_SHOW) || t > MAX_SHOW) leave(false);
    }
    gl.uniform1f(uTime, 20 + now / 1000);
    gl.uniform1f(uSpread, spread);
    gl.uniform1f(uFade, fade);
    gl.uniform1f(uLift, lift);
    draw();
    if (intro.isConnected) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch(finish); // no WebGL or the image failed: just show the page
