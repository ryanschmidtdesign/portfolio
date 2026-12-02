/**
 * Ryan Schmidt Portfolio: "Desk Scene" Editorial Stillness WebGL Runtime
 * Zero-dependency WebGL renderer (no Three.js) with tight-cropped 2x Retina sprites,
 * unified thoracic breathing, interactive snoozing cat, mobile 2D fast path, and idle GPU gating.
 *
 * Architecture:
 * - Master Studio Coordinate Space (1480 x 1180):
 *   - Monitor screen, coffee mug rim, and cat overlays synced via CSS custom properties.
 * - Static background pass (#desk-bg-canvas, z-index: 1):
 *   Renders `assets/desk-scene/scene-bg.webp?v=157` (2220x1770 1.5x master).
 *   On mobile (<1024px), composites character layers directly in 2D (no WebGL overhead).
 * - Live HTML monitor layer (#desk-monitor-screen, z-index: 2):
 *   Dynamically synced via `--mon-left`, `--mon-top`, `--mon-width`, `--mon-height`.
 * - Dynamic WebGL foreground pass (#desk-char-canvas, z-index: 3, desktop >=1024px):
 *   1. `neckBed` (`ryan-neck-bed.webp?v=157`, 320x168, premultiplied alpha)
 *   2. `head` (`ryan-head.webp?v=157`, cleaned silhouette + studio desk-lamp lighting match)
 *   3. `chinShadow` (soft elliptical contact AO)
 *   4. `body` (`ryan-body.webp?v=157`, 766x848, subtle thoracic breathing + warm desk-lamp rim)
 */

const ASSET_V = '157';
const SCENE_W = 1480;
const SCENE_H = 1180;

// Exact inner monitor screen rectangle in 1480x1180 master space
const MON_RECT = { x: 517, y: 507, w: 445, h: 177 };

// Exact coffee mug opening center in 1480x1180 master space
const MUG_POS = { x: 1003.5, y: 708 };

// Exact napping tuxedo cat position on left desk surface
const CAT_POS = { x: 375, y: 742 };

// Tight-cropped master bounds (1480x1180 space, matching 2x cropped WebPs)
const NECK_BOUNDS = { x0: 696, y0: 562, x1: 856, y1: 646 };
const BODY_BOUNDS = { x0: 585, y0: 594, x1: 968, y1: 1018 };
const HEAD_BOUNDS = { x0: 656, y0: 428, x1: 884, y1: 660 };
const CHIN_BOUNDS = { x0: 704, y0: 604, x1: 742, y1: 626 };

// Anatomical pivots in master space
const NECK_BASE_PIVOT = { x: 754, y: 626 };
const HEAD_ATLAS_PIVOT = { x: 754, y: 584 };
const BODY_PIVOT = { x: 760, y: 840 };
const CHIN_PIVOT = { x: 722, y: 615 };

const FOV_DEG = 24;
const CAM_Z = 4.2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function isPow2(v) {
  return (v & (v - 1)) === 0 && v > 0;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img), () => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = reject;
    img.src = src;
  });
}

function makeChinShadowCanvas() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(48, 32);
  ctx.scale(1.45, 0.72);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  g.addColorStop(0.0, 'rgba(68, 42, 24, 0.36)');
  g.addColorStop(0.5, 'rgba(74, 46, 28, 0.14)');
  g.addColorStop(1.0, 'rgba(74, 46, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return c;
}

// =========================================================================
// Minimal 4x4 Column-Major Matrix Math
// =========================================================================
function mat4Mul(a, b, out = new Float32Array(16)) {
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4PerspectiveView(fovDeg, aspect, near, far, camZ) {
  const f = 1.0 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1.0 / (near - far);
  const proj = new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
  const view = new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, -camZ, 1
  ]);
  return mat4Mul(proj, view);
}

function mat4Translate(tx, ty, tz) {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    tx, ty, tz, 1
  ]);
}

// =========================================================================
// Shaders (Premultiplied Studio Plane + Studio-Matched Editorial Head)
// =========================================================================
const BASIC_VS = `
  attribute vec3 aPos;
  attribute vec2 aUv;
  attribute float aBreathMask;
  uniform mat4 uMvp;
  uniform float uBreathLift;
  varying vec2 vUv;
  void main() {
    vUv = aUv;
    vec3 p = aPos;
    p.y += aBreathMask * uBreathLift;
    gl_Position = uMvp * vec4(p, 1.0);
  }
`;

