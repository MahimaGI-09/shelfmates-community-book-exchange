import { useEffect, useRef, useState } from "react";

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_night;
uniform float u_top;
uniform sampler2D u_text;
uniform vec3 u_rip[8];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float caustic(vec2 uv, float t) {
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  float a = u_res.x / u_res.y;
  float t = u_time;
  vec2 p = vec2(v_uv.x * a, v_uv.y);

  // Surface slope: slow swell plus the rings left by the pointer
  vec2 d = vec2(0.0);
  d += 0.0045 * vec2(
    sin(p.y * 9.0 + t * 1.3) + sin((p.x + p.y) * 6.0 - t),
    cos(p.x * 8.0 - t * 1.1) + sin((p.x - p.y) * 7.0 + t * 0.8)
  );
  for (int k = 0; k < 8; k++) {
    vec3 r = u_rip[k];
    float age = t - r.z;
    if (age > 0.0 && age < 3.5) {
      vec2 rp = vec2(r.x * a, r.y);
      vec2 dv = p - rp;
      float dist = length(dv) + 0.0001;
      float front = dist - age * 0.32;
      float w = sin(front * 46.0) * exp(-front * front * 90.0) * exp(-age * 1.15);
      d += (dv / dist) * w * 0.022;
    }
  }

  vec2 q = p + d;
  float m = 0.085;
  // The top wall is deep enough for the logo bar to sit clear of the tiles
  float mt = max(m, u_top);
  vec2 c = vec2(a * 0.5, 0.5 + (m - mt) * 0.5);
  float edge = sdBox(q - c, vec2(a * 0.5 - m, 0.5 - (m + mt) * 0.5), 0.02);
  float floorMask = smoothstep(0.004, -0.004, edge);

  // Tiled floor
  float s = 0.082;
  vec2 cell = floor(q / s);
  vec2 g = fract(q / s);
  float tile = smoothstep(0.0, 0.05, g.x) * smoothstep(1.0, 0.95, g.x) *
               smoothstep(0.0, 0.05, g.y) * smoothstep(1.0, 0.95, g.y);
  float tone = hash(cell);
  vec3 tileCol = mix(vec3(0.07, 0.50, 0.92), vec3(0.13, 0.62, 0.98), tone);
  vec3 grout = vec3(0.34, 0.76, 1.0);
  vec3 floorCol = mix(grout, tileCol, tile);

  // Walls fall away from the rim
  float depth = clamp(edge / m, 0.0, 1.0);
  vec3 wallCol = mix(vec3(0.03, 0.33, 0.74), vec3(0.09, 0.52, 0.90), depth);

  vec3 col = mix(wallCol, floorCol, floorMask);

  // Mosaic lettering on the floor
  vec2 tuv = vec2(q.x / a, q.y + (mt - m) * 0.5);
  vec4 tx = texture2D(u_text, tuv);
  vec3 ink = mix(vec3(0.02, 0.11, 0.50), vec3(0.05, 0.20, 0.66), tx.r);
  col = mix(col, ink, tx.a * floorMask * 0.94);

  // Light dancing through the water
  float ca = caustic(q * 1.35, t * 0.55);
  float cb = caustic(q * 0.8 + 3.7, t * 0.4);
  col += vec3(0.50, 0.82, 1.0) * (ca * 0.55 + cb * 0.3) * mix(0.45, 1.0, floorMask);

  // Glints on the surface
  vec3 nrm = normalize(vec3(-d * 55.0, 1.0));
  float spec = pow(max(dot(nrm, normalize(vec3(0.35, 0.45, 0.82))), 0.0), 60.0);
  col += vec3(1.0) * spec * 0.28;

  // Soft shade under the rim
  float rimShade = smoothstep(0.0, 0.05, min(min(p.x, a - p.x), min(p.y, 1.0 - p.y)));
  col *= mix(0.72, 1.0, rimShade);

  // Night swim
  vec3 night = col * vec3(0.28, 0.42, 0.72) + vec3(0.0, 0.03, 0.08) + vec3(0.25, 0.6, 1.0) * ca * 0.25;
  col = mix(col, night, u_night);

  gl_FragColor = vec4(col, 1.0);
}`;

/** Height in CSS pixels kept free of tiles at the top, where the logo and switch sit. */
const TOP_BAR = 92;

type Props = {
  /** Lines of the heading, spelled out in tiles on the pool floor. */
  lines: string[];
  /** The same heading broken for narrow, tall pools. */
  stacked: string[];
  night: boolean;
  onReady?: () => void;
};

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Draws the heading as small square tiles, the way a pool floor mosaic is laid. */
function drawMosaic(lines: string[], width: number, height: number): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  const cellPx = Math.max(4, Math.round(width / 210));
  const cols = Math.ceil(width / cellPx);
  const rows = Math.ceil(height / cellPx);
  const small = document.createElement("canvas");
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  if (!sctx) return out;

  const family = '"Funnel Display", system-ui, sans-serif';
  let size = rows * (lines.length > 1 ? 0.24 : 0.3);
  sctx.font = `700 ${size}px ${family}`;
  const widest = Math.max(...lines.map((line) => sctx.measureText(line).width));
  const room = cols * (lines.length > 1 ? 0.54 : 0.74);
  if (widest > room) size *= room / widest;
  sctx.font = `700 ${size}px ${family}`;
  sctx.textAlign = "center";
  sctx.textBaseline = "middle";
  sctx.fillStyle = "#fff";
  const lineHeight = size * 1.12;
  const top = rows * 0.47 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    sctx.fillText(line, cols / 2, top + index * lineHeight);
  });

  const pixels = sctx.getImageData(0, 0, cols, rows).data;
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const alpha = pixels[(y * cols + x) * 4 + 3] ?? 0;
      const roll = random();
      if (alpha < 90) continue;
      if (alpha < 170 && roll > 0.55) continue;
      const shade = Math.round(roll * 255);
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 1)`;
      ctx.fillRect(x * cellPx + 0.5, y * cellPx + 0.5, cellPx - 1, cellPx - 1);
    }
  }
  return out;
}

