// The portrait forms out of the smoke when the page opens, keeps a few wisps at
// its edges, and drifts apart again as the page scrolls away from the top.
import { NOISE, makeShader } from './smoke.js';

const FRAG = `
precision highp float;
uniform sampler2D photo;
uniform vec2 size;
uniform float time;
uniform float gone; // 0 = whole, 1 = all smoke

${NOISE}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 q = vec2(uv.x, uv.y * size.y / size.x);
  vec2 drift = vec2(-time * 0.018, -time * 0.045);
  float a = fbm(q * 3.0 + drift);
  float b = fbm(q * 3.0 + a * 1.6 + drift + 9.0);
  vec2 flow = vec2(a, b) - 0.47;

  // Distance from the places that always belong to the smoke: the sides and the
  // bottom, where the photo would otherwise end in a straight line.
  float side = min(uv.x, 1.0 - uv.x) / 0.24;
  float base = (uv.y - 0.02 - gone * 0.34) / 0.40; // the smoke climbs to the collar
  float hold = min(min(side, base), 1.0);

  // Burn away along the noise at the sides and shoulders. The face only fades.
  float field = hold + (b - 0.47) * 1.3;
  float cut = 0.18;
  float keep = smoothstep(cut, cut + 0.42, field);

  // Only the part that is turning to smoke may drift. The face itself never bends.
  float loose = 1.0 - smoothstep(cut + 0.05, cut + 0.5, field);
  vec2 at = uv - flow * (0.10 + 0.14 * gone) * loose;
  vec4 pic = texture2D(photo, vec2(at.x, 1.0 - at.y));
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) pic = vec4(0.0);

  float rim = keep * (1.0 - keep) * 4.0;
  vec3 col = pic.rgb * keep;
  col += pic.a * rim * vec3(0.10, 0.42, 0.32) * (0.18 + 0.5 * gone);
  float fade = 1.0 - smoothstep(0.15, 0.95, gone);
  float alpha = pic.a * keep;
  gl_FragColor = vec4(min(col, vec3(1.0)), max(alpha, max(col.r, max(col.g, col.b)))) * fade;
}`;

export async function startPortrait(canvas, img, reduce) {
  await img.decode();
  const { gl, u, draw } = makeShader(canvas, FRAG);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const time = u('time');
  const gone = u('gone');

  const born = performance.now();
  let now = 0.9;
  let last = 0;
  function paint(t) {
    const box = canvas.getBoundingClientRect();
    if (box.bottom < 0) return; // scrolled out of sight
    const away = Math.min(1, Math.max(0, (window.scrollY - 40) / (box.height * 0.95)));
    const forming = reduce ? 0 : Math.pow(1 - Math.min(1, (t - born) / 2600), 3);
    const goal = reduce ? 0 : Math.max(away, forming * 0.9);
    now = reduce ? 0 : now + (goal - now) * 0.12;
    gl.uniform1f(time, reduce ? 4 : t / 1000);
    gl.uniform1f(gone, now);
    draw();
  }
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('size'), canvas.width, canvas.height);
    paint(performance.now());
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (t - last < 30) return;
    last = t;
    paint(t);
  }
  window.addEventListener('resize', size);
  size();
  canvas.parentElement.classList.add('smoke'); // swaps the plain photo for this
  if (!reduce) requestAnimationFrame(loop);
}
