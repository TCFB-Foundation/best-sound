/**
 * Stage light for the hero (BS-NF03, BS-R55): a full-screen GLSL fragment shader drawn with Three.js.
 * Wide beams come from lamps above the frame and pass behind the singer; dust floats slowly and is lit only inside the beams.
 * The canvas is blended with `mix-blend-mode: screen` over the photo, so it only adds light.
 * Rendering pauses when the hero is off-screen or the tab is hidden.
 */
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderer } from "three";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform vec4 uFace; // head on screen: centre and radii in p units; radius 0 = nobody close to the camera

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // Light of a lamp at 'origin' shining along 'angle' (radians from straight down).
  // The edges of smoothstep must go up: the reversed form is undefined in GLSL and differs between video cards.
  float beam(vec2 p, vec2 origin, float angle, float width) {
    vec2 d = p - origin;
    float a = abs(atan(d.x, -d.y) - angle);
    float core = 1.0 - smoothstep(0.0, width * 0.45, a);
    float halo = 1.0 - smoothstep(0.0, width, a);
    float falloff = 1.0 - smoothstep(0.3, 1.45, length(d));
    return (core * 0.35 + halo * halo * 0.65) * falloff;
  }

  // 0 on the singer (head, and shoulders widening below it), 1 on the background.
  float behindSinger(vec2 p) {
    if (uFace.z <= 0.0) return 1.0;
    vec2 d = p - uFace.xy;
    float below = max(0.0, -d.y - uFace.w * 0.5);
    float halfWidth = uFace.z + below * 1.3;
    float y = max(d.y, 0.0) + max(0.0, min(-d.y, uFace.w * 0.5));
    float r = length(vec2(d.x / halfWidth, y / uFace.w));
    return smoothstep(1.02, 2.0, r);
  }

  // One layer of dust: a soft round mote per cell, drifting with the air. 'size' is the mote radius in pixels.
  float motes(vec2 p, float cells, float size, vec2 drift, float seed) {
    vec2 q = p * cells + drift * uTime;
    vec2 id = floor(q);
    float h = hash(id + seed);
    float phase = h * 6.2831;
    vec2 centre = 0.5 + 0.28 * vec2(sin(uTime * 0.23 + phase), cos(uTime * 0.19 + phase * 1.7));
    float px = length(fract(q) - centre) / cells * uResolution.y;
    float mote = 1.0 - smoothstep(size * 0.3, size, px);
    float glint = 0.55 + 0.45 * sin(uTime * (0.4 + h * 0.5) + phase * 3.0);
    return mote * glint * step(0.45, hash(id * 1.7 + seed + 9.0));
  }

  void main() {
    float aspect = uResolution.x / uResolution.y;
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    float t = uTime * 0.1;
    float sway = (uPointer.x - 0.5) * 0.06;

    float haze = noise(p * 2.2 + vec2(t * 0.6, -t * 0.4)) * 0.65 + noise(p * 5.0 - vec2(t * 0.8, t * 0.3)) * 0.35;

    float b1 = beam(p, vec2(aspect * 0.66, 1.30), -0.30 + sin(t * 1.1) * 0.08 + sway, 0.20);
    float b2 = beam(p, vec2(aspect * 0.76, 1.40), sin(t * 0.8 + 2.0) * 0.06 + sway, 0.62); // wide red backlight
    float b3 = beam(p, vec2(aspect * 0.90, 1.32), 0.16 + sin(t * 0.9 + 4.0) * 0.08 + sway, 0.18);

    vec3 warm = vec3(1.0, 0.82, 0.64);
    vec3 red = vec3(0.95, 0.16, 0.18);
    vec3 col = warm * (b1 * 0.62 + b3 * 0.5) + red * b2 * 0.4;
    col *= 0.35 + haze * 0.95;

    float light = b1 + b2 * 0.35 + b3;
    float dust = motes(p, 9.0, 2.6, vec2(0.05, 0.035), 3.0) + motes(p, 15.0, 1.8, vec2(-0.05, 0.06), 17.0) * 0.8 + motes(p, 24.0, 1.3, vec2(0.06, 0.09), 41.0) * 0.6;
    col += vec3(1.0, 0.92, 0.82) * dust * smoothstep(0.03, 0.4, light) * 0.85;

    // Keep the singer and the left side (title) clear.
    col *= behindSinger(p) * smoothstep(0.3, 0.62, vUv.x);
    // Fine noise hides colour steps in the dark gradients.
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;

/**
 * Where the head of the current slide is on screen. `data-face` on the photo holds "x y rx ry" as shares of the picture file;
 * the function repeats what `object-fit: cover` does with it. No `data-face` means there is no close-up and nothing to protect.
 */
function readFace(host: HTMLElement, out: Vector4) {
  out.set(0, 0, 0, 0);
  const img = host.parentElement?.querySelector<HTMLImageElement>("img.slide.is-current[data-face]");
  if (!img?.naturalWidth) return;
  const [x = 0, y = 0, rx = 0, ry = 0] = (img.dataset.face ?? "").split(" ").map(Number);
  const box = img.getBoundingClientRect(), frame = host.getBoundingClientRect();
  if (!box.width || !frame.height) return;
  const scale = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  const [px = 50, py = 50] = getComputedStyle(img).objectPosition.split(" ").map(parseFloat);
  const cx = box.left + (box.width - w) * px / 100 + x * w - frame.left;
  const cy = box.top + (box.height - h) * py / 100 + y * h - frame.top;
  out.set(cx / frame.height, 1 - cy / frame.height, rx * w / frame.height, ry * h / frame.height);
}

export function mountStageLight(host: HTMLElement): () => void {
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 1);
  const canvas = renderer.domElement;
  canvas.className = "stage-light-canvas";
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uTime: { value: 0 },
    uResolution: { value: new Vector2(1, 1) },
    uPointer: { value: new Vector2(0.5, 0.5) },
    uFace: { value: new Vector4() }
  };
  const face = new Vector4();
  const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const geometry = new PlaneGeometry(2, 2);
  scene.add(new Mesh(geometry, material));

  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    renderer.setSize(width, height, false);
    uniforms.uResolution.value.set(width, height);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  const target = new Vector2(0.5, 0.5);
  const onPointer = (e: PointerEvent) => target.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
  window.addEventListener("pointermove", onPointer, { passive: true });

  let visible = true;
  const io = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; });
  io.observe(host);

  const start = performance.now();
  renderer.setAnimationLoop(() => {
    if (!visible || document.hidden) return;
    uniforms.uTime.value = (performance.now() - start) / 1000;
    uniforms.uPointer.value.lerp(target, 0.04);
    // The photo drifts while the page scrolls and changes with the slides, so its place is read every frame.
    readFace(host, face);
    if (face.z === 0 || uniforms.uFace.value.z === 0) uniforms.uFace.value.copy(face);
    else uniforms.uFace.value.lerp(face, 0.2);
    renderer.render(scene, camera);
  });
  requestAnimationFrame(() => canvas.classList.add("is-on"));

  return () => {
    renderer.setAnimationLoop(null);
    window.removeEventListener("pointermove", onPointer);
    ro.disconnect();
    io.disconnect();
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}
