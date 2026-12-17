/**
 * Stage light for the hero (BS-NF03): a full-screen GLSL fragment shader drawn with Three.js.
 * Three soft beams sweep slowly from the top, with haze and a faint dust shimmer.
 * The canvas is blended with `mix-blend-mode: screen` over the photo, so it only adds light.
 * Rendering pauses when the hero is off-screen or the tab is hidden.
 */
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";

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

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // A cone of light from 'origin' pointing along 'angle' (radians from straight down).
  float beam(vec2 p, vec2 origin, float angle, float width) {
    vec2 d = p - origin;
    float a = atan(d.x, -d.y) - angle;
    float cone = smoothstep(width, 0.0, abs(a));
    float falloff = smoothstep(1.6, 0.0, length(d));
    return cone * falloff;
  }

  void main() {
    float aspect = uResolution.x / uResolution.y;
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    float t = uTime * 0.12;
    vec2 tilt = (uPointer - 0.5) * 0.08;

    float haze = noise(p * 3.0 + vec2(t * 0.7, -t)) * 0.6 + noise(p * 7.0 - vec2(t, t * 0.4)) * 0.4;

    float b1 = beam(p, vec2(aspect * 0.58, 1.08), sin(t * 1.3) * 0.28 + 0.18 + tilt.x, 0.11);
    float b2 = beam(p, vec2(aspect * 0.80, 1.10), sin(t * 1.0 + 2.0) * 0.24 - 0.12 + tilt.x, 0.09);
    float b3 = beam(p, vec2(aspect * 0.97, 1.06), sin(t * 0.8 + 4.0) * 0.22 - 0.34 + tilt.y, 0.08);

    vec3 warm = vec3(1.0, 0.82, 0.62);
    vec3 red = vec3(0.95, 0.12, 0.16);
    vec3 col = warm * (b1 * 0.5 + b3 * 0.3) + red * b2 * 0.35;
    col *= 0.55 + haze * 0.65;

    // Dust motes catching the light.
    float dust = step(0.9965, hash(floor(p * vec2(260.0, 160.0)) + floor(uTime * 2.0)));
    col += dust * (b1 + b2 + b3) * 0.6;

    // Keep the left side (title) dark.
    col *= smoothstep(0.25, 0.65, vUv.x);
    gl_FragColor = vec4(col, 1.0);
  }
`;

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
    uPointer: { value: new Vector2(0.5, 0.5) }
  };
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
