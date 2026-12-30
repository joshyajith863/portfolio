// Slow smoke that fills the black space around the clock and the text. It drifts
// on its own, swirls around the clock's centre as the page scrolls, and thins out
// behind the text so the resume stays easy to read.
import { NOISE, makeShader } from './smoke.js';

const FRAG = `
precision highp float;
uniform vec2 size;    // canvas pixels
uniform vec2 column;  // left and right edge of the text, 0..1
uniform float time;
uniform float turn;   // swirl from scrolling, in radians
uniform float power;

${NOISE}
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 q = vec2(uv.x * size.x / size.y, uv.y - 0.5); // the clock's centre is the origin
  float r = length(q);
  float c = cos(turn), s = sin(turn);
  vec2 p = mat2(c, -s, s, c) * q * 1.55 + 40.0;

  // Bend the noise with more noise, which is what turns clouds into wisps.
  vec2 w = vec2(fbm(p + time * 0.021), fbm(p + vec2(5.2, 1.3) - time * 0.017));
  vec2 v = vec2(fbm(p + 1.3 * w + vec2(1.7, 9.2) + time * 0.013), fbm(p + 1.3 * w + vec2(8.3, 2.8)));
  float d = fbm(p + 1.7 * v);
  float smoke = smoothstep(0.20, 0.82, d) * (0.5 + 0.8 * v.x);
  float wisps = pow(smoothstep(0.40, 0.85, d), 3.0);

  vec3 steel = mix(vec3(0.20, 0.25, 0.29), vec3(0.50, 0.58, 0.64), w.x);
  vec3 lume = vec3(0.10, 0.62, 0.45);
  float green = smoothstep(0.46, 0.74, v.y) * 0.5 + 0.22 * exp(-r * r * 5.0);
  vec3 col = mix(steel, lume, clamp(green, 0.0, 0.75)) * (smoke * 0.62 + wisps * 0.4) * (0.85 + 0.45 * smoothstep(column.y - 0.05, 1.0, uv.x));
  col *= mix(0.62, 1.0, smoothstep(0.1, 0.75, r)); // keep the hands crisp

  float text = smoothstep(column.x - 0.05, column.x + 0.03, uv.x)
             * (1.0 - smoothstep(column.y - 0.03, column.y + 0.10, uv.x));
  col *= mix(1.0, 0.42, text) * power;
  col += (hash(gl_FragCoord.xy + 0.5) - 0.5) / 255.0; // hides banding in the dark tones
  col = max(col, 0.0);
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

export function startGas(canvas, page, reduce) {
  const { gl, u, draw: paint } = makeShader(canvas, FRAG);
  const time = u('time');
  const turn = u('turn');

  let y = window.scrollY;
  let last = 0;
  function draw(now) {
    y += (window.scrollY - y) * 0.1;
    gl.uniform1f(time, 60 + now / 1000);
    gl.uniform1f(turn, reduce ? 0 : y * 0.00032);
    paint();
  }
  function size() {
    // Smoke has no hard edges, so half resolution looks the same and costs a quarter.
    const w = (canvas.width = Math.max(1, Math.round(canvas.clientWidth / 2)));
    const h = (canvas.height = Math.max(1, Math.round(canvas.clientHeight / 2)));
    gl.viewport(0, 0, w, h);
    const b = page.getBoundingClientRect();
    gl.uniform2f(u('size'), w, h);
    gl.uniform2f(u('column'), b.left / window.innerWidth, b.right / window.innerWidth);
    gl.uniform1f(u('power'), window.innerWidth <= 900 ? 1.1 : 1);
    draw(last);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < 30) return; // about 30 frames a second is plenty for smoke
    last = now;
    draw(now);
  }
  window.addEventListener('resize', size);
  size();
  if (!reduce) requestAnimationFrame(loop); // pauses by itself in background tabs
  canvas.classList.add('ready');
}
