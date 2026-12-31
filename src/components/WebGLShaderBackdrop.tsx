import React, { useEffect, useRef, useState } from 'react';

const VERT = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export interface WebGLShaderBackdropProps {
  fragmentShader: string;
  fallbackStyle: React.CSSProperties;
  canvasBgClass: string;
  dotGridStyle: React.CSSProperties;
  dotGridOpacityClass?: string;
  reducedMotionTime?: number;
  trackScroll?: boolean;
}

export const WebGLShaderBackdrop: React.FC<WebGLShaderBackdropProps> = ({
  fragmentShader,
  fallbackStyle,
  canvasBgClass,
  dotGridStyle,
  dotGridOpacityClass = 'opacity-60',
  reducedMotionTime = 2.0,
  trackScroll = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) {
      setWebglFailed(true);
      return undefined;
    }

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, fragmentShader);
    const program = vs && fs ? gl.createProgram() : null;
    if (!vs || !fs || !program) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      setWebglFailed(true);
      return undefined;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setWebglFailed(true);
      return undefined;
    }

    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, 'u_time');
    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uMouse = gl.getUniformLocation(program, 'u_mouse');
    const uScroll = trackScroll ? gl.getUniformLocation(program, 'u_scroll') : null;
    const uMobile = gl.getUniformLocation(program, 'u_mobile');

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const scroll = { cur: 0, target: 0 };
    let isMobile = false;
    let maxScroll = 1;
    let contextLost = false;
    let rafId = 0;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setWebglFailed(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    const updateMaxScroll = () => {
      if (!trackScroll) return;
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scroll.target = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      isMobile = w < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.75);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      updateMaxScroll();
    };

    const renderFrame = (elapsedSec: number) => {
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      if (uScroll) gl.uniform1f(uScroll, scroll.cur);
      gl.uniform1f(uMobile, isMobile ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const cleanupGl = () => {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };

    resize();
    scroll.cur = scroll.target;

    if (reducedMotion) {
      renderFrame(reducedMotionTime);
      const onResizeReduced = () => {
        if (contextLost) return;
        resize();
        renderFrame(reducedMotionTime);
      };
      window.addEventListener('resize', onResizeReduced, { passive: true });
      return () => {
        canvas.removeEventListener('webglcontextlost', onContextLost);
        window.removeEventListener('resize', onResizeReduced);
        if (!contextLost) cleanupGl();
      };
    }

    const onScroll = () => {
      scroll.target = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };
    const onPointerMove = (e: PointerEvent) => {
      if (isMobile) return;
      mouse.tx = e.clientX / Math.max(1, window.innerWidth);
      mouse.ty = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    };

    let lastNow = 0;
    let lastRenderNow = 0;
    let elapsed = 0;

    const tick = (now: number) => {
      if (contextLost) {
        rafId = 0;
        return;
      }
      // Pace slow ambient waves to ~30fps on mobile (< 768px) to halve GPU & battery load
      if (isMobile && lastRenderNow && now - lastRenderNow < 32) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastRenderNow = now;

      if (!lastNow) lastNow = now;
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;
      elapsed += dt;

      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      if (trackScroll) scroll.cur += (scroll.target - scroll.cur) * 0.08;

      renderFrame(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden || contextLost) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastNow = 0;
        lastRenderNow = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const resizeObserver =
      trackScroll && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateMaxScroll)
        : null;
    resizeObserver?.observe(document.documentElement);

    window.addEventListener('resize', resize, { passive: true });
    if (trackScroll) window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', resize);
      if (trackScroll) window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (!contextLost) cleanupGl();
    };
  }, [fragmentShader, reducedMotionTime, trackScroll]);

  return (
    <>
      {webglFailed ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 h-full w-full pointer-events-none"
          style={fallbackStyle}
        />
      ) : (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`fixed inset-0 -z-10 h-full w-full pointer-events-none ${canvasBgClass}`}
        />
      )}
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-10 h-full w-full pointer-events-none ${dotGridOpacityClass}`}
        style={dotGridStyle}
      />
    </>
  );
};