const BASIC_FS = `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uRimStrength;
  uniform float uLampWarmth;
  uniform vec3 uBounceColor;
  varying vec2 vUv;
  void main() {
    vec4 col = texture2D(uMap, vUv) * uOpacity;
    if (col.a < 0.002) discard;
    if (uRimStrength > 0.001) {
      vec3 straight = col.rgb / col.a;
      // Subtle right-side warm desk-lamp rim light + dynamic monitor bounce on upper shoulders
      float rightRim = smoothstep(0.56, 0.96, vUv.x) * smoothstep(0.18, 0.78, vUv.y);
      float monBounce = smoothstep(0.32, 0.72, vUv.x) * smoothstep(0.42, 0.92, vUv.y) * 0.42;
      vec3 lampTint = vec3(1.0, 0.86, 0.68) * (rightRim * uRimStrength * uLampWarmth);
      vec3 bounceTint = uBounceColor * (monBounce * uRimStrength);
      straight = clamp(straight + (lampTint + bounceTint) * (1.0 - straight), 0.0, 1.0);
      col.rgb = straight * col.a;
    }
    gl_FragColor = col;
  }
`;

const HEAD_FS = `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uLampWarmth;
  uniform vec3 uBounceColor;
  varying vec2 vUv;
  void main() {
    vec4 col = texture2D(uMap, vUv);
    if (col.a < 0.004) discard;
    vec3 rgb = col.rgb / col.a;
    // Match studio directional lighting: subtle cool-left falloff, warm right desk-lamp rim, dynamic monitor bounce
    float leftFalloff = smoothstep(0.62, 0.12, vUv.x) * 0.045;
    rgb *= (1.0 - leftFalloff);
    float headLampRim = smoothstep(0.60, 0.96, vUv.x) * smoothstep(0.20, 0.82, vUv.y) * 0.036 * uLampWarmth;
    float headMonBounce = smoothstep(0.28, 0.72, vUv.x) * smoothstep(0.10, 0.55, vUv.y) * 0.022;
    vec3 studioWarmth = vec3(1.0, 0.86, 0.68) * headLampRim + uBounceColor * headMonBounce;
    rgb = clamp(rgb + studioWarmth * (1.0 - rgb), 0.0, 1.0);
    gl_FragColor = vec4(rgb * col.a, col.a);
  }
`;

function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(sh) || 'Shader compile failed';
    gl.deleteShader(sh);
    throw new Error(err);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const err = gl.getProgramInfoLog(prog) || 'Program link failed';
    gl.deleteProgram(prog);
    throw new Error(err);
  }
  return prog;
}

function buildGridData(bounds, cols, rows, pivot, optionsGrid = {}) {
  const { x0, y0, x1, y1 } = bounds;
  const vertCount = (cols + 1) * (rows + 1);
  const baseSX = new Float32Array(vertCount);
  const baseSY = new Float32Array(vertCount);
  const breathMask = new Float32Array(vertCount);
  const uvs = new Float32Array(vertCount * 2);
  const positions = new Float32Array(vertCount * 3);

  let vi = 0;
  for (let r = 0; r <= rows; r++) {
    const v = 1 - r / rows;
    const sy = y0 + (1 - v) * (y1 - y0);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const sx = x0 + u * (x1 - x0);
      baseSX[vi] = sx;
      baseSY[vi] = sy;
      uvs[vi * 2] = u;
      uvs[vi * 2 + 1] = v;

      if (optionsGrid.isTorso) {
        // Upper shoulders/collar lift gently with breathing; lower chair/desk stays 100% locked
        breathMask[vi] = smoothstep(860, 620, sy);
      } else if (optionsGrid.fullBreath) {
        breathMask[vi] = 1.0;
      }
      vi++;
    }
  }

  const indices = new Uint16Array(cols * rows * 6);
  let ii = 0;
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices[ii++] = a;
      indices[ii++] = d;
      indices[ii++] = b;
      indices[ii++] = b;
      indices[ii++] = d;
      indices[ii++] = e;
    }
  }

  return {
    bounds,
    pivot,
    vertCount,
    baseSX,
    baseSY,
    breathMask,
    uvs,
    positions,
    indices,
    posBuf: null,
    uvBuf: null,
    breathBuf: null,
    idxBuf: null
  };
}

