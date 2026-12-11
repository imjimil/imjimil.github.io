// The cover opens with Folio's page curl: PageCurl.metal ported to GLSL, driven by the same fold geometry
// (curlFold, curlPoint in lib.js). Scroll turns it; a drag pulls it by the corner. Without WebGL, or with
// Reduce Motion, the HTML cover underneath is shown as is (the `curl` class is never set).
import { curlFold, curlPoint } from "./lib.js";
import { UPM, WORDS } from "./cover-glyphs.js";

const VERT = `
attribute vec2 aPos;
uniform vec2 uSize;
varying vec2 vPos;
void main() {
  vPos = vec2((aPos.x * .5 + .5) * uSize.x, (.5 - aPos.y * .5) * uSize.y);
  gl_Position = vec4(aPos, 0., 1.);
}`;

const FRAG = `
precision highp float;
uniform vec2 uSize, uOrigin, uNormal, uLight;
uniform float uRadius, uShadow, uActive, uDpr;
uniform sampler2D uText;
varying vec2 vPos;
const float PI = 3.14159265;
const vec3 COBALT = vec3(.141, .251, .761);
const vec3 FOIL = vec3(.914, .925, .949);
const vec3 PAPER = vec3(.957, .957, .945);
const vec3 INK = vec3(.106, .118, .149);

bool inside(vec2 p) { return p.x >= 0. && p.y >= 0. && p.x <= uSize.x && p.y <= uSize.y; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= .5; } return v; }

// Bookcloth: a fine plain weave with uneven threads, then foil wherever the title mask says.
vec3 front(vec2 p) {
  vec2 q = p / uDpr;
  float warp = .5 + .5 * sin(q.x * 2.6), weft = .5 + .5 * sin(q.y * 2.6);
  float slub = noise(q * vec2(.04, .9)) * .55 + noise(q * vec2(.9, .04)) * .45;
  vec3 cloth = COBALT * (.95 + .035 * (warp + weft) - .05 + .07 * slub);
  float a = texture2D(uText, p / uSize).a;
  float glint = smoothstep(uSize.x * .75, 0., distance(p, uLight));
  vec3 foil = FOIL * (.86 + .2 * glint * glint) * (.97 + .03 * slub);
  return mix(cloth, foil, a);
}

// The endpaper on the back of the cover: combed marbling, cobalt lines drifting across paper.
vec3 marble(vec2 p) {
  vec2 q = p / uDpr / 120.;
  float drift = 5.5 * fbm(q * .45) + 1.6 * sin(q.x * 1.1 + 3. * fbm(q * 1.2 + 7.));
  float t = q.y * 13. + drift;
  float line = .5 + .5 * sin(t * PI);
  float vein = .5 + .5 * sin(t * PI * 3. + 1.3);
  vec3 c = mix(PAPER, COBALT, smoothstep(.5, .72, line));
  return mix(c, mix(COBALT, INK, .35), smoothstep(.86, .97, vein) * (1. - smoothstep(.5, .72, line)) * .8);
}

void main() {
  vec2 pos = vPos;
  if (uActive < .5) { gl_FragColor = vec4(front(pos), 1.); return; }
  vec2 n = normalize(uNormal);
  float d = dot(pos - uOrigin, n);
  float r = uRadius;

  // Back of the cover, rolled over the top: nearest to the eye, so it wins.
  if (d < r) {
    float s = d >= 0. ? r * (PI - asin(clamp(d / r, -1., 1.))) : PI * r - d;
    vec2 src = pos + n * (s - d);
    if (inside(src)) {
      vec3 c = mix(marble(src), front(src), .06);
      float light = d >= 0. ? .86 + .14 * (1. - d / r) : 1.;
      float crease = d < 0. ? 1. - .06 * (1. - smoothstep(-r, 0., d)) : 1.;
      gl_FragColor = vec4(c * light * crease, 1.);
      return;
    }
  }
  // Front of the cover on the near half of the roll, darkening as it turns away from the light.
  if (d >= 0. && d <= r) {
    vec2 src = pos + n * (r * asin(clamp(d / r, 0., 1.)) - d);
    if (inside(src)) { gl_FragColor = vec4(front(src) * (1. - .38 * pow(d / r, 1.6)), 1.); return; }
  }
  // The flat part, with a contact shadow where the roll begins.
  if (d < 0.) {
    float contact = smoothstep(-r * .7, 0., d);
    gl_FragColor = vec4(front(pos) * (1. - .14 * uShadow * contact), 1.);
    return;
  }
  // Past the roll the title page shows through; the roll casts a soft shadow onto it.
  float fall = 1. - smoothstep(r, r * 4., d);
  gl_FragColor = vec4(0., 0., 0., .38 * uShadow * fall * fall);
}`;