export function PoolCanvas({ lines, stacked, night, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nightRef = useRef(night);
  const readyRef = useRef(onReady);
  const [failed, setFailed] = useState(false);
  const linesKey = [...lines, "|", ...stacked].join("\n");

  useEffect(() => {
    nightRef.current = night;
  }, [night]);
  useEffect(() => {
    readyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) {
      setFailed(true);
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFailed(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uNight = gl.getUniformLocation(program, "u_night");
    const uTop = gl.getUniformLocation(program, "u_top");
    const uRip = gl.getUniformLocation(program, "u_rip[0]");
    gl.uniform1i(gl.getUniformLocation(program, "u_text"), 0);

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const ripples = new Float32Array(24).fill(-100);
    let ripIndex = 0;
    const start = performance.now();
    const now = () => (performance.now() - start) / 1000;
    const addRipple = (x: number, y: number) => {
      ripples[ripIndex * 3] = x;
      ripples[ripIndex * 3 + 1] = y;
      ripples[ripIndex * 3 + 2] = now();
      ripIndex = (ripIndex + 1) % 8;
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let nightLevel = nightRef.current ? 1 : 0;
    let frame = 0;
    let visible = true;
    let disposed = false;

    const draw = () => {
      const target = nightRef.current ? 1 : 0;
      nightLevel += (target - nightLevel) * (reduced ? 1 : 0.06);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduced ? 2.4 : now());
      gl.uniform1f(uNight, nightLevel);
      gl.uniform1f(uTop, TOP_BAR / Math.max(1, canvas.clientHeight));
      gl.uniform3fv(uRip, ripples);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const loop = () => {
      if (disposed) return;
      draw();
      if (!reduced && visible) frame = requestAnimationFrame(loop);
    };

    const paintText = () => {
      const isTall = canvas.clientWidth / Math.max(1, canvas.clientHeight) < 1.5;
      const text = isTall ? stacked : lines;
      const width = Math.min(1600, Math.max(480, canvas.clientWidth * 1.5));
      const height = Math.round((width * canvas.clientHeight) / Math.max(1, canvas.clientWidth));
      const mosaic = drawMosaic(text, Math.round(width), Math.max(1, height));
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mosaic);
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      paintText();
      if (reduced || !visible) draw();
    };
    resize();
    paintText();

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = entry?.isIntersecting ?? true;
      if (visible && !wasVisible && !reduced) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(loop);
      }
    });
    seen.observe(canvas);

    // The heading font may land after the first paint
    void document.fonts.load('700 48px "Funnel Display"').then(() => {
      if (disposed) return;
      paintText();
      if (reduced) draw();
    });

    let last = { x: -1, y: -1, at: 0 };
    const point = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) / rect.width,
        y: 1 - (event.clientY - rect.top) / rect.height,
      };
    };
    const onMove = (event: PointerEvent) => {
      if (reduced) return;
      const { x, y } = point(event);
      const moved = Math.hypot(x - last.x, y - last.y);
      const stamp = performance.now();
      if (moved > 0.035 && stamp - last.at > 110) {
        addRipple(x, y);
        last = { x, y, at: stamp };
      }
    };
    const onDown = (event: PointerEvent) => {
      if (reduced) return;
      const { x, y } = point(event);
      addRipple(x, y);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);

    // A first drop so the water is already moving when the page opens
    addRipple(0.5, 0.55);
    loop();
    readyRef.current?.();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey]);

  if (failed) return <div aria-hidden className="pool-fallback absolute inset-0" />;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute inset-0 h-full w-full touch-pan-y cursor-crosshair"
    />
  );
}