export function initDeskScene3D(options = {}) {
  const container = document.getElementById('desk-scene');
  const bgCanvas = document.getElementById('desk-bg-canvas');
  let charCanvas = document.getElementById('desk-char-canvas');
  if (!container || !bgCanvas || !charCanvas) return null;

  const bgCtx = bgCanvas.getContext('2d');
  let charCtx2D = null;
  const catCanvas = document.getElementById('desk-cat-layer');
  const catCtx = catCanvas ? catCanvas.getContext('2d') : null;

  let destroyed = false;
  let viewW = 974;
  let viewH = 900;
  let drawX = 0;
  let drawY = 0;
  let drawW = 974;
  let drawH = 900;

  let bgImage = null;
  let catImage = null;
  let neckBedImg = null;
  let bodyImg = null;
  let headRestImg = null;

  let stage1Ready = false;

  // WebGL state (lazily created on desktop >= 1024px)
  let gl = null;
  let isWebGL2 = false;
  let anisoExt = null;
  let maxAniso = 1;
  let basicProg = null;
  let headProg = null;
  let basicLoc = null;
  let headLoc = null;
  let webglFailed = false;
  let webglDirty = true;

  const textures = {
    neckBed: null,
    body: null,
    chinShadow: null,
    rest: null
  };

  const neckBedGrid = buildGridData(NECK_BOUNDS, 4, 4, NECK_BASE_PIVOT, { fullBreath: true });
  const bodyGrid = buildGridData(BODY_BOUNDS, 16, 16, BODY_PIVOT, { isTorso: true });
  const headGrid = buildGridData(HEAD_BOUNDS, 4, 4, HEAD_ATLAS_PIVOT, { fullBreath: true });
  const chinShadowGrid = buildGridData(CHIN_BOUNDS, 2, 2, CHIN_PIVOT, { fullBreath: true });
  const allGrids = [neckBedGrid, bodyGrid, headGrid, chinShadowGrid];

  let projView = mat4PerspectiveView(FOV_DEG, 1, 0.1, 30, CAM_Z);
  let neckPosW = { wx: 0, wy: 0 };
  let atlasPosW = { wx: 0, wy: 0 };
  let bodyPosW = { wx: 0, wy: 0 };
  let chinRestPos = { wx: 0, wy: 0 };

  function sceneToWorld(sx, sy) {
    const px = drawX + (sx / SCENE_W) * drawW;
    const py = drawY + (sy / SCENE_H) * drawH;
    const frustumH = 2 * CAM_Z * Math.tan((FOV_DEG * Math.PI) / 360);
    const frustumW = frustumH * (viewW / Math.max(1, viewH));
    return {
      wx: (px / Math.max(1, viewW) - 0.5) * frustumW,
      wy: (0.5 - py / Math.max(1, viewH)) * frustumH
    };
  }

  function uploadImageTexture(source, { premultiply, mipmap, aniso }) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, Boolean(premultiply));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    const w = source.naturalWidth || source.width || 0;
    const h = source.naturalHeight || source.height || 0;
    const canMipmap = mipmap && (isWebGL2 || (isPow2(w) && isPow2(h)));

    if (canMipmap) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    if (aniso && anisoExt && maxAniso > 1) {
      gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    }
    return tex;
  }

  function initGridBuffers(grid) {
    grid.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, grid.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.positions, gl.DYNAMIC_DRAW);

    grid.uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, grid.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.uvs, gl.STATIC_DRAW);

    grid.breathBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, grid.breathBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.breathMask, gl.STATIC_DRAW);

    grid.idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, grid.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid.indices, gl.STATIC_DRAW);
  }

  function ensureWebGL() {
    if (gl) return true;
    if (webglFailed) return false;

    // If mobile 2D context was previously acquired, replace canvas cleanly before creating WebGL
    if (charCtx2D) {
      const fresh = charCanvas.cloneNode(false);
      charCanvas.removeEventListener('webglcontextlost', onContextLost);
      charCanvas.parentNode.replaceChild(fresh, charCanvas);
      charCanvas = fresh;
      charCanvas.addEventListener('webglcontextlost', onContextLost);
      charCtx2D = null;
    }

    const ctxAttrs = {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: 'default'
    };

    try {
      gl = charCanvas.getContext('webgl2', ctxAttrs);
      if (gl) {
        isWebGL2 = true;
      } else {
        gl = charCanvas.getContext('webgl', ctxAttrs) || charCanvas.getContext('experimental-webgl', ctxAttrs);
        isWebGL2 = false;
      }
      if (!gl) throw new Error('WebGL unavailable');

      anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (anisoExt) {
        const hwMax = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4;
        maxAniso = Math.min(16, hwMax);
      }

      basicProg = createProgram(gl, BASIC_VS, BASIC_FS);
      basicLoc = {
        aPos: gl.getAttribLocation(basicProg, 'aPos'),
        aUv: gl.getAttribLocation(basicProg, 'aUv'),
        aBreathMask: gl.getAttribLocation(basicProg, 'aBreathMask'),
        uMvp: gl.getUniformLocation(basicProg, 'uMvp'),
        uMap: gl.getUniformLocation(basicProg, 'uMap'),
        uOpacity: gl.getUniformLocation(basicProg, 'uOpacity'),
        uBreathLift: gl.getUniformLocation(basicProg, 'uBreathLift'),
        uRimStrength: gl.getUniformLocation(basicProg, 'uRimStrength'),
        uLampWarmth: gl.getUniformLocation(basicProg, 'uLampWarmth'),
        uBounceColor: gl.getUniformLocation(basicProg, 'uBounceColor')
      };

      headProg = createProgram(gl, BASIC_VS, HEAD_FS);
      headLoc = {
        aPos: gl.getAttribLocation(headProg, 'aPos'),
        aUv: gl.getAttribLocation(headProg, 'aUv'),
        aBreathMask: gl.getAttribLocation(headProg, 'aBreathMask'),
        uMvp: gl.getUniformLocation(headProg, 'uMvp'),
        uBreathLift: gl.getUniformLocation(headProg, 'uBreathLift'),
        uLampWarmth: gl.getUniformLocation(headProg, 'uLampWarmth'),
        uBounceColor: gl.getUniformLocation(headProg, 'uBounceColor'),
        uMap: gl.getUniformLocation(headProg, 'uMap')
      };

      allGrids.forEach(initGridBuffers);
      textures.chinShadow = uploadImageTexture(makeChinShadowCanvas(), {
        premultiply: true,
        mipmap: false,
        aniso: false
      });

      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);

      if (stage1Ready) {
        uploadStage1Textures();
      }
      return true;
    } catch (_) {
      gl = null;
      webglFailed = true;
      if (typeof options.onFallback === 'function') options.onFallback();
      return false;
    }
  }

  function uploadStage1Textures() {
    if (!gl || !stage1Ready) return;
    if (!textures.neckBed && neckBedImg) {
      textures.neckBed = uploadImageTexture(neckBedImg, { premultiply: true, mipmap: true, aniso: true });
    }
    if (!textures.body && bodyImg) {
      textures.body = uploadImageTexture(bodyImg, { premultiply: true, mipmap: true, aniso: true });
    }
    if (!textures.rest && headRestImg) {
      textures.rest = uploadImageTexture(headRestImg, { premultiply: true, mipmap: true, aniso: true });
    }
    webglDirty = true;
  }

  const onContextLost = (e) => {
    e.preventDefault();
    gl = null;
    webglFailed = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (typeof options.onFallback === 'function') options.onFallback();
  };
  charCanvas.addEventListener('webglcontextlost', onContextLost);

  // =========================================================================
  // 2. GEOMETRY POSITIONING, 2D BACKGROUND / MOBILE COMPOSITE & OVERLAY SYNC
  // =========================================================================
  let neckMvp = null;
  let headMvp = null;
  let chinMvp = null;
  let bodyMvp = null;

  function syncRigGeometry() {
    if (!gl) return;
    neckPosW = sceneToWorld(NECK_BASE_PIVOT.x, NECK_BASE_PIVOT.y);
    atlasPosW = sceneToWorld(HEAD_ATLAS_PIVOT.x, HEAD_ATLAS_PIVOT.y);
    bodyPosW = sceneToWorld(BODY_PIVOT.x, BODY_PIVOT.y);
    chinRestPos = sceneToWorld(CHIN_PIVOT.x, CHIN_PIVOT.y);

    neckMvp = mat4Mul(projView, mat4Translate(neckPosW.wx, neckPosW.wy, 0.0));
    headMvp = mat4Mul(projView, mat4Translate(atlasPosW.wx, atlasPosW.wy, 0.002));
    chinMvp = mat4Mul(projView, mat4Translate(chinRestPos.wx, chinRestPos.wy, 0.004));
    bodyMvp = mat4Mul(projView, mat4Translate(bodyPosW.wx, bodyPosW.wy, 0.005));

    const updateGridVerts = (grid, pivW) => {
      const pos = grid.positions;
      for (let i = 0; i < grid.vertCount; i++) {
        const w = sceneToWorld(grid.baseSX[i], grid.baseSY[i]);
        pos[i * 3] = w.wx - pivW.wx;
        pos[i * 3 + 1] = w.wy - pivW.wy;
        pos[i * 3 + 2] = 0.0;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, grid.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    };

    updateGridVerts(neckBedGrid, neckPosW);
    updateGridVerts(headGrid, atlasPosW);
    updateGridVerts(chinShadowGrid, chinRestPos);
    updateGridVerts(bodyGrid, bodyPosW);
    webglDirty = true;
  }

  function drawCroppedLayer2D(ctx, img, bounds, dpr) {
    if (!ctx || !img) return;
    const dx = (drawX + (bounds.x0 / SCENE_W) * drawW) * dpr;
    const dy = (drawY + (bounds.y0 / SCENE_H) * drawH) * dpr;
    const dw = ((bounds.x1 - bounds.x0) / SCENE_W) * drawW * dpr;
    const dh = ((bounds.y1 - bounds.y0) / SCENE_H) * drawH * dpr;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function renderBackgroundPlate() {
    if (!bgCtx) return;
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    if (!bgImage) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgCtx.imageSmoothingEnabled = true;
    bgCtx.imageSmoothingQuality = 'high';
    bgCtx.drawImage(bgImage, drawX * dpr, drawY * dpr, drawW * dpr, drawH * dpr);
  }

  function renderMobileCharacter2D() {
    if (gl || !stage1Ready) return;
    if (!charCtx2D) {
      charCtx2D = charCanvas.getContext('2d');
    }
    if (!charCtx2D) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    charCtx2D.clearRect(0, 0, charCanvas.width, charCanvas.height);
    charCtx2D.imageSmoothingEnabled = true;
    charCtx2D.imageSmoothingQuality = 'high';
    drawCroppedLayer2D(charCtx2D, neckBedImg, NECK_BOUNDS, dpr);
    drawCroppedLayer2D(charCtx2D, headRestImg, HEAD_BOUNDS, dpr);
    drawCroppedLayer2D(charCtx2D, bodyImg, BODY_BOUNDS, dpr);
  }

  function bindGridAttribs(grid, loc) {
    gl.bindBuffer(gl.ARRAY_BUFFER, grid.posBuf);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, grid.uvBuf);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0);

    if (loc.aBreathMask >= 0 && grid.breathBuf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, grid.breathBuf);
      gl.enableVertexAttribArray(loc.aBreathMask);
      gl.vertexAttribPointer(loc.aBreathMask, 1, gl.FLOAT, false, 0, 0);
    }

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, grid.idxBuf);
  }

  // Dynamic studio lighting synced to time-of-day & hovered case study monitor tint
  const MONITOR_BOUNCE_PALETTES = {
    rest: [0.96, 0.92, 0.86],
    0: [0.98, 0.84, 0.74], // Dashboards terracotta
    1: [0.84, 0.90, 0.96], // Member Portal slate
    2: [0.84, 0.94, 0.86], // Inventory sage
    3: [0.97, 0.86, 0.78]  // Portfolio warm clay
  };
  let targetBounce = MONITOR_BOUNCE_PALETTES.rest;
  const currentBounce = [0.96, 0.92, 0.86];

  function getLampWarmth() {
    const tod = container.getAttribute('data-time-of-day');
    if (tod === 'morning') return 0.72;
    if (tod === 'evening') return 1.38;
    return 1.0;
  }

  function drawBasicMesh(grid, tex, mvp, opacity, breathLift = 0.0, rimStrength = 0.0) {
    if (!tex || !mvp) return;
    gl.useProgram(basicProg);
    gl.uniformMatrix4fv(basicLoc.uMvp, false, mvp);
    gl.uniform1f(basicLoc.uOpacity, opacity);
    gl.uniform1f(basicLoc.uBreathLift, breathLift);
    gl.uniform1f(basicLoc.uRimStrength, rimStrength);
    gl.uniform1f(basicLoc.uLampWarmth, getLampWarmth());
    gl.uniform3fv(basicLoc.uBounceColor, currentBounce);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(basicLoc.uMap, 0);
    bindGridAttribs(grid, basicLoc);
    gl.drawElements(gl.TRIANGLES, grid.indices.length, gl.UNSIGNED_SHORT, 0);
  }

  function drawHeadMesh(mvp, breathLift) {
    if (!textures.rest || !mvp) return;
    gl.useProgram(headProg);
    gl.uniformMatrix4fv(headLoc.uMvp, false, mvp);
    gl.uniform1f(headLoc.uBreathLift, breathLift);
    gl.uniform1f(headLoc.uLampWarmth, getLampWarmth());
    gl.uniform3fv(headLoc.uBounceColor, currentBounce);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures.rest);
    gl.uniform1i(headLoc.uMap, 0);
    bindGridAttribs(headGrid, headLoc);
    gl.drawElements(gl.TRIANGLES, headGrid.indices.length, gl.UNSIGNED_SHORT, 0);
  }

  function renderWebGL() {
    if (!gl || !stage1Ready) return;
    gl.viewport(0, 0, charCanvas.width, charCanvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Layer 1: neck bed
    drawBasicMesh(neckBedGrid, textures.neckBed, neckMvp, 1.0, headBreathLift, 0.025);

    // Layer 2: calm studio-matched head (0.78x amplitude, 140ms organic phase lag)
    drawHeadMesh(headMvp, headBreathLift);

    // Layer 3: soft chin contact AO subtly modulated by breath
    const chinOpacity = 0.42 - (headBreathLift / 0.0022) * 0.035;
    drawBasicMesh(chinShadowGrid, textures.chinShadow, chinMvp, chinOpacity, headBreathLift, 0.0);

    // Layer 4: upper shoulders/collar lift gently with breathing; chair & desk stay locked
    drawBasicMesh(bodyGrid, textures.body, bodyMvp, 1.0, currentBreathLift, 0.04);

    webglDirty = false;
  }

  function syncOverlaysAndResize() {
    if (destroyed) return;
    const rect = container.getBoundingClientRect();
    viewW = Math.max(320, Math.round(rect.width));
    viewH = Math.max(260, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    bgCanvas.width = viewW * dpr;
    bgCanvas.height = viewH * dpr;

    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) {
      if (ensureWebGL()) {
        charCanvas.width = viewW * dpr;
        charCanvas.height = viewH * dpr;
        projView = mat4PerspectiveView(FOV_DEG, viewW / viewH, 0.1, 30, CAM_Z);
      }
    } else {
      charCanvas.width = viewW * dpr;
      charCanvas.height = viewH * dpr;
      if (gl) {
        projView = mat4PerspectiveView(FOV_DEG, viewW / viewH, 0.1, 30, CAM_Z);
      }
    }

    const DESK_WIDTH_IN_SCENE = 936;
    const targetDeskW = Math.min(720, Math.max(280, viewW - 24));
    const scale = targetDeskW / DESK_WIDTH_IN_SCENE;
    drawW = SCENE_W * scale;
    drawH = SCENE_H * scale;
    drawX = (viewW - drawW) * 0.5;
    drawY = isDesktop ? viewH - drawH + 130 : Math.max(0, viewH - drawH);

    container.style.setProperty('--stage-left', `${((drawX / viewW) * 100).toFixed(4)}%`);
    container.style.setProperty('--stage-top', `${((drawY / viewH) * 100).toFixed(4)}%`);
    container.style.setProperty('--stage-width', `${((drawW / viewW) * 100).toFixed(4)}%`);
    container.style.setProperty('--stage-height', `${((drawH / viewH) * 100).toFixed(4)}%`);

    container.style.setProperty('--mon-left', `${((MON_RECT.x / SCENE_W) * 100).toFixed(4)}%`);
    container.style.setProperty('--mon-top', `${((MON_RECT.y / SCENE_H) * 100).toFixed(4)}%`);
    container.style.setProperty('--mon-width', `${((MON_RECT.w / SCENE_W) * 100).toFixed(4)}%`);
    container.style.setProperty('--mon-height', `${((MON_RECT.h / SCENE_H) * 100).toFixed(4)}%`);

    container.style.setProperty('--mug-left', `${((MUG_POS.x / SCENE_W) * 100).toFixed(4)}%`);
    container.style.setProperty('--mug-top', `${((MUG_POS.y / SCENE_H) * 100).toFixed(4)}%`);

    container.style.setProperty('--cat-left', `${((CAT_POS.x / SCENE_W) * 100).toFixed(4)}%`);
    container.style.setProperty('--cat-top', `${((CAT_POS.y / SCENE_H) * 100).toFixed(4)}%`);

    const omnibarEl = document.querySelector('.home-omnibar-section');
    if (omnibarEl) {
      const obRect = omnibarEl.getBoundingClientRect();
      if (obRect.height > 0) {
        const floorCenterY = (obRect.top + obRect.bottom) * 0.5;
        document.documentElement.style.setProperty('--floor-center-y', `${floorCenterY.toFixed(1)}px`);
      }
    }

    renderBackgroundPlate();
    if (gl) {
      syncRigGeometry();
      applyAmbientAtTime(performance.now());
      renderWebGL();
    } else {
      renderMobileCharacter2D();
      renderCatFrame(performance.now());
    }

    if (typeof options.onMonitorSync === 'function') {
      options.onMonitorSync();
    }
  }

  // =========================================================================
  // 3. CALM AMBIENT BREATHING + INTERACTIVE CAT + IDLE GPU GATING
  // =========================================================================
  let currentBreathLift = 0.0;
  let headBreathLift = 0.0;
  let isPaused = false;
  let prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;

  function breathWaveAt(tMs) {
    const c = ((tMs % 4800) + 4800) % 4800 / 4800;
    return c < 0.4
      ? 0.5 - 0.5 * Math.cos((Math.PI * c) / 0.4)
      : 0.5 + 0.5 * Math.cos((Math.PI * (c - 0.4)) / 0.6);
  }

  function applyAmbientAtTime(now) {
    // Smoothly lerp dynamic monitor bounce color toward active card accent
    for (let i = 0; i < 3; i++) {
      const diff = targetBounce[i] - currentBounce[i];
      if (Math.abs(diff) > 0.001) {
        currentBounce[i] += diff * 0.14;
        webglDirty = true;
      } else if (currentBounce[i] !== targetBounce[i]) {
        currentBounce[i] = targetBounce[i];
        webglDirty = true;
      }
    }

    if (prefersReducedMotion || window.innerWidth < 1024) {
      if (currentBreathLift !== 0 || headBreathLift !== 0) {
        currentBreathLift = 0.0;
        headBreathLift = 0.0;
        webglDirty = true;
      }
    } else {
      // Gentle ~4.8s asymmetric thoracic breathing cycle (head lags 140ms at 0.78x amplitude)
      const nextBreathLift = breathWaveAt(now) * 0.0022;
      const nextHeadLift = breathWaveAt(now - 140) * 0.0022 * 0.78;
      if (Math.abs(nextBreathLift - currentBreathLift) > 1e-6 || Math.abs(nextHeadLift - headBreathLift) > 1e-6) {
        currentBreathLift = nextBreathLift;
        headBreathLift = nextHeadLift;
        webglDirty = true;
      }
    }

    renderCatFrame(now);
  }

  // Interactive Cat Hover (ear flick) & Click (2s gentle half-wake head lift)
  let catHoverFlickAt = -10000;
  let catWakeStartAt = -10000;

  const onCatPointerEnter = () => {
    if (prefersReducedMotion || isPaused) return;
    catHoverFlickAt = performance.now();
    ensureRunning();
  };
  const onCatClick = () => {
    if (prefersReducedMotion || isPaused) return;
    catWakeStartAt = performance.now();
    catHoverFlickAt = performance.now();
    ensureRunning();
  };

  if (catCanvas) {
    catCanvas.addEventListener('pointerenter', onCatPointerEnter);
    catCanvas.addEventListener('click', onCatClick);
  }

  // Natural snoozing ribcage breathing (~4.3s) + ear twitch (~9.6s) + interactive wake on 1:1 cropped 436x200 cat sprite
  function renderCatFrame(now) {
    if (!catCanvas || !catCtx || !catImage) return;
    const CW = catCanvas.width;
    const CH = catCanvas.height;
    const BASE_PAW_Y = 152;

    catCtx.clearRect(0, 0, CW, CH);
    catCtx.imageSmoothingEnabled = true;
    catCtx.imageSmoothingQuality = 'high';

    if (prefersReducedMotion || isPaused) {
      catCtx.drawImage(catImage, 0, 0, CW, CH, 0, 0, CW, CH);
      return;
    }

    const cycle = (now % 4300) / 4300;
    const breathe = cycle < 0.38
      ? 0.5 - 0.5 * Math.cos((Math.PI * cycle) / 0.38)
      : 0.5 + 0.5 * Math.cos((Math.PI * (cycle - 0.38)) / 0.62);

    const earCycle = (now % 9600) / 320;
    let earFlick = earCycle < 1.0 ? Math.sin(earCycle * Math.PI * 2) * (1.0 - earCycle) * 6.5 : 0;

    // Interactive hover ear twitch (340ms)
    const hoverElapsed = (now - catHoverFlickAt) / 340;
    if (hoverElapsed >= 0 && hoverElapsed < 1.0) {
      earFlick += Math.sin(hoverElapsed * Math.PI * 2) * (1.0 - hoverElapsed) * 9.0;
    }

    // Interactive click gentle 2s half-wake head lift before settling back
    let wakeLift = 0;
    const wakeElapsed = (now - catWakeStartAt) / 2000;
    if (wakeElapsed >= 0 && wakeElapsed < 1.0) {
      wakeLift = Math.sin(wakeElapsed * Math.PI) * 11.5;
    }

    // 1. Pinned resting lower body & paws (zero lift off shadow)
    catCtx.drawImage(catImage, 0, BASE_PAW_Y, CW, CH - BASE_PAW_Y, 0, BASE_PAW_Y, CW, CH - BASE_PAW_Y);

    // 2. Smooth 4px vertical strips for ribcage rise/fall + ear twitch + wake lift
    for (let dx = 0; dx < CW; dx += 4) {
      const sw = Math.min(4, CW - dx);
      const sx = 334 + (dx + sw * 0.5) * 0.5;
      const ribDist = (sx - 418) / 48;
      const ribW = Math.exp(-(ribDist * ribDist));
      const earDist = (sx - 533) / 11;
      const earW = Math.exp(-(earDist * earDist));
      const headDist = (sx - 522) / 36;
      const headW = Math.exp(-(headDist * headDist));
      const lift = breathe * 8.5 * ribW + earFlick * earW + wakeLift * headW;
      catCtx.drawImage(catImage, dx, 0, sw, BASE_PAW_Y, dx, -lift, sw, BASE_PAW_Y + lift);
    }
  }

  let lastIdleFrameAt = 0;

  function isCatInteractive(now) {
    return (now - catHoverFlickAt) < 380 || (now - catWakeStartAt) < 2100;
  }

  function tick(now) {
    if (isPaused || destroyed) {
      rafId = null;
      return;
    }

    // Throttle idle-only ambient breathing/cat frames to ~28fps; jump immediately to 60/120fps on cat interaction
    if (isCatInteractive(now) || (now - lastIdleFrameAt) >= 36) {
      lastIdleFrameAt = now;
      applyAmbientAtTime(now);
      if (webglDirty) {
        renderWebGL();
      }
    }

    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function ensureRunning() {
    if (isPaused || destroyed) return;
    if (prefersReducedMotion) {
      applyAmbientAtTime(performance.now());
      if (webglDirty) renderWebGL();
      return;
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // Dynamic monitor-bounce tint synced to active hovered case study card
  function setCardTarget(cardKey) {
    const key = Object.prototype.hasOwnProperty.call(MONITOR_BOUNCE_PALETTES, cardKey)
      ? cardKey
      : 'rest';
    targetBounce = MONITOR_BOUNCE_PALETTES[key];
    webglDirty = true;
    ensureRunning();
  }
  function setAmbientGaze() {}

  function setPaused(paused) {
    isPaused = Boolean(paused);
    if (isPaused && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!isPaused) {
      ensureRunning();
    }
  }

  function setReducedMotion(reduced) {
    prefersReducedMotion = Boolean(reduced);
    if (prefersReducedMotion && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    webglDirty = true;
    applyAmbientAtTime(performance.now());
    renderWebGL();
    if (!prefersReducedMotion) ensureRunning();
  }

  // =========================================================================
  // 4. SINGLE-STAGE FAST LOAD
  // =========================================================================
  syncOverlaysAndResize();

  Promise.all([
    loadImage(`assets/desk-scene/scene-bg.webp?v=${ASSET_V}`),
    loadImage(`assets/desk-scene/tuxedo-cat.webp?v=${ASSET_V}`),
    loadImage(`assets/desk-scene/ryan-neck-bed.webp?v=${ASSET_V}`),
    loadImage(`assets/desk-scene/ryan-body.webp?v=${ASSET_V}`),
    loadImage(`assets/desk-scene/ryan-head.webp?v=${ASSET_V}`)
  ])
    .then(([bg, cat, neck, body, headRest]) => {
      if (destroyed) return;
      bgImage = bg;
      catImage = cat;
      neckBedImg = neck;
      bodyImg = body;
      headRestImg = headRest;
      stage1Ready = true;

      if (window.innerWidth >= 1024 && ensureWebGL()) {
        uploadStage1Textures();
      }

      syncOverlaysAndResize();
      container.classList.add('is-ready');
      ensureRunning();
    })
    .catch(() => {
      if (!destroyed && typeof options.onFallback === 'function') {
        options.onFallback();
      }
    });

  let resizeTimer = null;
  const onResize = () => {
    if (resizeTimer) cancelAnimationFrame(resizeTimer);
    resizeTimer = requestAnimationFrame(syncOverlaysAndResize);
  };
  window.addEventListener('resize', onResize);

  function destroy() {
    destroyed = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (resizeTimer) {
      cancelAnimationFrame(resizeTimer);
      resizeTimer = null;
    }
    window.removeEventListener('resize', onResize);
    charCanvas.removeEventListener('webglcontextlost', onContextLost);
    if (catCanvas) {
      catCanvas.removeEventListener('pointerenter', onCatPointerEnter);
      catCanvas.removeEventListener('click', onCatClick);
    }

    if (gl) {
      Object.values(textures).forEach((tex) => {
        if (tex) gl.deleteTexture(tex);
      });
      allGrids.forEach((g) => {
        if (g.posBuf) gl.deleteBuffer(g.posBuf);
        if (g.uvBuf) gl.deleteBuffer(g.uvBuf);
        if (g.breathBuf) gl.deleteBuffer(g.breathBuf);
        if (g.idxBuf) gl.deleteBuffer(g.idxBuf);
      });
      if (basicProg) gl.deleteProgram(basicProg);
      if (headProg) gl.deleteProgram(headProg);
      gl = null;
    }
  }

  return {
    setCardTarget,
    setAmbientGaze,
    setPaused,
    setReducedMotion,
    syncOverlaysAndResize,
    destroy
  };
}
