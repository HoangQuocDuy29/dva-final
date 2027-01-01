import React from 'react';
import { WebGLShaderBackdrop } from './WebGLShaderBackdrop';

const AUTH_SILK_FRAG = `
precision mediump float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_mobile;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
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
  for (int i = 0; i < 3; i++) {
    if (u_mobile > 0.5 && i >= 2) break;
    v += a * noise(p);
    p = rot * p * 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float aspect = u_resolution.x / max(1.0, u_resolution.y);
  vec2 m = (u_mouse - 0.5) * 0.06;

  float t = u_time * 0.32;
  float y = uv.y;

  // Sweeping vertical arc: bottom-left -> curves around right side of card -> flares into upper-right
  float arcCenter = 0.16
    + smoothstep(0.0, 0.72, y) * 0.56
    + sin(y * 3.14159) * 0.09
    + m.x * (0.4 + 0.6 * y);

  vec2 flowUv = vec2((uv.x - arcCenter) * aspect * 1.4, y * 1.85 - t * 0.18);
  float bend = (fbm(flowUv + vec2(0.0, m.y)) - 0.5) * 0.16;
  float fineWarp = (fbm(flowUv * 2.1 + vec2(3.7, -t * 0.22)) - 0.5) * 0.09;

  float n = (uv.x - arcCenter + bend) * mix(1.0, min(aspect, 1.35), 0.55);
  float spread = mix(0.24, 0.50, smoothstep(0.0, 1.0, y));

  // Layer 1: Broad velvety silk folds
  float a1 = n * 8.0 + fineWarp * 6.5 + sin(y * 2.6 - t * 0.42) * 0.7 - t * 0.42;
  float s1 = pow(abs(sin(a1)), 2.0);
  float e1 = exp(-pow(n / (spread * 1.15), 2.0));

  // Layer 2: Medium flowing silk strands
  float a2 = n * 14.5 + fineWarp * 10.5 + cos(y * 3.8 + t * 0.34) * 0.85 - t * 0.62;
  float s2 = pow(abs(sin(a2)), 2.6);
  float e2 = exp(-pow((n - 0.025 * sin(y * 3.2)) / (spread * 0.92), 2.0));

  // Layer 3: Subtle fine silk sheen (skipped on < 768px to save mobile GPU)
  float s3 = 0.0;
  float e3 = 0.0;
  if (u_mobile < 0.5) {
    float a3 = n * 22.0 + fineWarp * 13.0 + y * 2.0 - t * 0.78;
    s3 = pow(abs(sin(a3)), 3.2);
    e3 = exp(-pow((n - 0.04) / (spread * 0.74), 2.0)) * smoothstep(0.14, 0.94, y);
  }

  // Soft left-side falloff & center calm radial falloff behind the form
  float leftFalloff = smoothstep(-0.14, 0.46, uv.x + (1.0 - y) * 0.22);
  float upperRightBoost = smoothstep(0.28, 0.98, y) * smoothstep(0.30, 0.96, uv.x);
  vec2 centerDiff = (uv - vec2(0.5, 0.5)) * vec2(1.15, 0.95);
  float centerCalm = 1.0 - 0.58 * exp(-dot(centerDiff, centerDiff) * 3.6);

  // Muted warm DVA Silk Palette (low-glare, ~35-45% max intensity)
  vec3 obsidian  = vec3(0.035, 0.035, 0.051); // #09090d
  vec3 deepAmber = vec3(0.486, 0.176, 0.071); // #7c2d12
  vec3 warmTerra = vec3(0.761, 0.369, 0.180); // #c25e2e
  vec3 softPeach = vec3(0.965, 0.788, 0.627); // #f6c9a0

  float bodyGrad = clamp(0.16 + y * 0.62 + n * 0.75 + fineWarp * 1.1, 0.0, 1.0);
  vec3 ribbonCol = mix(deepAmber, warmTerra, smoothstep(0.15, 0.85, bodyGrad));

  vec3 wave = vec3(0.0);
  wave += ribbonCol * (s1 * e1 * 0.34);
  wave += mix(warmTerra, softPeach, 0.28 + 0.25 * upperRightBoost) * (s2 * e2 * 0.22);
  wave += softPeach * (s3 * e3 * (0.14 + 0.14 * upperRightBoost));

  vec3 col = obsidian + wave * (0.22 + 0.78 * leftFalloff) * centerCalm;
  gl_FragColor = vec4(col, 1.0);
}
`;

const DOT_GRID_STYLE: React.CSSProperties = {
  backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px)',
  backgroundSize: '24px 24px',
};

const FALLBACK_STYLE: React.CSSProperties = {
  backgroundColor: '#050507',
  backgroundImage: [
    'radial-gradient(40rem 44rem at 82% 16%, rgba(246, 201, 160, 0.08), transparent 60%)',
    'radial-gradient(46rem 50rem at 76% 48%, rgba(194, 94, 46, 0.15), transparent 66%)',
    'radial-gradient(42rem 40rem at 18% 88%, rgba(124, 45, 18, 0.18), transparent 68%)',
  ].join(', '),
};

export const AuthSilkWaveBackground: React.FC = () => (
  <WebGLShaderBackdrop
    fragmentShader={AUTH_SILK_FRAG}
    fallbackStyle={FALLBACK_STYLE}
    canvasBgClass="bg-transparent"
    dotGridStyle={DOT_GRID_STYLE}
    dotGridOpacityClass="opacity-50"
    reducedMotionTime={1.8}
  />
);

export default AuthSilkWaveBackground;
