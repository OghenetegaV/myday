// Diday — "An evening reception".
// Strings of warm bulbs under a midnight-indigo sky, their reflections on a dark floor,
// the name written in light, and two films floating in the hall.
import * as THREE from 'three';

const NIGHT = new THREE.Color('#0B1226');
const WARM = new THREE.Vector3(1.0, 0.86, 0.66);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/* ───────── Shaders ───────── */
const BULB_VERT = /* glsl */`
  uniform float uTime, uPR, uProj, uFocus, uMirror, uSize;
  attribute float aT; attribute float aSeed; attribute float aPhase;
  varying float vA; varying float vBlur; varying float vTw;
  void main(){
    vec3 p = position;
    float sag = 4.0 * aT * (1.0 - aT);
    p.y += sin(uTime * 0.7 + aPhase) * 0.08 * sag;
    p.z += cos(uTime * 0.45 + aPhase) * 0.06 * sag;
    p.y *= uMirror;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = max(-mv.z, 0.01);
    float blur = clamp(abs(d - uFocus) / (uFocus * 1.15), 0.0, 1.0);
    vBlur = blur;
    vTw = 0.82 + 0.18 * sin(uTime * (1.2 + aSeed * 2.4) + aSeed * 50.0);
    float world = uSize * (1.0 + blur * 5.5);
    gl_PointSize = clamp(world * uProj * uPR / d, 1.5, 140.0);
    vA = (1.0 - blur * 0.78) * smoothstep(75.0, 22.0, d) * smoothstep(0.4, 2.0, d);
    gl_Position = projectionMatrix * mv;
  }`;

const BULB_FRAG = /* glsl */`
  uniform vec3 uColor; uniform float uMirror; uniform float uGain;
  varying float vA; varying float vBlur; varying float vTw;
  void main(){
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r = length(c);
    if (r > 1.0) discard;
    float core = smoothstep(0.3, 0.0, r) * (1.0 - vBlur);
    float halo = exp(-r * r * 5.0) * 0.5 * (1.0 - vBlur * 0.6);
    float disc = smoothstep(1.0, 0.8, r) * vBlur * 0.42;
    float a = (core + halo + disc) * vA * vTw * uGain;
    vec3 col = mix(uColor, vec3(1.0), core * 0.65);
    if (uMirror < 0.0) { a *= 0.2; col *= vec3(0.82, 0.88, 1.12); }
    gl_FragColor = vec4(col, a);
  }`;

const SIGN_VERT = /* glsl */`
  uniform float uTime, uPR, uProj, uFocus, uMirror, uSize, uIntro, uScatter, uMouseOn;
  uniform vec3 uMouse;
  attribute vec3 aStart; attribute float aDelay; attribute float aSeed;
  varying float vA; varying float vBlur; varying float vTw; varying float vGlow;
  void main(){
    float k = clamp((uIntro * 1.7 - aDelay) / 0.7, 0.0, 1.0);
    k = k * k * (3.0 - 2.0 * k);
    vec3 p = mix(aStart, position, k);
    p.y += sin(k * 3.14159) * 0.9;
    p += vec3(sin(uTime * 0.8 + aSeed * 20.0), cos(uTime * 0.7 + aSeed * 13.0), 0.0) * 0.012;
    vec2 dm = p.xy - uMouse.xy;
    float push = smoothstep(0.75, 0.0, length(dm)) * uMouseOn * k;
    p.xy += normalize(dm + 1e-4) * push * 0.16;
    p.z += push * 0.35;
    vec3 scat = vec3(aSeed - 0.5, fract(aSeed * 7.31) - 0.25, fract(aSeed * 3.17) - 0.5) * vec3(7.0, 5.0, 8.0);
    p += scat * uScatter * uScatter;
    p.y *= uMirror;
    vGlow = push;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = max(-mv.z, 0.01);
    float blur = clamp(abs(d - uFocus) / (uFocus * 1.15), 0.0, 1.0);
    vBlur = blur;
    vTw = 0.85 + 0.15 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 30.0);
    gl_PointSize = clamp(uSize * (1.0 + blur * 4.0 + push * 1.2) * uProj * uPR / d, 1.5, 120.0);
    vA = smoothstep(0.0, 0.25, k) * (1.0 - blur * 0.7) * (1.0 - uScatter * 0.75) * smoothstep(0.4, 2.0, d);
    gl_Position = projectionMatrix * mv;
  }`;

