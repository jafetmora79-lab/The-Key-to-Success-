// The retro look. The 3D picture is drawn at a low internal resolution and blown up without smoothing (the canvas is
// `image-rendering: pixelated`), surfaces are painted in square texels worked out from the model's own metres, and
// every colour is rounded to a limited palette with a light ordered dither.
import * as THREE from '../vendor/three.module.js';

// Lines of picture, top to bottom: normal views, and close work where small cuts must stay readable.
export const QUALITY = { retro: [360, 600], balanced: [480, 800], sharp: [900, 1200] };
export const linesFor = (quality, precise) => (QUALITY[quality] || QUALITY.retro)[precise ? 1 : 0];

// Runs last in every standard, basic and instanced material.
THREE.ShaderChunk.dithering_fragment = `
  {
    vec2 pxB = mod(floor(gl_FragCoord.xy), 4.0);
    float pxM = mod(pxB.x * 2.0 + pxB.y * 3.0 * (1.0 + mod(pxB.x, 2.0)), 4.0) * 0.25 + mod(floor(pxB.x * 0.5) + floor(pxB.y * 0.5) * 2.0, 4.0) * 0.0625 - 0.47;
    gl_FragColor.rgb = floor(gl_FragColor.rgb * 31.0 + 0.5 + pxM * 0.55) / 31.0;
  }`;

const f = (n) => Number(n).toFixed(5);
const rgb = (c) => { const k = new THREE.Color(c); return `vec3(${f(k.r)}, ${f(k.g)}, ${f(k.b)})`; };

// Square-texel wear, in the shader: soot and scratches, rust, and paint chipped back to what lies under it.
// cell: texel size in metres. grain, rust, chip: 0..1. under: colour beneath the paint.
export function weather(m, { cell = 0.0036, grain = 0.5, rust = 0, chip = 0, under = 0x6d7278, rustColor = 0x432b1e } = {}, chain) {
  const before = chain || m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    before?.call(m, s);
    s.vertexShader = `varying vec3 vPx;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        mat4 pxW = modelMatrix * instanceMatrix; vec3 pxO = instanceMatrix[3].xyz * 7.31;
      #else
        mat4 pxW = modelMatrix; vec3 pxO = vec3(0.0);
      #endif
      vPx = position * vec3(length(pxW[0].xyz), length(pxW[1].xyz), length(pxW[2].xyz)) + pxO + vec3(0.00041, 0.00057, 0.00073);`);
    s.fragmentShader = `varying vec3 vPx;
      float pxHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float pxNoise(vec3 p) { vec3 i = floor(p), t = fract(p); t = t * t * (3.0 - 2.0 * t);
        return mix(mix(mix(pxHash(i), pxHash(i + vec3(1,0,0)), t.x), mix(pxHash(i + vec3(0,1,0)), pxHash(i + vec3(1,1,0)), t.x), t.y),
          mix(mix(pxHash(i + vec3(0,0,1)), pxHash(i + vec3(1,0,1)), t.x), mix(pxHash(i + vec3(0,1,1)), pxHash(i + vec3(1,1,1)), t.x), t.y), t.z); }
      ${s.fragmentShader}`
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 pxQ = floor(vPx / ${f(cell)}) + 400.0;
        float pxFar = 1.0 - smoothstep(0.7, 2.2, length(fwidth(vPx)) / ${f(cell)});
        float pxH = mix(0.5, pxHash(pxQ), pxFar), pxN = pxNoise(pxQ * 0.083), pxR = 0.0, pxC = 0.0;
        diffuseColor.rgb *= 1.0 + ((pxH - 0.5) * 0.42 + (pxN - 0.5) * 0.62) * ${f(grain)};
        ${chip ? `pxC = step(${f(1 - chip * 0.62)}, pxNoise(pxQ * 0.061 + 31.0) * 0.72 + pxNoise(pxQ * 0.27) * 0.24 + pxHash(pxQ + 7.0) * 0.04); diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(under)} * (0.75 + pxH * 0.5), pxC);` : ''}
        ${rust ? `pxR = step(${f(1 - rust * 0.6)}, pxNoise(pxQ * 0.047 + 77.0) * 0.66 + pxNoise(pxQ * 0.23 + 9.0) * 0.28 + pxHash(pxQ + 3.0) * 0.06); diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(rustColor)} * (0.6 + pxH * 0.9), pxR * 0.85);` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (pxH - 0.5) * 0.24 + pxR * 0.5, 0.1, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - pxR * 0.9;');
  };
  const id = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey();
  m.customProgramCacheKey = () => `wear${cell}/${grain}/${rust}/${chip}/${under}/${rustColor}/${id}`;
  return m;
}
