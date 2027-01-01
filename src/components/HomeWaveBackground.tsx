import React from 'react';
import { WebGLShaderBackdrop } from './WebGLShaderBackdrop';

const HOME_WAVE_FRAG = `
precision mediump float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_scroll;
uniform float u_mobile;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    if (u_mobile > 0.5 && i >= 3) break;
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

mat2 rot2d(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  vec2 m = (u_mouse - 0.5) * 0.28;

  // Scroll smoothly rotates perspective and advances wave phase across sections
  float scrollAngle = -0.32 + u_scroll * 0.85;
  vec2 p = rot2d(scrollAngle) * (uv + m * 0.5);
  p.y += (u_scroll - 0.5) * 0.45;

  float t = u_time * 0.22;
  float phase = u_scroll * 3.14159;

  // Domain warping for organic 3D silk folds
  vec2 q = vec2(
    fbm(p * 1.35 + vec2(t * 0.6, -t * 0.35 + phase * 0.3)),
    fbm(p * 1.35 + vec2(-t * 0.45 + 4.2, t * 0.5 + phase * 0.2))
  );
  vec2 w = p + (q - 0.5) * 0.72;

  // Layered flowing silk ribbons
  float silk = 0.0;
  float core = 0.0;
  for (int i = 0; i < 4; i++) {
    if (u_mobile > 0.5 && i >= 3) break;
    float fi = float(i);
    float freq = 1.45 + fi * 0.42;
    float wave = sin(w.x * freq + t * (1.0 + fi * 0.22) + phase + fi * 1.35) * 0.24
               + cos(w.x * (freq * 0.55) - t * 0.7 + q.y * 2.4) * 0.14;
    float d = abs(w.y - wave + (fi - 1.5) * 0.14);
    float ribbon = exp(-d * (4.2 + fi * 1.35));
    float filament = exp(-d * (22.0 + fi * 6.0));
    silk += ribbon * (0.48 - fi * 0.07);
    core += filament * (0.42 - fi * 0.06);
  }

  // Brand palette: Obsidian #070709 -> Crimson -> Glowing Orange -> Warm White core
  vec3 obsidian = vec3(0.027, 0.027, 0.035);
  vec3 crimson  = vec3(0.68, 0.09, 0.14);
  vec3 orange   = vec3(0.95, 0.36, 0.06);
  vec3 warmCore = vec3(1.0, 0.93, 0.84);

  float gradMix = clamp(q.x * 0.75 + 0.35 * sin(w.x * 1.2 + phase), 0.0, 1.0);
  vec3 waveTint = mix(crimson, orange, smoothstep(0.18, 0.82, gradMix));

  vec3 col = obsidian;
  col += waveTint * clamp(silk, 0.0, 1.15) * 0.38;
  col += mix(orange, warmCore, 0.65) * clamp(core, 0.0, 1.0) * 0.28;

  // Subtle edge vignette
  float vig = 1.0 - smoothstep(0.55, 1.48, length(uv * vec2(0.85, 1.05)));
  col = mix(obsidian, col, 0.45 + 0.55 * vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

const DOT_GRID_STYLE: React.CSSProperties = {
  backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.065) 1px, transparent 1px)',
  backgroundSize: '26px 26px',
};

const FALLBACK_STYLE: React.CSSProperties = {
  backgroundColor: '#050507',
  backgroundImage: [
    'radial-gradient(48rem 34rem at 18% 24%, rgba(185, 28, 28, 0.24), transparent 68%)',
    'radial-gradient(50rem 36rem at 82% 62%, rgba(234, 88, 12, 0.20), transparent 68%)',
    'radial-gradient(36rem 24rem at 52% 44%, rgba(255, 237, 213, 0.08), transparent 65%)',
  ].join(', '),
};

export const HomeWaveBackground: React.FC = () => (
  <WebGLShaderBackdrop
    fragmentShader={HOME_WAVE_FRAG}
    fallbackStyle={FALLBACK_STYLE}
    canvasBgClass="bg-transparent"
    dotGridStyle={DOT_GRID_STYLE}
    dotGridOpacityClass="opacity-65"
    reducedMotionTime={2.4}
    trackScroll
  />
);

export default HomeWaveBackground;