const SIGN_FRAG = /* glsl */`
  uniform vec3 uColor; uniform float uMirror; uniform float uGain;
  varying float vA; varying float vBlur; varying float vTw; varying float vGlow;
  void main(){
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r = length(c);
    if (r > 1.0) discard;
    float core = smoothstep(0.34, 0.0, r) * (1.0 - vBlur);
    float halo = exp(-r * r * 4.0) * 0.6;
    float a = (core + halo + smoothstep(1.0, 0.8, r) * vBlur * 0.35) * vA * vTw * uGain * (1.0 + vGlow);
    vec3 col = mix(uColor, vec3(1.0), core * 0.7 + vGlow * 0.3);
    if (uMirror < 0.0) { a *= 0.18; col *= vec3(0.82, 0.88, 1.12); }
    gl_FragColor = vec4(col, a);
  }`;

const WIRE_VERT = /* glsl */`
  uniform float uTime, uMirror;
  attribute float aT; attribute float aPhase;
  varying float vD;
  void main(){
    vec3 p = position;
    float sag = 4.0 * aT * (1.0 - aT);
    p.y += sin(uTime * 0.7 + aPhase) * 0.08 * sag;
    p.z += cos(uTime * 0.45 + aPhase) * 0.06 * sag;
    p.y *= uMirror;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vD = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const WIRE_FRAG = /* glsl */`
  uniform float uMirror; varying float vD;
  void main(){
    float a = 0.16 * smoothstep(45.0, 8.0, vD) * (uMirror < 0.0 ? 0.25 : 1.0);
    gl_FragColor = vec4(0.78, 0.8, 0.9, a);
  }`;

/* ───────── Helpers ───────── */
function sampleText(text, font, count) {
  const c = document.createElement('canvas');
  c.width = 1600; c.height = 640;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font;
  ctx.fillText(text, c.width / 2, c.height / 2 + 30);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const pts = [];
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let y = 0; y < c.height; y += 3) {
    for (let x = 0; x < c.width; x += 3) {
      if (data[(y * c.width + x) * 4 + 3] > 140) {
        pts.push([x, y]);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  // even thinning so strokes stay legible
  for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
  const out = pts.slice(0, count);
  return { pts: out, box: { minX, maxX, minY, maxY } };
}

export class Night {
  constructor(canvas, { mobile, reduced }) {
    this.mobile = mobile;
    this.reduced = reduced;
    this.time = 0;
    this.clock = new THREE.Clock();
    this.running = true;
    this.camZ = 16;
    this.velocity = 0;
    this.pointer = new THREE.Vector2();
    this.pointerS = new THREE.Vector2();
    this.state = { targetZ: 11, hero: 0, intro: 0, mouseOn: 0 };

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.6 : 1.8));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.setClearColor(NIGHT, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 160);
    this.lookAt = new THREE.Vector3();

    this.common = {
      uTime: { value: 0 }, uPR: { value: r.getPixelRatio() }, uProj: { value: 600 }, uFocus: { value: 10 },
    };

    this.buildSky();
    this.buildFloor();
    this.buildStrings();
    this.buildDust();
    this.buildFilms();
    this.raycaster = new THREE.Raycaster();
    this.mouseWorld = new THREE.Vector3(99, 99, 0);
    this.resize();
  }

  /* Sky: deep indigo, a little lighter at the horizon */
  buildSky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 vD; void main(){
        float h = vD.y;
        vec3 top = vec3(0.027, 0.043, 0.098), hor = vec3(0.09, 0.12, 0.24), floorc = vec3(0.03, 0.045, 0.1);
        vec3 col = h > 0.0 ? mix(hor, top, smoothstep(0.0, 0.5, h)) : mix(hor, floorc, smoothstep(0.0, -0.25, h));
        float far = pow(max(dot(vD, vec3(0.0, 0.05, -1.0)), 0.0), 8.0);
        col += vec3(0.10, 0.09, 0.12) * far;
        gl_FragColor = vec4(col, 1.0);
      }`,
    }));
    m.renderOrder = -2;
    m.frustumCulled = false;
    this.sky = m;
    this.scene.add(m);
  }

  /* A glossy dark floor: reflections show through it */
  buildFloor() {
    const g = new THREE.PlaneGeometry(200, 200);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uCam; varying vec3 vW; void main(){
        float d = length(vW.xz - uCam.xz);
        float a = mix(0.62, 0.0, smoothstep(10.0, 70.0, d));
        gl_FragColor = vec4(0.035, 0.05, 0.11, a);
      }`,
      uniforms: { uCam: { value: new THREE.Vector3() } },
    }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    this.floor = m;
    this.scene.add(m);
  }

  /* Catenary strings of warm bulbs, crossing the hall */
  buildStrings() {
    const strings = this.mobile ? 13 : 18;
    const perString = this.mobile ? 26 : 34;
    const pos = [], aT = [], aSeed = [], aPhase = [];
    const wPos = [], wT = [], wPhase = [];
    this.anchors = [];
    for (let s = 0; s < strings; s++) {
      const z = 8 - s * 5.2;
      const tilt = (Math.random() - 0.5) * 3.2;
      const a = new THREE.Vector3(-9, 4.7 + Math.random() * 0.5, z + tilt);
      const b = new THREE.Vector3(9, 4.7 + Math.random() * 0.5, z - tilt);
      const sag = 0.9 + Math.random() * 0.5;
      const phase = Math.random() * 6.28;
      const at = (t, v) => v.lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0));
      const v = new THREE.Vector3();
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        at(t, v); wPos.push(v.x, v.y, v.z); wT.push(t); wPhase.push(phase);
        if (i > 0) { wPos.push(v.x, v.y, v.z); wT.push(t); wPhase.push(phase); }
      }
      wPos.length -= 3; wT.length -= 1; wPhase.length -= 1;
      for (let i = 1; i < perString; i++) {
        const t = i / perString;
        at(t, v);
        pos.push(v.x, v.y, v.z); aT.push(t); aSeed.push(Math.random()); aPhase.push(phase);
        this.anchors.push(v.clone());
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(aSeed, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(aPhase, 1));

    const mk = (mirror) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { ...this.common, uMirror: { value: mirror }, uSize: { value: 0.065 }, uColor: { value: WARM }, uGain: { value: 1.55 } },
        vertexShader: BULB_VERT, fragmentShader: BULB_FRAG,
      });
      const p = new THREE.Points(geo, mat);
      p.frustumCulled = false;
      p.renderOrder = mirror < 0 ? 0 : 3;
      this.scene.add(p);
      return p;
    };
    this.bulbs = mk(1);
    this.bulbsMirror = mk(-1);

    const wgeo = new THREE.BufferGeometry();
    wgeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    wgeo.setAttribute('aT', new THREE.Float32BufferAttribute(wT, 1));
    wgeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(wPhase, 1));
    for (const mirror of [1, -1]) {
      const l = new THREE.LineSegments(wgeo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: this.common.uTime, uMirror: { value: mirror } },
        vertexShader: WIRE_VERT, fragmentShader: WIRE_FRAG,
      }));
      l.frustumCulled = false;
      l.renderOrder = mirror < 0 ? 0 : 2;
      this.scene.add(l);
    }
  }

  /* Floating motes catching the light */
  buildDust() {
    const n = this.mobile ? 160 : 320;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 14, Math.random() * 5.5, Math.random()], i * 3); seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.dustMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...this.common, uCamZ: { value: 0 } },
      vertexShader: `uniform float uTime, uPR, uProj, uCamZ; attribute float aSeed; varying float vA;
        void main(){
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.03 + aSeed * 0.05), 5.5) + 0.2;
          p.x += sin(uTime * 0.3 + aSeed * 30.0) * 0.4;
          float D = 26.0;
          float base = p.z * D;
          p.z = uCamZ + 2.0 - mod(uCamZ + 2.0 - base, D);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = max(-mv.z, 0.01);
          gl_PointSize = clamp(0.02 * uProj * uPR / d, 1.0, 6.0);
          vA = smoothstep(24.0, 6.0, d) * smoothstep(0.5, 2.0, d) * (0.3 + 0.7 * fract(aSeed * 9.1));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(0.95, 0.9, 0.8, smoothstep(1.0, 0.0, r) * vA * 0.5); }`,
    });
    const p = new THREE.Points(g, this.dustMat);
    p.frustumCulled = false;
    p.renderOrder = 4;
    this.scene.add(p);
  }

  /* The name, written in bulbs (built once the script font has loaded) */
  async buildSign() {
    await document.fonts.load('300px "Pinyon Script"');
    const count = this.mobile ? 1400 : 2600;
    const { pts, box } = sampleText('Diday', '300px "Pinyon Script"', count);
    const n = pts.length;
    const target = new Float32Array(n * 3), start = new Float32Array(n * 3), delay = new Float32Array(n), seed = new Float32Array(n);
    const w = box.maxX - box.minX, h = box.maxY - box.minY;
    this.signAspect = h / w;
    pts.forEach(([x, y], i) => {
      const u = (x - box.minX) / w, v = (y - box.minY) / h;
      target.set([u - 0.5, (0.5 - v) * this.signAspect, (Math.random() - 0.5) * 0.02], i * 3);
      const a = this.anchors[(Math.random() * this.anchors.length) | 0];
      start.set([a.x, a.y, a.z], i * 3);
      delay[i] = u * 0.95 + Math.random() * 0.08;
      seed[i] = Math.random();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(target, 3));
    geo.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
    geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.signUniforms = {
      uIntro: { value: 0 }, uScatter: { value: 0 }, uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseOn: { value: 0 },
    };
    this.sign = new THREE.Group();
    for (const mirror of [1, -1]) {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { ...this.common, ...this.signUniforms, uMirror: { value: mirror }, uSize: { value: 0.042 }, uColor: { value: WARM }, uGain: { value: 1.6 } },
        vertexShader: SIGN_VERT, fragmentShader: SIGN_FRAG,
      });
      const p = new THREE.Points(geo, mat);
      p.frustumCulled = false;
      p.renderOrder = mirror < 0 ? 0 : 4;
      // the mirror copy lives in world space under the floor, so it is a separate object
      if (mirror < 0) this.signMirror = p; else this.sign.add(p);
    }
    // aStart lives in world space; the sign group must stay unscaled at origin, so we bake layout into target instead
    this.signGeo = geo;
    this.signTarget = target.slice();
    this.scene.add(this.sign, this.signMirror);
    this.layoutSign();
  }

  layoutSign() {
    if (!this.signGeo) return;
    const L = this.layout;
    const attr = this.signGeo.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      attr.setXYZ(i,
        this.signTarget[i * 3] * L.signW + L.sign.x,
        this.signTarget[i * 3 + 1] * L.signW + L.sign.y,
        this.signTarget[i * 3 + 2] + L.sign.z);
    }
    attr.needsUpdate = true;
  }

  /* Two films on soft floating screens */
  buildFilms() {
    this.films = [];
    const mk = (src, poster) => {
      const v = document.createElement('video');
      Object.assign(v, { src, muted: true, loop: true, playsInline: true, preload: 'auto', poster });
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      const tex = new THREE.VideoTexture(v);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { map: { value: tex }, uTime: this.common.uTime, uVel: { value: 0 }, uFade: { value: 0 }, uNight: { value: NIGHT } },
        vertexShader: /* glsl */`
          uniform float uTime, uVel; varying vec2 vUv; varying float vD;
          void main(){
            vUv = uv;
            vec3 p = position;
            p.z += sin(uv.y * 3.14159) * uVel * 0.5 + sin(uv.x * 4.0 + uTime) * 0.02;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            vD = -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */`
          uniform sampler2D map; uniform float uTime, uVel, uFade; uniform vec3 uNight;
          varying vec2 vUv; varying float vD;
          float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
          void main(){
            vec2 p = (vUv - 0.5) * vec2(16.0 / 9.0, 1.0);
            float sd = box(p, vec2(16.0 / 18.0, 0.5), 0.05);
            float inside = smoothstep(0.004, -0.004, sd);
            vec2 uv = vUv + vec2(sin(vUv.y * 18.0 + uTime * 2.0) * uVel * 0.006, 0.0);
            vec3 col = texture2D(map, uv).rgb;
            col = mix(col, col * vec3(0.9, 0.95, 1.08), 0.5);
            col *= 1.0 - smoothstep(0.35, 0.9, length(p * vec2(0.7, 1.0))) * 0.45;
            float rim = smoothstep(0.012, 0.0, abs(sd + 0.004)) * 0.5;
            col += vec3(1.0, 0.92, 0.8) * rim;
            col = mix(col, uNight, smoothstep(14.0, 45.0, vD));
            gl_FragColor = vec4(col, inside * uFade);
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16 / 9, 1, 24, 12), mat);
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      const f = { video: v, mesh, mat, playing: false };
      this.films.push(f);
      return f;
    };
    const small = this.mobile ? 360 : 720;
    mk(`/media/v5224-${small}.mp4`, '/media/v5224.jpg');
    mk(`/media/v5218-${small}.mp4`, '/media/v5218.jpg');
  }

  layoutFilms() {
    const L = this.layout;
    this.films.forEach((f, i) => {
      const s = L.films[i];
      f.mesh.position.set(s.x, s.y, s.z);
      f.mesh.scale.setScalar(s.w);
      f.mesh.rotation.y = s.ry;
      f.z = s.z;
    });
  }

  /* ───────── Layout & interaction ───────── */
  computeLayout() {
    const portrait = this.aspect < 0.85;
    this.layout = portrait
      ? {
        look: 2.25, sign: { x: 0, y: 3.9, z: 0 }, signW: 4.2,
        films: [{ x: 0, y: 3.2, z: -2, w: 1.5, ry: 0 }, { x: 0, y: 3.2, z: -51, w: 1.5, ry: 0 }],
      }
      : {
        look: 2.1, sign: { x: 2.75, y: 2.75, z: 0 }, signW: 4.3,
        films: [{ x: 2.55, y: 2.2, z: -2, w: 2.15, ry: -0.22 }, { x: 2.55, y: 2.2, z: -51, w: 2.15, ry: -0.22 }],
      };
  }

  setPointer(x, y) { this.pointer.set(x, y); }

  updateMouseWorld(clientX, clientY) {
    if (!this.signUniforms) return;
    const v = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -this.layout.sign.z);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, hit)) this.signUniforms.uMouse.value.copy(hit);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect;
    this.camera.fov = this.aspect < 0.85 ? 58 : 44;
    this.camera.updateProjectionMatrix();
    this.common.uProj.value = h / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.computeLayout();
    this.layoutFilms();
    this.layoutSign();
  }

  /* ───────── Frame ───────── */
  update() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    this.time += dt;
    if (!this.running) return;
    const st = this.state, L = this.layout;
    this.common.uTime.value = this.time;

    const prev = this.camZ;
    this.camZ = damp(this.camZ, st.targetZ, this.reduced ? 20 : 2.6, dt);
    this.velocity = damp(this.velocity, (prev - this.camZ) / Math.max(dt, 1e-3), 5, dt);
    this.pointerS.x = damp(this.pointerS.x, this.pointer.x, 2.5, dt);
    this.pointerS.y = damp(this.pointerS.y, this.pointer.y, 2.5, dt);

    const cam = this.camera;
    cam.position.set(this.pointerS.x * 0.5, 1.75 + this.pointerS.y * 0.25 + Math.sin(this.time * 0.5) * 0.04, this.camZ);
    this.lookAt.set(this.pointerS.x * 0.2, L.look, this.camZ - 10);
    cam.lookAt(this.lookAt);
    this.sky.position.copy(cam.position);
    this.floor.material.uniforms.uCam.value.copy(cam.position);
    this.dustMat.uniforms.uCamZ.value = this.camZ;

    // Focus follows whatever we're looking at: the sign first, then the films
    let focus = Math.max(4, this.camZ - L.sign.z);
    for (const f of this.films) {
      const d = this.camZ - f.z;
      if (d > 2 && d < focus + 6) focus = Math.min(focus, d);
    }
    if (st.hero > 0.5 && this.films.every((f) => this.camZ - f.z > 16 || this.camZ < f.z)) focus = 9;
    this.common.uFocus.value = damp(this.common.uFocus.value, focus, 3, dt);

    if (this.signUniforms) {
      this.signUniforms.uIntro.value = st.intro;
      this.signUniforms.uScatter.value = st.hero;
      this.signUniforms.uMouseOn.value = damp(this.signUniforms.uMouseOn.value, st.mouseOn, 4, dt);
    }

    const vel = THREE.MathUtils.clamp(this.velocity * 0.03, -0.4, 0.4);
    for (const f of this.films) {
      const d = this.camZ - f.z;
      const near = d > 2.5 && d < 12;
      f.mat.uniforms.uVel.value = vel;
      f.mat.uniforms.uFade.value = damp(f.mat.uniforms.uFade.value, near && st.intro > 0.6 ? 1 : 0, 2, dt);
      if (near && !f.playing) { f.playing = true; f.video.play().catch(() => { f.playing = false; }); }
      if (!near && f.playing) { f.playing = false; f.video.pause(); }
    }

    this.renderer.render(this.scene, cam);
  }
}