const TURNED_X = -1.5;
const SCROLL_PATH = { grab: { x: 1, y: 1 }, end: { x: TURNED_X, y: 0.72 }, arc: 0.16 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (t) => 1 - (1 - t) ** 3;

export function startCover() {
  const root = document.documentElement;
  const cover = document.querySelector(".cover");
  const sticky = cover?.querySelector(".cover-sticky");
  const canvas = cover?.querySelector("canvas");
  if (!canvas || !root.classList.contains("curl")) return;

  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  const fail = () => {
    root.classList.remove("curl");
    const hint = document.querySelector(".cover .open [data-text]");
    if (hint) hint.firstChild.nodeValue = "Scroll to open";
  };
  if (!gl) return fail();
  const program = link(gl, VERT, FRAG);
  if (!program) return fail();
  canvas.addEventListener("webglcontextlost", fail);

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const name of ["uSize", "uOrigin", "uNormal", "uLight", "uRadius", "uShadow", "uActive", "uDpr", "uText"]) {
    u[name] = gl.getUniformLocation(program, name);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const mask = document.createElement("canvas");
  const mctx = mask.getContext("2d");
  let W = 0, H = 0, dpr = 1;

  // The title mask: the cover's own text, drawn where the (transparent) HTML puts it.
  function paintMask() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = mask.width = Math.round(box.width * dpr);
    H = canvas.height = mask.height = Math.round(box.height * dpr);
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, W, H);
    mctx.fillStyle = "#fff";
    const baseline = (el) => el.querySelector(".bl").getBoundingClientRect().top - box.top;
    for (const el of cover.querySelectorAll("[data-word]")) {
      const s = (parseFloat(getComputedStyle(el).fontSize) / UPM) * dpr;
      mctx.setTransform(s, 0, 0, s, (el.getBoundingClientRect().left - box.left) * dpr, baseline(el) * dpr);
      mctx.fill(new Path2D(WORDS[el.dataset.word].d));
    }
    for (const el of cover.querySelectorAll("[data-text]")) {
      const cs = getComputedStyle(el);
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.font = `${cs.fontWeight} ${cs.fontSize} Archivo`;
      mctx.fillText(el.textContent.trim(), el.getBoundingClientRect().left - box.left, baseline(el));
    }
    gl.viewport(0, 0, W, H);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    light.x = light.tx = W * 0.3;
    light.y = light.ty = H * 0.25;
  }

  // ---- State: everything resolves to a progress along a curl path ----
  let path = { ...SCROLL_PATH, offset: { x: 0, y: 0 }, offFrom: 0, offTo: 0 };
  let progress = 0, mode = "scroll", anim = null, hint = 0, hover = null, frame = 0;
  const light = { x: 0, y: 0, tx: 0, ty: 0 };

  const span = () => window.innerHeight; // scroll distance that opens the cover fully
  const coverTop = () => cover.getBoundingClientRect().top + window.scrollY;
  const scrollProgress = () => clamp((window.scrollY - coverTop()) / span(), 0, 1);

  function pointAt(t) {
    const base = curlPoint(path.grab, path.end, path.arc, t);
    const weight = path.offFrom === path.offTo ? 1 : clamp((t - path.offTo) / (path.offFrom - path.offTo), 0, 1);
    return { x: base.x + path.offset.x * weight, y: base.y + path.offset.y * weight };
  }

  function render() {
    frame = 0;
    let t = progress, point;
    if (mode === "scroll" && hover && t === 0) {
      point = hover.point; // the corner follows a pointer resting near it
    } else {
      if (mode === "scroll" && t === 0) t = hint;
      point = pointAt(t);
    }
    const done = mode === "scroll" && progress >= 0.999;
    canvas.style.visibility = done ? "hidden" : "visible";
    canvas.style.pointerEvents = progress > 0.02 && mode === "scroll" ? "none" : "auto";
    if (done) return;

    const grab = { x: path.grab.x * W, y: path.grab.y * H };
    const fold = curlFold({ w: W, h: H }, grab, { x: point.x * W, y: point.y * H }, t);
    light.x += (light.tx - light.x) * 0.12;
    light.y += (light.ty - light.y) * 0.12;
    gl.uniform2f(u.uSize, W, H);
    gl.uniform2f(u.uOrigin, fold.origin.x, fold.origin.y);
    gl.uniform2f(u.uNormal, fold.normal.x, fold.normal.y);
    gl.uniform2f(u.uLight, light.x, light.y);
    gl.uniform1f(u.uRadius, fold.radius);
    gl.uniform1f(u.uShadow, 0.7);
    gl.uniform1f(u.uActive, fold.active ? 1 : 0);
    gl.uniform1f(u.uDpr, dpr);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.5) request();
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(render); };

  function animateTo(target, from, duration, done) {
    const start = performance.now();
    cancelAnimationFrame(anim?.id ?? 0);
    anim = { id: 0 };
    const step = (now) => {
      const k = clamp((now - start) / duration, 0, 1);
      progress = from + (target - from) * ease(k);
      render();
      if (k < 1) anim.id = requestAnimationFrame(step);
      else { anim = null; done?.(); }
    };
    anim.id = requestAnimationFrame(step);
  }

  // ---- Scroll ----
  window.addEventListener("scroll", () => {
    if (mode !== "scroll") return;
    progress = scrollProgress();
    request();
  }, { passive: true });

  // ---- Pointer: hover glint, corner peek, drag to turn ----
  const local = (e) => {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  };

  let pending = null; // a press that hasn't moved enough to be a drag or a tap yet

  canvas.addEventListener("pointermove", (e) => {
    const p = local(e);
    light.tx = p.x * W;
    light.ty = p.y * H;
    if (pending && mode === "scroll") {
      const dx = (e.clientX - pending.x), dy = (e.clientY - pending.y);
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) beginDrag(e, pending.p);
    }
    if (mode === "drag") {
      const t = clamp((path.grab.x - p.x) / (path.grab.x - path.end.x), 0, 1);
      const base = curlPoint(path.grab, path.end, path.arc, t);
      path.offset = { x: p.x - base.x, y: p.y - base.y };
      path.offFrom = path.offTo = t;
      progress = t;
    } else if (e.pointerType === "mouse" && progress === 0) {
      const near = Math.hypot((1 - p.x) * W, (1 - p.y) * H) / dpr < 170;
      hover = near ? { point: { x: 1 + (p.x - 1) * 0.45, y: 1 + (p.y - 1) * 0.45 } } : null;
    }
    request();
  });
  canvas.addEventListener("pointerleave", () => { hover = null; request(); });

  canvas.addEventListener("pointerdown", (e) => {
    if (progress > 0.02 || mode !== "scroll") return;
    pending = { x: e.clientX, y: e.clientY, p: local(e) };
  });

  function beginDrag(e, p) {
    pending = null;
    canvas.setPointerCapture(e.pointerId);
    mode = "drag";
    hover = null;
    // Near the top or bottom the corner itself is lifted, as in Folio's CurlPath.dragged.
    const gy = p.y < 0.18 ? 0 : p.y > 0.82 ? 1 : p.y;
    path = { grab: { x: 1, y: gy }, end: { x: TURNED_X, y: gy }, arc: 0, offset: { x: 0, y: 0 }, offFrom: 0, offTo: 0 };
  }

  const settle = (target) => {
    path = { ...SCROLL_PATH, offset: { x: 0, y: 0 }, offFrom: 0, offTo: 0 };
    mode = "scroll";
    window.scrollTo({ top: coverTop() + target * span(), behavior: "instant" });
    progress = scrollProgress();
    render();
  };

  // Turns the cover the rest of the way (or lets it fall back), then hands control back to scrolling.
  function turn(target) {
    const from = progress;
    path.offFrom = from;
    path.offTo = target;
    mode = "release";
    animateTo(target, from, 520 + 420 * Math.abs(target - from), () => settle(target));
  }

  canvas.addEventListener("pointerup", () => {
    if (pending) { pending = null; return open(); } // a tap or click opens the book
    if (mode === "drag") turn(progress > 0.3 ? 1 : 0);
  });
  canvas.addEventListener("pointercancel", () => {
    pending = null;
    if (mode === "drag") turn(progress > 0.3 ? 1 : 0);
  });

  function open() {
    if (mode !== "scroll" || progress > 0.02) return;
    hover = null;
    path = { ...SCROLL_PATH, offset: { x: 0, y: 0 }, offFrom: 0, offTo: 0 };
    turn(1);
  }

  // Keyboard: the cover's hint is a button that opens it.
  cover.querySelector(".open")?.addEventListener("click", (e) => { e.preventDefault(); open(); });
  // Tabbing into the title page while the cover is shut would focus links hidden under it: open the cover first.
  sticky.querySelector(".title-page").addEventListener("focusin", () => {
    if (mode === "scroll" && progress < 1) window.scrollTo({ top: coverTop() + span(), behavior: "instant" });
  });

  // ---- Size ----
  let resizeTimer = 0;
  const resize = () => { paintMask(); progress = scrollProgress(); render(); };
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });

  document.fonts.ready.then(() => {
    resize();
    // Once, if nobody has touched it: the corner lifts a little and settles, to say it can be turned.
    setTimeout(() => {
      if (progress !== 0 || mode !== "scroll" || hover) return;
      const start = performance.now();
      const step = (now) => {
        const k = clamp((now - start) / 1500, 0, 1);
        hint = Math.sin(Math.PI * k) ** 2 * 0.07;
        if (progress === 0 && mode === "scroll") render();
        if (k < 1) requestAnimationFrame(step); else hint = 0;
      };
      requestAnimationFrame(step);
    }, 1200);
  });
}

function link(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(shader)); return null; }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}
