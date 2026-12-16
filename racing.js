/* ============================================================
   DuoBang 多帮 · 3D 地平线驾驶（赛车）
   源: index.html 第 14750-17953 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== DuoBang 3D 地平线驾驶 ==================== */
(function () {
  'use strict';
  const T = window.THREE;
  const wrap = document.getElementById('game3d-wrap');
  const cvs  = document.getElementById('duobangGameCanvas');
  if (!T || !wrap || !cvs) return;

  /* ---------- 渲染器 / 场景 / 相机 ---------- */
  const renderer = new T.WebGLRenderer({ canvas: cvs, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new T.Scene();
  scene.fog = new T.Fog(0xf0d3a6, 240, 820);

  const camera = new T.PerspectiveCamera(62, 1, 0.1, 3000);
  camera.position.set(0, 5, 12);
  const camLook = new T.Vector3(0, 1, -8);

  const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

  /* ---------- 漫画风辅助 ---------- */
  function makeToonGradientMap() {
    const colors = new Uint8Array([80, 80, 80, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
    const texture = new T.DataTexture(colors, 3, 1, T.RGBAFormat);
    texture.needsUpdate = true;
    return texture;
  }
  const toonGradient = makeToonGradientMap();

  function toToonMaterial(standardMat) {
    return new T.MeshToonMaterial({
      color: standardMat.color ? standardMat.color.clone() : 0xffffff,
      gradientMap: toonGradient,
      map: standardMat.map || null,
      emissive: standardMat.emissive ? standardMat.emissive.clone() : 0x000000,
      emissiveIntensity: standardMat.emissiveIntensity !== undefined ? standardMat.emissiveIntensity : 1,
      transparent: !!standardMat.transparent,
      opacity: standardMat.opacity !== undefined ? standardMat.opacity : 1
    });
  }

  function addOutline(mesh, color = 0x000000, thickness = 0.04) {
    const outlineMat = new T.MeshBasicMaterial({
      color: color, side: T.BackSide, depthWrite: false
    });
    const outline = new T.Mesh(mesh.geometry, outlineMat);
    outline.scale.multiplyScalar(1 + thickness);
    outline.userData.isOutline = true;
    mesh.add(outline);
    return outline;
  }

  /* ---------- 天空 ---------- */
  scene.add(new T.Mesh(
    new T.SphereGeometry(1800, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: {
        cTop:    { value: new T.Color(0x2f6cb5) },
        cMid:    { value: new T.Color(0x9ec8e8) },
        cBottom: { value: new T.Color(0xf7d9a8) }
      },
      vertexShader: `
        varying vec3 vP;
        void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vP; uniform vec3 cTop, cMid, cBottom;
        void main(){
          float h = clamp(normalize(vP).y, -1.0, 1.0);
          vec3 col = mix(cBottom, cMid, smoothstep(-0.02, 0.28, h));
          col = mix(col, cTop, smoothstep(0.25, 0.95, h));
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  ));

  scene.add(new T.HemisphereLight(0xcfe4ff, 0x6a7440, 1.05));
  const sun = new T.DirectionalLight(0xfff0cf, 2.1);
  sun.position.set(180, 220, 120);
  scene.add(sun);
  scene.add(new T.AmbientLight(0xffffff, 0.18));

  /* ---------- 闭环赛道：Catmull-Rom 环线 ---------- */
  const TRACK_HALF = 8.5;          // 赛道半宽（米）
  const TRACK_ROAD_LIFT = 0.05;    // 路面比曲线中心略高，避免和地形打架
  const TRACK_SHOULDER = 4.0;      // 路肩宽度
  const TRACK_FLAT = 0.45;         // 赛道走廊地形压低量

  // 9 个控制点：横向形成不规则环线，Y 轴制造连续上下坡
  const TRACK_POINTS = [
    new T.Vector3( -30,  2.0, -210),
    new T.Vector3( 115,  6.5, -195),
    new T.Vector3( 215, 17.0,  -90),
    new T.Vector3( 205, 12.0,   40),
    new T.Vector3( 105,  3.0,  155),
    new T.Vector3( -35, 10.0,  205),
    new T.Vector3(-175, 19.0,  140),
    new T.Vector3(-235,  9.0,    5),
    new T.Vector3(-185,  2.5, -135)
  ];
  const trackCurve = new T.CatmullRomCurve3(TRACK_POINTS, true, 'centripetal', 0.5);
  trackCurve.arcLengthDivisions = 2400;
  const TRACK_SEGMENTS = 1200;
  const trackSamples = [];

  for (let i = 0; i < TRACK_SEGMENTS; i++) {
    const u = i / TRACK_SEGMENTS;
    const p = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u).normalize();
    const side = new T.Vector3(-tan.z, 0, tan.x);
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0); else side.normalize();
    trackSamples.push({ p, tan, side });
  }

  // 每个采样点的累计弧长，用于路面纹理连续铺贴
  let _trackAcc = 0;
  for (let i = 0; i < TRACK_SEGMENTS; i++) {
    const a = trackSamples[i].p;
    const b = trackSamples[(i + 1) % TRACK_SEGMENTS].p;
    trackSamples[i].s = _trackAcc;
    _trackAcc += Math.sqrt(
      (b.x - a.x) * (b.x - a.x) +
      (b.y - a.y) * (b.y - a.y) +
      (b.z - a.z) * (b.z - a.z)
    );
  }
  const trackTotalLength = _trackAcc;

  // 返回最近赛道中心线：距离、路面高度、切线；step 用于降低地形采样的计算量
  function nearestTrack(x, z, step) {
    step = step || 1;
    let bestD2 = Infinity, bestY = 0, bestTx = 0, bestTy = 0, bestTz = 0, bestI = 0;
    for (let i = 0; i < TRACK_SEGMENTS; i += step) {
      const a = trackSamples[i].p;
      const b = trackSamples[(i + step) % TRACK_SEGMENTS].p;
      const abx = b.x - a.x, abz = b.z - a.z;
      const den = abx * abx + abz * abz;
      let tt = den > 1e-9 ? ((x - a.x) * abx + (z - a.z) * abz) / den : 0;
      if (tt < 0) tt = 0; else if (tt > 1) tt = 1;
      const px = a.x + abx * tt, pz = a.z + abz * tt;
      const dx = x - px, dz = z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestI = i;
        bestY = a.y + (b.y - a.y) * tt;
        bestTx = abx;
        bestTy = b.y - a.y;
        bestTz = abz;
      }
    }
    const len = Math.sqrt(bestTx * bestTx + bestTy * bestTy + bestTz * bestTz) || 1;
    return {
      dist: Math.sqrt(bestD2),
      y: bestY,
      index: bestI,
      tan: new T.Vector3(bestTx / len, bestTy / len, bestTz / len)
    };
  }

  /* ---------- 地形 ---------- */
  function baseTerrainHeight(x, z) {
    return Math.sin(x * 0.021) * Math.cos(z * 0.017) * 3.0
         + Math.sin(x * 0.047 + z * 0.031) * 1.6
         + Math.cos(z * 0.013) * 2.0;
  }

  // 赛道走廊自动压平，外侧 32 米内平滑过渡回自然地形
  function terrainHeightWithInfo(x, z, info) {
    const base = baseTerrainHeight(x, z);
    const inner = TRACK_HALF + 3;
    const outer = TRACK_HALF + 32;
    if (info.dist <= inner) return info.y - TRACK_FLAT;
    if (info.dist >= outer) return base;
    let t = (info.dist - inner) / (outer - inner);
    t = t * t * (3 - 2 * t);
    return (info.y - TRACK_FLAT) * (1 - t) + base * t;
  }

  function terrainHeight(x, z) {
    return terrainHeightWithInfo(x, z, nearestTrack(x, z, 2));
  }

  // 车身实际接触面：赛道内用路面高度，路肩按斜坡平滑下降，路外用自然地形
  function trackSurfaceHeight(x, z, info) {
    if (info.dist <= TRACK_HALF) return info.y + TRACK_ROAD_LIFT;
    if (info.dist <= TRACK_HALF + TRACK_SHOULDER) {
      const t = (info.dist - TRACK_HALF) / TRACK_SHOULDER;
      return info.y + 0.02 - (TRACK_FLAT + 0.02) * t;
    }
    return terrainHeightWithInfo(x, z, info);
  }
  const TERRAIN_SIZE = 1600;
  const terrainGeo = new T.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 140, 140);
  terrainGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new T.Color(0x76883f), cHigh = new T.Color(0xb5b06a), cDirt = new T.Color(0x9c8b62);
    const tmp = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const info = nearestTrack(x, z, 2);
      const y = terrainHeightWithInfo(x, z, info);
      pos.setY(i, y);
      tmp.copy(cLow).lerp(cHigh, T.MathUtils.clamp((y + 4) / 9, 0, 1));
      const dirtT = T.MathUtils.clamp(1 - (info.dist - TRACK_HALF) / 18, 0, 1);
      if (dirtT > 0) tmp.lerp(cDirt, dirtT * 0.85);
      colors[i*3] = tmp.r; colors[i*3+1] = tmp.g; colors[i*3+2] = tmp.b;
    }
    terrainGeo.setAttribute('color', new T.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
  }
  scene.add(new T.Mesh(terrainGeo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 })));

  /* ---------- 赛道：沥青带 / 路肩 / 边线 / 中心虚线 ---------- */
  function makeAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#3d4046'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const v = 44 + (Math.random() * 34 | 0);
      const a = 0.10 + Math.random() * 0.25;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',' + a.toFixed(2) + ')';
      const r = Math.random() < 0.85 ? 1 : 2;
      g.fillRect(Math.random() * 256, Math.random() * 256, r, r);
    }
    g.fillStyle = 'rgba(20,22,26,0.16)';
    g.fillRect(38, 0, 24, 256); g.fillRect(194, 0, 24, 256);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = MAX_ANISO;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function buildTrackStrip(leftOff, rightOff, lift, material) {
    const pos = [], uv = [], idx = [];
    let dist = 0;
    for (let i = 0; i <= TRACK_SEGMENTS; i++) {
      const s = trackSamples[i % TRACK_SEGMENTS];
      if (i > 0) {
        const prev = trackSamples[(i - 1) % TRACK_SEGMENTS];
        dist += prev.p.distanceTo(s.p);
      }
      const lx = s.p.x + s.side.x * leftOff;
      const lz = s.p.z + s.side.z * leftOff;
      const rx = s.p.x + s.side.x * rightOff;
      const rz = s.p.z + s.side.z * rightOff;
      pos.push(lx, s.p.y + lift, lz, rx, s.p.y + lift, rz);
      uv.push(0, dist / 7, 1, dist / 7);
      if (i < TRACK_SEGMENTS) {
        const a = i * 2;
        idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new T.Mesh(geo, material);
  }

  const roadMesh = buildTrackStrip(-TRACK_HALF, TRACK_HALF, TRACK_ROAD_LIFT,
    new T.MeshStandardMaterial({
      map: makeAsphaltTexture(), color: 0xffffff,
      roughness: 0.94, metalness: 0.02, side: T.DoubleSide
    }));
  scene.add(roadMesh);

  const edgeMat = new T.MeshBasicMaterial({
    color: 0xf4ead0, side: T.DoubleSide, transparent: true, opacity: 0.82
  });
  scene.add(buildTrackStrip(-TRACK_HALF + 0.18, -TRACK_HALF + 0.40, 0.075, edgeMat));
  scene.add(buildTrackStrip(TRACK_HALF - 0.40, TRACK_HALF - 0.18, 0.075, edgeMat));

  // 两侧路肩：从路面边缘下降 0.45 米，盖住地形与路面的接缝
  function buildShoulder(sign) {
    const pos = [], uv = [], idx = [];
    let dist = 0;
    for (let i = 0; i <= TRACK_SEGMENTS; i++) {
      const s = trackSamples[i % TRACK_SEGMENTS];
      if (i > 0) {
        const prev = trackSamples[(i - 1) % TRACK_SEGMENTS];
        dist += prev.p.distanceTo(s.p);
      }
      const innerX = s.p.x + s.side.x * sign * TRACK_HALF;
      const innerZ = s.p.z + s.side.z * sign * TRACK_HALF;
      const outerX = s.p.x + s.side.x * sign * (TRACK_HALF + TRACK_SHOULDER);
      const outerZ = s.p.z + s.side.z * sign * (TRACK_HALF + TRACK_SHOULDER);
      pos.push(innerX, s.p.y + 0.02, innerZ, outerX, s.p.y - TRACK_FLAT, outerZ);
      uv.push(0, dist / 5, 1, dist / 5);
      if (i < TRACK_SEGMENTS) {
        const a = i * 2;
        if (sign > 0) idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
        else idx.push(a, a + 3, a + 1, a, a + 2, a + 3);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new T.Mesh(geo, new T.MeshStandardMaterial({
      color: 0x8c7c59, roughness: 1, metalness: 0, side: T.DoubleSide
    }));
  }
  scene.add(buildShoulder(-1));
  scene.add(buildShoulder(1));

  // 中心虚线：InstancedMesh，一次绘制
  {
    const dashGeo = new T.PlaneGeometry(0.26, 3.6);
    const dashMat = new T.MeshBasicMaterial({ color: 0xf6edcf, side: T.DoubleSide });
    const count = Math.max(4, Math.floor(trackTotalLength / 9));
    const dashes = new T.InstancedMesh(dashGeo, dashMat, count);
    const dummy = new T.Object3D();
    const normal = new T.Vector3();
    const m = new T.Matrix4();
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const p = trackCurve.getPointAt(t);
      const tan = trackCurve.getTangentAt(t).normalize();
      const side = new T.Vector3(-tan.z, 0, tan.x);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0); else side.normalize();
      normal.crossVectors(side, tan).normalize();
      m.makeBasis(side, tan, normal);
      dummy.position.copy(p).addScaledVector(normal, 0.085);
      dummy.quaternion.setFromRotationMatrix(m);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashes.setMatrixAt(i, dummy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    scene.add(dashes);
  }

  // 起终点格子线
  {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 32;
    const g = c.getContext('2d');
    for (let x = 0; x < 256; x += 16) {
      for (let y = 0; y < 32; y += 16) {
        g.fillStyle = ((x / 16 + y / 16) % 2 === 0) ? '#f4f0e4' : '#25282c';
        g.fillRect(x, y, 16, 16);
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.anisotropy = MAX_ANISO;
    tex.encoding = T.sRGBEncoding;
    const p = trackSamples[0].p, tan = trackSamples[0].tan, side = trackSamples[0].side;
    const normal = new T.Vector3().crossVectors(side, tan).normalize();
    const m = new T.Matrix4().makeBasis(side, tan, normal);
    const startLine = new T.Mesh(
      new T.PlaneGeometry(TRACK_HALF * 2 - 0.5, 1.8),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })
    );
    startLine.quaternion.setFromRotationMatrix(m);
    startLine.position.copy(p).addScaledVector(normal, 0.09);
    scene.add(startLine);
  }

  /* ---------- 静态障碍物（供碰撞音效与车身反弹使用） ---------- */
  const staticObstacles = [];

  /* ---------- 沿赛道路灯 ---------- */
  {
    const poleGeo = new T.CylinderGeometry(0.075, 0.11, 5.4, 7);
    poleGeo.translate(0, 2.7, 0);
    const poleMat = new T.MeshStandardMaterial({ color: 0x7c8288, metalness: 0.65, roughness: 0.45 });
    const armGeo = new T.BoxGeometry(0.12, 0.12, 2.1);
    const headGeo = new T.BoxGeometry(0.5, 0.18, 0.36);
    const headMat = new T.MeshStandardMaterial({
      color: 0xfff0ba, emissive: 0xffd268, emissiveIntensity: 1.3, roughness: 0.4
    });
    const lampCount = Math.max(6, Math.floor(trackTotalLength / 55));
    for (let i = 0; i < lampCount; i++) {
      const t = (i + 0.5) / lampCount;
      const p = trackCurve.getPointAt(t);
      const tan = trackCurve.getTangentAt(t);
      const side = new T.Vector3(-tan.z, 0, tan.x);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0); else side.normalize();
      const sgn = (i % 2 === 0) ? 1 : -1;
      const g = new T.Group();
      g.position.set(
        p.x + side.x * sgn * (TRACK_HALF + 3.1), 0,
        p.z + side.z * sgn * (TRACK_HALF + 3.1)
      );
      g.position.y = terrainHeight(g.position.x, g.position.z);
      g.rotation.y = Math.atan2(-side.x * sgn, -side.z * sgn);
      g.add(new T.Mesh(poleGeo, poleMat));
      const arm = new T.Mesh(armGeo, poleMat);
      arm.position.set(0, 5.25, 1.05);
      g.add(arm);
      const head = new T.Mesh(headGeo, headMat);
      head.position.set(0, 5.14, 2.1);
      g.add(head);
      scene.add(g);
      staticObstacles.push({ x: g.position.x, z: g.position.z, r: 1.2, kind: 'lamp' });
    }
  }

  /* ---------- 植被 ---------- */
  {
    const N = 300;
    const trunkGeo = new T.CylinderGeometry(0.16, 0.3, 2.6, 5); trunkGeo.translate(0, 1.3, 0);
    const leafGeo  = new T.ConeGeometry(1.75, 5.6, 6);          leafGeo.translate(0, 4.8, 0);
    const trunk = new T.InstancedMesh(trunkGeo,
      new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }), N);
    const leaf = new T.InstancedMesh(leafGeo,
      new T.MeshStandardMaterial({ color: 0x41702f, roughness: 1, flatShading: true }), N);
    const d = new T.Object3D();
    for (let i = 0; i < N; i++) {
      let x = 0, z = 0, info = null, tries = 0;
      do {
        x = (Math.random() - 0.5) * 1400;
        z = (Math.random() - 0.5) * 1400;
        info = nearestTrack(x, z, 3);
        tries++;
      } while (info.dist < TRACK_HALF + 9 && tries < 60);
      d.position.set(x, terrainHeightWithInfo(x, z, info), z);
      d.rotation.y = Math.random() * Math.PI * 2;
      const treeScale = 0.65 + Math.random() * 0.95;
      d.scale.setScalar(treeScale);
      d.updateMatrix();
      staticObstacles.push({ x: x, z: z, r: 0.3 * treeScale + 0.95, kind: 'tree' });
      trunk.setMatrixAt(i, d.matrix);
      leaf.setMatrixAt(i, d.matrix);
    }
    scene.add(trunk, leaf);
  }

  /* ---------- 远山 ---------- */
  {
    const mat = new T.MeshStandardMaterial({ color: 0x8895ab, roughness: 1, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.28;
      const dist = 620 + Math.random() * 160;
      const r = 90 + Math.random() * 130;
      const h = 80 + Math.random() * 130;
      const m = new T.Mesh(new T.ConeGeometry(r, h, 5 + ((Math.random() * 3) | 0), 1), mat);
      m.position.set(Math.cos(ang) * dist, h / 2 - 18, Math.sin(ang) * dist);
      m.rotation.y = Math.random() * Math.PI;
      scene.add(m);
    }
  }

  /* ---------- 车辆 ---------- */
  const carGroup = new T.Group();
  const chassis  = new T.Group();
  carGroup.rotation.order = 'YXZ';   // 先转向，再按赛道坡度俯仰
  carGroup.add(chassis); scene.add(carGroup);

  const matBody  = new T.MeshStandardMaterial({ color: 0xe0452a, metalness: 0.6, roughness: 0.32 });
  const matDark  = new T.MeshStandardMaterial({ color: 0x15181c, metalness: 0.45, roughness: 0.7 });
  const matGlass = new T.MeshStandardMaterial({ color: 0x14232f, metalness: 0.95, roughness: 0.08, transparent: true, opacity: 0.86 });
  const matLight = new T.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffe9b0, emissiveIntensity: 1.6 });
  const matTail  = new T.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1a08, emissiveIntensity: 1.2 });

  /* ---------- 车辆积灰 / 擦车养成 ---------- */
  const BODY_BASE_COLOR = 0xe0452a;        // 车漆原色
  const BODY_DIRT_COLOR = 0x888888;        // 积灰后的灰色
  const DIRT_STORE_KEY  = 'duobang_dirt_level';
  const VISIT_STORE_KEY = 'duobang_last_visit';
  const DIRT_IDLE_HOURS = 6;               // 6 小时内不积灰
  const DIRT_PER_HOUR   = 1 / 36;          // 之后每小时累加的脏污比例（约 42 小时积满）

  let dirtLevel = 0.0;                     // 0 = 一尘不染, 1 = 脏到看不清原色
  let dirtDirty = true;                    // 材质颜色是否需要刷新

  const clamp01 = v => v < 0 ? 0 : (v > 1 ? 1 : v);

  function readStore(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeStore(key, val) {
    try { safeSetItem(key, val); } catch (e) { /* 隐身模式等场景静默忽略 */ }
  }

  // 启动时：按「上次打开时间 → 现在」的间隔累计积灰
  function loadDirtLevel() {
    const savedDirt = parseFloat(readStore(DIRT_STORE_KEY));
    if (isFinite(savedDirt)) dirtLevel = clamp01(savedDirt);

    const last = parseFloat(readStore(VISIT_STORE_KEY));
    const now = Date.now();
    if (isFinite(last) && last > 0 && now > last) {
      const hours = (now - last) / 3600000;
      if (hours > DIRT_IDLE_HOURS) {
        dirtLevel = clamp01(dirtLevel + (hours - DIRT_IDLE_HOURS) * DIRT_PER_HOUR);
      }
    }

    writeStore(DIRT_STORE_KEY, String(dirtLevel));
    writeStore(VISIT_STORE_KEY, String(now));
    dirtDirty = true;
  }

  // 依据 dirtLevel 把车漆向灰色渐变混合
  function refreshDirtVisual() {
    const dirtyColor = new T.Color(BODY_DIRT_COLOR);
    const c = new T.Color(BODY_BASE_COLOR).lerp(dirtyColor, dirtLevel);
    matBody.color.copy(c);
    matBody.roughness = 0.32 + dirtLevel * 0.5;   // 积灰越多越哑光
    dirtDirty = false;
  }

  loadDirtLevel();
  refreshDirtVisual();

  function box(w, h, d, mat, x, y, z) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); chassis.add(m); return m;
  }
  box(1.92, 0.52, 4.40, matBody, 0, 0.60, 0);
  const hoodMesh = box(1.78, 0.26, 1.70, matBody, 0, 0.94, -1.35);   // 引擎盖：缺缸时抖动
  box(1.66, 0.56, 2.00, matBody, 0, 1.06, 0.25);
  box(1.60, 0.46, 0.10, matGlass, 0, 1.14, -0.80);
  box(1.58, 0.42, 0.10, matGlass, 0, 1.14, 1.28);
  box(0.10, 0.40, 1.80, matGlass, -0.84, 1.12, 0.26);
  box(0.10, 0.40, 1.80, matGlass,  0.84, 1.12, 0.26);
  box(1.86, 0.10, 0.40, matDark, 0, 1.32, 1.90);
  box(1.94, 0.22, 0.30, matDark, 0, 0.42, -2.16);
  box(1.94, 0.22, 0.28, matDark, 0, 0.44,  2.16);
  box(0.52, 0.16, 0.10, matLight, -0.60, 0.86, -2.22);
  box(0.52, 0.16, 0.10, matLight,  0.60, 0.86, -2.22);
  box(0.58, 0.14, 0.10, matTail,  -0.58, 0.88,  2.24);
  box(0.58, 0.14, 0.10, matTail,   0.58, 0.88,  2.24);

  const WHEEL_R = 0.36;
  const wheelGeo = new T.CylinderGeometry(WHEEL_R, WHEEL_R, 0.30, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new T.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.85 });
  const rimMat   = new T.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.9, roughness: 0.25 });
  const wheelMeshes = [], frontPivots = [];

  function createWheel(x, z, isFront) {
    const p = new T.Group(); p.position.set(x, WHEEL_R, z);
    const w = new T.Mesh(wheelGeo, wheelMat); p.add(w);
    const rim = new T.Mesh(new T.CylinderGeometry(WHEEL_R * 0.58, WHEEL_R * 0.58, 0.32, 8), rimMat);
    rim.rotation.z = Math.PI / 2; w.add(rim);
    carGroup.add(p); wheelMeshes.push(w);
    if (isFront) frontPivots.push(p);
  }
  createWheel(-0.92, -1.38, true);
  createWheel( 0.92, -1.38, true);
  createWheel(-0.92,  1.38, false);
  createWheel( 0.92,  1.38, false);

  // 软阴影
  {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const sh = new T.Mesh(new T.PlaneGeometry(2.9, 5.4),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.9 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.025; carGroup.add(sh);
  }

  /* ---------- 物理参数 ---------- */
  const MASS = 1400, WHEELBASE = 2.70;
  const GEARS = [3.60, 2.20, 1.50, 1.10, 0.85];
  const FINAL_DRIVE = 3.90, IDLE = 800, MAX_RPM = 7200, MAX_TORQUE = 400;

  /* 创造模式联动：从 duobang_config 读取最高时速（km/h），换算成 m/s 交给物理引擎 */
  const DEFAULT_MAX_SPEED_MS = 55;
  let customMaxSpeed = DEFAULT_MAX_SPEED_MS;
  let configMaxKmh = 0;
  (function readSpeedConfig() {
    try {
      const cfg = JSON.parse(localStorage.getItem('duobang_config') || '{}');
      const kmh = Number(cfg && cfg.maxSpeed);
      if (isFinite(kmh) && kmh >= 20 && kmh <= 400) {
        customMaxSpeed = kmh / 3.6;
        configMaxKmh = Math.round(kmh);
      }
    } catch (err) {
      customMaxSpeed = DEFAULT_MAX_SPEED_MS;
      configMaxKmh = 0;
    }
  })();

  const car = {
    pos: new T.Vector3(0, 0, 0), heading: 0, speed: 0,
    rpm: IDLE, gear: 1, clutch: 1, steer: 0,
    wheelSpin: 0, bodyRoll: 0, bodyPitch: 0,
    slopePitch: 0, offroad: false, offroadDist: 0,
    slip: 0   // 减震损坏时的侧滑角
  };
  let shiftCooldown = 0;

  function torqueAt(rpm) {
    const n = T.MathUtils.clamp((rpm - 900) / 6000, 0, 1);
    return MAX_TORQUE * (0.40 + 2.0 * n - 1.75 * n * n);
  }

  /* ---------- 键盘 ---------- */
  const input = Object.create(null);
  const isTyping = () => {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT');
  };
  const gameActive = () => document.getElementById('gameTab').classList.contains('active');

  window.addEventListener('keydown', e => {
    if (!gameActive() || isTyping()) return;
    input[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  }, { passive: false });

  window.addEventListener('keyup', e => { input[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in input) input[k] = false; });

  /* ---------- 移动端虚拟按键（触屏专用；touchstart/touchend 模拟键盘；多指互不冲突） ---------- */
  (function setupTouchControls() {
    if (!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) return;
    wrap.classList.add('db-touch');
    const ctrl = document.createElement('div');
    ctrl.id = 'dbTouchControls';
    ctrl.setAttribute('aria-label', '虚拟驾驶按键');
    ctrl.innerHTML =
      '<div class="db-tc-cluster db-tc-left">' +
        '<div class="db-tc-btn" data-dbkey="ArrowLeft">⬅️</div>' +
        '<div class="db-tc-btn" data-dbkey="ArrowRight">➡️</div>' +
      '</div>' +
      '<div class="db-tc-cluster db-tc-right">' +
        '<div class="db-tc-btn" data-dbkey="KeyD">🔺</div>' +
        '<div class="db-tc-btn" data-dbkey="KeyS">🔻</div>' +
      '</div>';
    wrap.appendChild(ctrl);
    const style = document.createElement('style');
    style.textContent =
      '#dbTouchControls{position:absolute;left:0;right:0;bottom:10px;z-index:4;display:none;pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;}' +
      '#dbTouchControls .db-tc-cluster{pointer-events:auto;position:absolute;bottom:0;display:flex;gap:14px;}' +
      '#dbTouchControls .db-tc-left{left:14px;}' +
      '#dbTouchControls .db-tc-right{right:14px;}' +
      '#dbTouchControls .db-tc-btn{width:66px;height:66px;border-radius:50%;border:1px solid rgba(255,255,255,0.4);background:rgba(255,255,255,0.2);color:#fff;font-size:26px;line-height:1;display:flex;align-items:center;justify-content:center;touch-action:none;backdrop-filter:blur(3px);box-shadow:0 4px 14px rgba(0,0,0,0.35);transition:background 0.12s ease,transform 0.12s ease;}' +
      '#dbTouchControls .db-tc-btn.db-tc-on{background:rgba(255,255,255,0.42);transform:scale(1.08);}' +
      '@media (max-width:768px){#dbTouchControls{display:block;}}' +
      '#game3d-wrap.db-touch #dbTouchControls{display:block;}';
    document.head.appendChild(style);
    const btnState = Object.create(null); // 每个按键 -> 按住它的触摸点 identifier 集合
    const byKey = Object.create(null);
    const btns = ctrl.querySelectorAll('.db-tc-btn');
    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i];
      const key = btn.getAttribute('data-dbkey');
      btnState[key] = new Set();
      byKey[key] = btn;
      btn.addEventListener('touchstart', e => {
        if (!gameActive() || isTyping()) return;
        e.preventDefault();
        for (let t = 0; t < e.changedTouches.length; t++) btnState[key].add(e.changedTouches[t].identifier);
        input[key] = true;
        btn.classList.add('db-tc-on');
      }, { passive: false });
      const release = e => {
        if (e.cancelable) e.preventDefault();
        for (let t = 0; t < e.changedTouches.length; t++) btnState[key].delete(e.changedTouches[t].identifier);
        if (btnState[key].size === 0) {
          input[key] = false;
          btn.classList.remove('db-tc-on');
        }
      };
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
    }
    // 兜底：即使手指已滑出按钮（或页面切走），抬起时也在捕获阶段清理对应按键
    const sweep = e => {
      for (let t = 0; t < e.changedTouches.length; t++) {
        const id = e.changedTouches[t].identifier;
        for (const key in btnState) {
          if (btnState[key].has(id)) {
            btnState[key].delete(id);
            if (btnState[key].size === 0) {
              input[key] = false;
              byKey[key].classList.remove('db-tc-on');
            }
          }
        }
      }
    };
    document.addEventListener('touchend', sweep, true);
    document.addEventListener('touchcancel', sweep, true);
  })();

  /* ---------- 沉浸式音效（Web Audio 实时合成；仅在用户点击「开始驾驶」后初始化） ---------- */
  const SFX = (() => {
    const MUTE_KEY = 'duobang_audio_muted';
    let ac = null;
    let master = null;
    let noiseBuffer = null;
    let engine = null;
    let brake = null;
    let soundOn = false;
    let muted = false;
    let unavailable = false;
    let muteBtn = null;
    let impactCount = 0;
    let screwCount = 0;
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (err) { muted = false; }

    function makeNoise(ctx, seconds) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }

    function buildEngine() {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 48;
      const sub = ac.createOscillator();
      sub.type = 'triangle';
      sub.frequency.value = 24;
      const subGain = ac.createGain();
      subGain.gain.value = 0.42;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.value = 5.5;
      const gain = ac.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      sub.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      sub.start();
      engine = { osc: osc, sub: sub, filter: filter, gain: gain };
    }

    function buildBrake() {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2400;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3200;
      bp.Q.value = 1.1;
      const gain = ac.createGain();
      gain.gain.value = 0;
      src.connect(hp);
      hp.connect(bp);
      bp.connect(gain);
      gain.connect(master);
      src.start();
      brake = { src: src, hp: hp, bp: bp, gain: gain };
    }

    function init() {
      if (ac || unavailable) return !!ac;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { unavailable = true; return false; }
      try {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(ac.destination);
        noiseBuffer = makeNoise(ac, 1);
        buildEngine();
        buildBrake();
        if (ac.state === 'suspended') ac.resume().catch(() => {});
        updateMuteUi();
        return true;
      } catch (err) {
        unavailable = true;
        ac = null;
        return false;
      }
    }

    function resume() {
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    }

    function setActive(v) {
      soundOn = !!v;
      if (!ac) return;
      const now = ac.currentTime;
      if (!soundOn) {
        engine.gain.gain.setTargetAtTime(0, now, 0.05);
        brake.gain.gain.setTargetAtTime(0, now, 0.04);
      } else {
        resume();
      }
    }

    function update() {
      if (!ac || !engine) return;
      const now = ac.currentTime;
      const live = soundOn && gameActive() && !muted;
      const kmh = Math.abs(car.speed) * 3.6;
      const speedK = Math.min(kmh / 170, 1);
      const racing = race.phase === 'racing';
      const throttleK = (racing && (input['KeyD'] || input['KeyW'] || input['ArrowUp'])) ? 1 : 0;
      const rpmK = Math.min(Math.max(car.rpm, IDLE) / MAX_RPM, 1);
      const pitch = live ? 44 + speedK * 150 + throttleK * 36 + rpmK * 26 : 46;
      engine.osc.frequency.setTargetAtTime(pitch, now, 0.06);
      engine.sub.frequency.setTargetAtTime(pitch * 0.5, now, 0.08);
      engine.filter.frequency.setTargetAtTime(
        live ? (420 + speedK * 1500 + throttleK * 320) : 260, now, 0.07
      );
      const engVol = live ? (0.042 + speedK * 0.05 + throttleK * 0.028 + rpmK * 0.012) : 0;
      engine.gain.gain.setTargetAtTime(engVol, now, 0.1);
      const skid = live && racing && !!input['KeyS'] && kmh > 10;
      const skidVol = skid ? Math.min(0.045 + speedK * 0.08, 0.13) : 0;
      brake.gain.gain.setTargetAtTime(skidVol, now, skid ? 0.035 : 0.08);
      brake.bp.frequency.setTargetAtTime(2800 + speedK * 1500, now, 0.12);
    }

    function impact(strength) {
      if (!ac || muted || !soundOn) return;
      impactCount++;
      const now = ac.currentTime;
      const s = Math.max(0.2, Math.min(1, strength || 0.6));
      const thump = ac.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(52 + 120 * s, now);
      thump.frequency.exponentialRampToValueAtTime(30, now + 0.34);
      const tg = ac.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.exponentialRampToValueAtTime(0.5 * s, now + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.44);
      thump.connect(tg);
      tg.connect(master);
      thump.start(now);
      thump.stop(now + 0.48);

      const burst = ac.createBufferSource();
      burst.buffer = noiseBuffer;
      burst.playbackRate.value = 0.75 + Math.random() * 0.5;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3400, now);
      lp.frequency.exponentialRampToValueAtTime(340, now + 0.32);
      const bg = ac.createGain();
      bg.gain.setValueAtTime(0.4 * s, now);
      bg.gain.exponentialRampToValueAtTime(0.0012, now + 0.4);
      burst.connect(lp);
      lp.connect(bg);
      bg.connect(master);
      burst.start(now);
      burst.stop(now + 0.44);

      const partials = [523, 1187, 1741];
      for (let i = 0; i < partials.length; i++) {
        const tone = ac.createOscillator();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(partials[i] * (0.9 + Math.random() * 0.2), now);
        const gain = ac.createGain();
        const peak = (0.16 - i * 0.035) * s;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26 - i * 0.05);
        tone.connect(gain);
        gain.connect(master);
        tone.start(now);
        tone.stop(now + 0.3);
      }
    }

    function screw(count) {
      if (!ac || muted || !soundOn) return;
      const n = Math.min(Math.max(count || 1, 1), 4);
      screwCount += n;
      for (let i = 0; i < n; i++) {
        const t = ac.currentTime + i * 0.085;
        const click = ac.createBufferSource();
        click.buffer = noiseBuffer;
        click.playbackRate.value = 1.7 + Math.random() * 0.6;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2500 + Math.random() * 1100, t);
        bp.Q.value = 9;
        const cg = ac.createGain();
        cg.gain.setValueAtTime(0.0001, t);
        cg.gain.exponentialRampToValueAtTime(0.17, t + 0.004);
        cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
        click.connect(bp);
        bp.connect(cg);
        cg.connect(master);
        click.start(t);
        click.stop(t + 0.075);

        const ping = ac.createOscillator();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(2000 + Math.random() * 800, t);
        const pg = ac.createGain();
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.exponentialRampToValueAtTime(0.05, t + 0.003);
        pg.gain.exponentialRampToValueAtTime(0.0008, t + 0.1);
        ping.connect(pg);
        pg.connect(master);
        ping.start(t);
        ping.stop(t + 0.12);
      }
    }

    function toggleMute() {
      muted = !muted;
      try { safeSetItem(MUTE_KEY, muted ? '1' : '0'); } catch (err) {}
      if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.55, ac.currentTime, 0.02);
      if (!muted) resume();
      updateMuteUi();
      return muted;
    }

    function updateMuteUi() {
      if (!muteBtn) return;
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.title = muted ? '音效已静音，点击开启' : '音效已开启，点击静音';
      muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    }

    function showUi() {
      if (muteBtn) { muteBtn.style.display = 'flex'; updateMuteUi(); }
    }

    function mountUi() {
      const wrapEl = document.getElementById('game3d-wrap');
      if (!wrapEl) return;
      let btn = document.getElementById('dbMuteBtn');
      if (!btn) {
        btn = document.createElement('button');
        btn.id = 'dbMuteBtn';
        btn.type = 'button';
        btn.style.cssText = 'position:absolute;right:10px;top:10px;z-index:12;width:34px;height:34px;' +
          'border-radius:50%;border:1px solid rgba(255,255,255,.32);background:rgba(16,20,28,.55);' +
          'color:#fff;font-size:15px;line-height:1;padding:0;cursor:pointer;display:none;' +
          'align-items:center;justify-content:center;backdrop-filter:blur(6px);' +
          '-webkit-backdrop-filter:blur(6px);text-shadow:0 2px 8px rgba(0,0,0,.7);' +
          'touch-action:manipulation;pointer-events:auto;';
        btn.addEventListener('click', ev => { ev.stopPropagation(); toggleMute(); });
        wrapEl.appendChild(btn);
      }
      muteBtn = btn;
      updateMuteUi();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setActive(false);
      else if (gameActive()) setActive(true);
    });
    mountUi();

    return {
      init: init,
      resume: resume,
      setActive: setActive,
      update: update,
      impact: impact,
      screw: screw,
      toggleMute: toggleMute,
      showUi: showUi,
      mountUi: mountUi,
      isMuted: () => muted,
      state: () => (ac ? ac.state : 'none'),
      probe: () => ({
        context: ac ? ac.state : 'none',
        engineHz: engine ? +engine.osc.frequency.value.toFixed(2) : null,
        master: master ? +master.gain.value.toFixed(3) : null,
        engineGain: engine ? +engine.gain.gain.value.toFixed(4) : null,
        brakeGain: brake ? +brake.gain.gain.value.toFixed(4) : null,
        impacts: impactCount,
        screws: screwCount,
        muted: muted,
        soundOn: soundOn
      })
    };
  })();

  /* ---------- 静态障碍物碰撞：撞击音效 + 车身反弹 ---------- */
  let collisionCooldownUntil = 0;
  function resolveStaticCollisions() {
    const sp = Math.abs(car.speed);
    if (race.phase !== 'racing' || !car.offroad || sp < 0.8) return;
    const now = performance.now();
    if (now < collisionCooldownUntil) return;
    for (let i = 0; i < staticObstacles.length; i++) {
      const o = staticObstacles[i];
      const dx = car.pos.x - o.x;
      const dz = car.pos.z - o.z;
      const rr = o.r + 0.15;
      if (dx * dx + dz * dz > rr * rr) continue;
      const len = Math.sqrt(dx * dx + dz * dz) || 0.001;
      const nx = dx / len;
      const nz = dz / len;
      car.pos.x = o.x + nx * (rr + 0.02);
      car.pos.z = o.z + nz * (rr + 0.02);
      const fx = -Math.sin(car.heading);
      const fz = -Math.cos(car.heading);
      const headOn = Math.min(1, Math.abs(fx * nx + fz * nz) + 0.2);
      SFX.impact(Math.min(1, 0.22 + sp / 12) * headOn);
      car.speed = -car.speed * (0.12 + 0.16 * headOn);
      if (Math.abs(car.speed) < 0.35) car.speed = 0;
      collisionCooldownUntil = now + 420;
      break;
    }
  }

  /* ---------- 物理更新 ---------- */
  function updatePhysics(dt) {
    /* 纯手动驾驶：只有按住油门键才会加速；松开后仅受阻力自然滑行，绝不自动前进 */
    const throttleKey = !!(input['KeyD'] || input['KeyW'] || input['ArrowUp']);
    const brakeKey    = !!(input['KeyS'] || input['ArrowDown']);
    const throttle = (race.phase === 'racing' && throttleKey) ? 1 : 0;
    const brake    = brakeKey ? 1 : 0;
    const clutchDown = input['KeyA'] ? 1 : 0;
    const steerIn  = (input['ArrowLeft'] ? 1 : 0) - (input['ArrowRight'] ? 1 : 0);

    // 起跑红灯/倒计时（以及未开始/比赛结束）：锁死油门并强制车辆静止，防止提前冲线
    if (race.phase === 'countdown' || race.phase === 'idle' || race.phase === 'finished') car.speed = 0;

    const targetClutch = clutchDown ? 0 : 1;
    const rate = targetClutch < car.clutch ? 14 : 3.4;
    car.clutch += (targetClutch - car.clutch) * Math.min(1, dt * rate);
    car.clutch = T.MathUtils.clamp(car.clutch, 0, 1);

    const gearRatio = GEARS[car.gear - 1];
    const freeRPM   = IDLE + throttle * (MAX_RPM - IDLE);
    const wheelRPM  = (car.speed / (2 * Math.PI * WHEEL_R)) * 60 * gearRatio * FINAL_DRIVE;
    const k = car.clutch;
    const targetRPM = Math.max(IDLE * 0.82, wheelRPM * k + freeRPM * (1 - k));
    car.rpm += (targetRPM - car.rpm) * Math.min(1, dt * (3 + 9 * k));
    car.rpm = T.MathUtils.clamp(car.rpm, 0, MAX_RPM * 1.02);

    shiftCooldown -= dt;
    if (shiftCooldown <= 0 && car.clutch > 0.35) {
      if (car.rpm > 6250 && car.gear < GEARS.length) { car.gear++; shiftCooldown = 0.5; }
      else if (car.rpm < 1750 && car.gear > 1)       { car.gear--; shiftCooldown = 0.5; }
    }

    // 引擎缺缸：有效扭矩减半，并周期性断火造成抽搐性减速
    const engineBad = mech.type === 'engine';
    const misfire = engineBad && Math.sin(performance.now() * 0.023) > 0.55;
    let force = 0;
    if (car.clutch > 0.02) {
      const tq = torqueAt(car.rpm) * throttle * car.clutch * (engineBad ? 0.5 : 1);
      let engineForce = tq * gearRatio * FINAL_DRIVE / WHEEL_R;
      if (misfire) engineForce *= 0.06;   // 断火瞬间几乎不输出
      force += engineForce;
    }
    force -= 0.42 * car.speed * Math.abs(car.speed);
    force -= 16 * car.speed;
    if (misfire && Math.abs(car.speed) > 0.5) force -= Math.sign(car.speed) * 900;   // 缺缸拖拽感
    if (brake > 0) force -= Math.sign(car.speed) * 14000 * brake;

    const prevSpeed = car.speed;
    car.speed += (force / MASS) * dt;
    if (brake > 0 && Math.sign(car.speed) !== Math.sign(prevSpeed) && Math.abs(prevSpeed) > 0.5) car.speed = 0;
    if (Math.abs(car.speed) < 0.04 && throttle === 0) car.speed = 0;

    // 离开赛道：草地/沙地强阻力 + 分级限速（保留低速爬回赛道的能力）
    const trackBefore = nearestTrack(car.pos.x, car.pos.z, 1);
    const off = Math.max(0, trackBefore.dist - TRACK_HALF);
    if (off > 0) {
      // 越靠外限速越低：路肩约 20km/h，深草地约 12km/h
      const offCap = Math.max(3.0, 5.5 - Math.min(off, 20) * 0.125);
      const offBrake = 9 + Math.min(off, 20) * 0.55; // 冲进草地时快速掉速
      if (car.speed > offCap) {
        car.speed = Math.max(offCap, car.speed - offBrake * dt);
      } else if (car.speed < -offCap) {
        car.speed = Math.min(-offCap, car.speed + offBrake * dt);
      }
      if (throttle === 0) {
        const rolling = 2.2 * dt;
        if (Math.abs(car.speed) <= rolling) car.speed = 0;
        else car.speed -= Math.sign(car.speed) * rolling;
      }
    }

    // 创造模式：最高时速硬限幅（配置 maxSpeed 单位 km/h，缺省 55 m/s ≈ 198 km/h）
    if (car.speed > customMaxSpeed) car.speed = customMaxSpeed;
    else if (car.speed < -customMaxSpeed) car.speed = -customMaxSpeed;
    if (RT.active) car.speed = Math.min(car.speed, RT.maxSpeed);

    // 左前轮爆胎：最高速度锁死在 50 km/h
    if (mech.type === 'tire') car.speed = Math.min(car.speed, 50 / 3.6);

    const steerLimit = mech.type === 'suspension' ? 1.2 : 1;   // 减震损坏：转向更松，容易滑
    const maxSteer = 0.55 * T.MathUtils.clamp(1 - Math.abs(car.speed) / Math.max(customMaxSpeed, 12), 0.16, 1) * steerLimit;
    car.steer += (steerIn * maxSteer - car.steer) * Math.min(1, dt * 9);

    let yawRate = (car.speed / WHEELBASE) * Math.tan(car.steer);
    yawRate = T.MathUtils.clamp(yawRate, -1.4, 1.4);
    car.heading += yawRate * dt;

    // 左前轮爆胎：持续向左跑偏，玩家必须一直按右方向键修正
    if (mech.type === 'tire') {
      car.heading += 0.42 * Math.min(Math.abs(car.speed) / 8, 1) * dt;
    }

    // 减震器损坏：抓地力下降，车身向弯外滑移
    const slipTarget = (mech.type === 'suspension' && Math.abs(car.speed) > 2.5)
      ? car.steer * 0.9 * Math.min(Math.abs(car.speed) / 14, 1)
      : 0;
    car.slip += (slipTarget - car.slip) * Math.min(1, dt * 2.4);
    const moveHeading = car.heading - (mech.type === 'suspension' ? car.slip : 0);

    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);
    car.pos.x += -Math.sin(moveHeading) * car.speed * dt;
    car.pos.z += -Math.cos(moveHeading) * car.speed * dt;

    const trackInfo = nearestTrack(car.pos.x, car.pos.z, 1);
    car.offroadDist = trackInfo.dist;
    car.offroad = trackInfo.dist > TRACK_HALF + 0.25;
    car.pos.y = trackSurfaceHeight(car.pos.x, car.pos.z, trackInfo);

    // 公路旅行：不再统计圈数，车辆沿闭合公路一直向前行驶

    // 撞到路边树/灯柱：播放撞击音效并把车弹开
    resolveStaticCollisions();

    // 车身沿赛道坡度俯仰；离开赛道附近后恢复水平
    const tan = trackInfo.tan;
    const tanH = Math.sqrt(tan.x * tan.x + tan.z * tan.z);
    let targetSlope = 0;
    if (trackInfo.dist <= TRACK_HALF + TRACK_SHOULDER && tanH > 0.08) {
      const dir = (tan.x * fx + tan.z * fz) >= 0 ? 1 : -1;
      targetSlope = Math.atan2(tan.y * dir, tanH);
    }
    car.slopePitch += (targetSlope - car.slopePitch) * Math.min(1, dt * 9);

    car.wheelSpin += (car.speed / WHEEL_R) * dt;

    car.bodyRoll  += (-yawRate * Math.abs(car.speed) * 0.014 - car.bodyRoll) * Math.min(1, dt * 7);
    car.bodyPitch += (-(force / MASS) * 0.0055 - car.bodyPitch) * Math.min(1, dt * 7);

    if (car.offroad) {
      car.bodyRoll  += Math.sin(car.wheelSpin * 0.35) * 0.022;
      car.bodyPitch += Math.cos(car.wheelSpin * 0.27) * 0.018;
    }

    /* 公路旅行：累计里程；达到下一段故障里程时强制靠边停车维修 */
    if (RT.active && !RT.paused && !RP.active && !RT.over) {
      RT.distance += Math.abs(car.speed) * dt;
      if (RT.distance > RT.best) {
        RT.best = RT.distance;
        if (RT.distance - RT.lastBestSave > 20) {
          RT.lastBestSave = RT.distance;
          rtWriteBest();
        }
      }
      if (RT.distance >= RT.nextFaultAt) rtBeginFault();
    }
  }

  function updateVisual() {
    carGroup.position.copy(car.pos);
    carGroup.rotation.y = car.heading;
    carGroup.rotation.x = car.slopePitch;
    carGroup.rotation.z = 0;

    // ---- 机械故障视觉：爆胎倾斜 / 减震颠簸 / 缺缸抖动 ----
    const tNow = performance.now() / 1000;
    const speedK = T.MathUtils.clamp(Math.abs(car.speed) / 7, 0, 1);
    let chassisY = 0, extraRoll = 0, extraPitch = 0;
    if (mech.type === 'tire') {
      extraRoll += 0.18;                         // 左前轮塌陷，车身向左严重倾斜
    } else if (mech.type === 'suspension') {
      const bounce = Math.sin(tNow * 20) * 0.11 + Math.sin(tNow * 31 + 1.3) * 0.035;
      chassisY += bounce * (0.35 + 0.65 * speedK);
      extraRoll += Math.sin(tNow * 13) * 0.05 * speedK;
      extraPitch += Math.sin(tNow * 17) * 0.06 * speedK;
    } else if (mech.type === 'engine') {
      extraPitch += Math.sin(tNow * 55) * 0.013;
      extraRoll += Math.sin(tNow * 47) * 0.009;
    }

    chassis.position.y = chassisY;
    chassis.rotation.z = car.bodyRoll + extraRoll;
    chassis.rotation.x = car.bodyPitch + extraPitch;

    // 爆胎：左前轮压扁并随机抖动；修复后恢复原状
    const fl = frontPivots[0];
    if (fl) {
      if (mech.type === 'tire') {
        fl.scale.y = 0.62;
        fl.position.y = WHEEL_R * 0.62;
        fl.position.x = -0.92 + (Math.random() - 0.5) * 0.05;
        fl.rotation.z = (Math.random() - 0.5) * 0.05;
      } else {
        fl.scale.y = 1;
        fl.position.y = WHEEL_R;
        fl.position.x = -0.92;
        fl.rotation.z = 0;
      }
    }

    // 缺缸：引擎盖高频抖动
    if (hoodMesh) {
      if (mech.type === 'engine') {
        hoodMesh.position.y = 0.94 + Math.sin(tNow * 60) * 0.014;
        hoodMesh.rotation.z = Math.sin(tNow * 71) * 0.012;
        hoodMesh.rotation.x = Math.sin(tNow * 53) * 0.01;
      } else {
        hoodMesh.position.y = 0.94;
        hoodMesh.rotation.z = 0;
        hoodMesh.rotation.x = 0;
      }
    }

    for (const w of wheelMeshes) w.rotation.x = -car.wheelSpin;
    for (const p of frontPivots) p.rotation.y = car.steer;
    if (dirtDirty) refreshDirtVisual();   // 积灰状态变化时才刷新车漆颜色
  }

  function updateCamera(dt) {
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);
    const boost = Math.min(Math.abs(car.speed) * 0.06, 2.2);
    const dp = new T.Vector3(car.pos.x - fx * (9.5 + boost), car.pos.y + 4.3, car.pos.z - fz * (9.5 + boost));
    camera.position.lerp(dp, 1 - Math.pow(0.0012, dt));
    const dl = new T.Vector3(car.pos.x + fx * 9, car.pos.y + 1.45, car.pos.z + fz * 9);
    camLook.lerp(dl, 1 - Math.pow(0.0008, dt));
    camera.lookAt(camLook);
    const fov = 62 + Math.min(Math.abs(car.speed) * 0.34, 16);
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
  }

  /* ---------- HUD ---------- */
  const elSpd = document.getElementById('dbSpeed');
  const elBar = document.getElementById('dbRpmBar');
  const elGear = document.getElementById('dbGear');
  const elClutch = document.getElementById('dbClutch');
  const elRpm = document.getElementById('dbRpm');

  // 偏离赛道提示（JS 注入，不改 HUD 结构）
  const elOffroad = document.createElement('div');
  elOffroad.id = 'dbOffroad';
  elOffroad.textContent = '⚠️ 偏离赛道 · 草地减速';
  elOffroad.style.cssText =
    'position:absolute;left:50%;top:18px;transform:translateX(-50%) translateY(-6px);' +
    'opacity:0;transition:opacity .18s ease, transform .18s ease;pointer-events:none;' +
    'font-size:12px;letter-spacing:.5px;color:#ffd7cc;background:rgba(33,20,18,.72);' +
    'border:1px solid rgba(255,120,90,.65);border-radius:999px;padding:6px 14px;' +
    'white-space:nowrap;z-index:5;';
  {
    const hudRoot = document.getElementById('duobangHud');
    if (hudRoot) hudRoot.appendChild(elOffroad);
  }

  /* ---------- 积灰 / 擦车 UI（纯 JS 注入到 #duobangHud，不改 body 结构） ---------- */
  let elCleanText = null, elCleanBtn = null;

  function updateDirtHud() {
    if (!elCleanText) return;
    const pct = Math.round((1 - dirtLevel) * 100);
    elCleanText.textContent = '🚗 清洁度：' + pct + '%';
  }

  (function buildDirtWidget() {
    const hud = document.getElementById('duobangHud');
    if (!hud) return;

    const dirtBox = document.createElement('div');
    dirtBox.style.cssText =
      'position:absolute;right:18px;bottom:114px;display:flex;align-items:center;gap:8px;pointer-events:none;';

    elCleanText = document.createElement('span');
    elCleanText.id = 'dbCleanPct';
    elCleanText.style.cssText =
      'font-size:12px;letter-spacing:.5px;opacity:.95;font-variant-numeric:tabular-nums;';

    elCleanBtn = document.createElement('button');
    elCleanBtn.id = 'dbCleanBtn';
    elCleanBtn.type = 'button';
    elCleanBtn.textContent = '🧽 擦车';
    elCleanBtn.title = '把车擦干净';
    elCleanBtn.style.cssText =
      'pointer-events:auto;cursor:pointer;font:inherit;font-size:12px;line-height:1;color:#fff;' +
      'min-width:78px;text-align:center;background:rgba(255,255,255,.15);' +
      'border:1px solid rgba(255,255,255,.38);border-radius:999px;padding:6px 12px;' +
      'text-shadow:none;transition:background .15s ease;';
    elCleanBtn.addEventListener('mouseenter', () => { elCleanBtn.style.background = 'rgba(255,255,255,.3)'; });
    elCleanBtn.addEventListener('mouseleave', () => { elCleanBtn.style.background = 'rgba(255,255,255,.15)'; });

    elCleanBtn.addEventListener('click', () => {
      dirtLevel = 0;                              // 擦干净
      writeStore(DIRT_STORE_KEY, '0');
      writeStore(VISIT_STORE_KEY, String(Date.now()));
      dirtDirty = true;
      refreshDirtVisual();                        // 立即恢复原色
      updateDirtHud();                            // 立即刷新文字
      elCleanBtn.textContent = '✨ 已擦净';
      setTimeout(() => { elCleanBtn.textContent = '🧽 擦车'; }, 900);
    });

    dirtBox.appendChild(elCleanText);
    dirtBox.appendChild(elCleanBtn);
    hud.appendChild(dirtBox);
    updateDirtHud();
  })();

  function updateHUD() {
    elSpd.textContent = Math.round(Math.abs(car.speed) * 3.6);
    elBar.style.width = (T.MathUtils.clamp(car.rpm / MAX_RPM, 0, 1) * 100).toFixed(1) + '%';
    elGear.textContent = car.gear;
    elRpm.textContent = Math.round(car.rpm);
    if (car.clutch < 0.12)      { elClutch.textContent = '分离';   elClutch.style.color = '#ffd479'; }
    else if (car.clutch < 0.92) { elClutch.textContent = '半联动'; elClutch.style.color = '#ffd479'; }
    else                        { elClutch.textContent = '接合';   elClutch.style.color = '#7de3a1'; }

    if (elOffroad) {
      elOffroad.style.opacity = car.offroad ? '1' : '0';
      elOffroad.style.transform = car.offroad
        ? 'translateX(-50%) translateY(0)'
        : 'translateX(-50%) translateY(-6px)';
    }
    rtUpdateHud();
  }

  /* ==================== 比赛系统：红绿灯 · 圈数 · 计时 · 最佳纪录 ==================== */
  const RACE_TOTAL_LAPS = 3;
  const RACE_COUNTDOWN  = 3;
  const BEST_LAP_KEY    = 'duobang_best_lap';

  // 起点（闭环赛道 0 号采样点）位置、前进方向与朝向
  const startP       = trackSamples[0].p.clone();
  const startTan     = trackSamples[0].tan.clone();
  const startSide    = trackSamples[0].side.clone();
  const startHeading = Math.atan2(-startTan.x, -startTan.z);
  const startGroundY = trackSurfaceHeight(startP.x, startP.z, nearestTrack(startP.x, startP.z, 1));

  function readBestLap() {
    try {
      const v = parseFloat(localStorage.getItem(BEST_LAP_KEY));
      return (isFinite(v) && v > 0) ? v : null;
    } catch (e) { return null; }
  }
  function writeBestLap(ms) {
    try { safeSetItem(BEST_LAP_KEY, String(Math.round(ms))); } catch (e) {}
  }
  function fmtRaceTime(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return '--:--.--';
    const cs = Math.floor(ms / 10) % 100;
    const totalSec = Math.floor(ms / 1000);
    const s = totalSec % 60;
    const m = Math.floor(totalSec / 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  }

  const elLap        = document.getElementById('dbLap');
  const elLapTime    = document.getElementById('dbLapTime');
  const elBestLap    = document.getElementById('dbBestLap');
  const elCountdown  = document.getElementById('dbCountdown');
  const elFinish     = document.getElementById('dbFinish');
  const elFinishInfo = document.getElementById('dbFinishDetail');

  const race = {
    phase: 'idle',        // idle | countdown | racing | finished
    countdown: 0,
    elapsed: 0,           // 本场累计毫秒
    lapStart: 0,          // 本圈开始时的 elapsed
    lastLapTime: 0,
    lap: 1,
    best: readBestLap(),
    leg: 0,               // 本圈已行驶距离，防止原地反复窜线刷圈
    lastIndex: 0,
    light: 'red',
    bestFlash: 0
  };
  let raceGoHide = 0;

  /* ---------- 立体红绿灯（柱子 + 红/黄/绿三个小球） ---------- */
  const trafficLight = new T.Group();
  trafficLight.name = 'dbTrafficLight';
  const tlMetal = new T.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.62, metalness: 0.45 });
  const tlPole = new T.Mesh(new T.CylinderGeometry(0.16, 0.22, 6.2, 12), tlMetal);
  tlPole.position.y = 3.1;
  trafficLight.add(tlPole);
  const tlBase = new T.Mesh(new T.CylinderGeometry(0.58, 0.7, 0.3, 12), tlMetal);
  tlBase.position.y = 0.15;
  trafficLight.add(tlBase);
  const tlBox = new T.Mesh(
    new T.BoxGeometry(1.24, 3.25, 0.92),
    new T.MeshStandardMaterial({ color: 0x191d23, roughness: 0.82, metalness: 0.18 })
  );
  tlBox.position.y = 7.15;
  trafficLight.add(tlBox);

  const tlLampGeo = new T.SphereGeometry(0.37, 20, 14);
  function makeLamp(hex, y) {
    // 信号灯用 Basic 材质 + 关闭色调映射，保证红/黄/绿颜色纯正不发白
    const mat = new T.MeshBasicMaterial({ color: hex, toneMapped: false });
    const mesh = new T.Mesh(tlLampGeo, mat);
    mesh.position.set(0, y, 0.47);
    trafficLight.add(mesh);
    return mat;
  }
  const lampRed    = makeLamp(0x2a1010, 8.08);
  const lampYellow = makeLamp(0x2a2308, 7.15);
  const lampGreen  = makeLamp(0x0a2a14, 6.22);

  {
    // 放在起点线前方右侧，保证起跑时完整入镜
    const lx = startP.x + startSide.x * (TRACK_HALF + 2.0) + startTan.x * 5.5;
    const lz = startP.z + startSide.z * (TRACK_HALF + 2.0) + startTan.z * 5.5;
    trafficLight.position.set(lx, trackSurfaceHeight(lx, lz, nearestTrack(lx, lz, 1)), lz);
    trafficLight.rotation.y = startHeading;
    scene.add(trafficLight);
  }

  let lightPhase = '';
  function setLightPhase(phase) {
    race.light = phase;
    if (phase === lightPhase) return;
    lightPhase = phase;
    lampRed.color.setHex(phase === 'red' ? 0xe00000 : 0x2a1010);
    lampYellow.color.setHex(phase === 'yellow' ? 0xffc400 : 0x1f1a06);
    lampGreen.color.setHex(phase === 'green' ? 0x1fd94f : 0x061a0d);
  }

  /* ---------- 计时 / 计分板 ---------- */
  const hudCache = { lap: '', time: '', best: '' };
  function setCountdown(text, opacity) {
    if (!elCountdown) return;
    if (elCountdown.textContent !== text) elCountdown.textContent = text;
    if (elCountdown.style.opacity !== opacity) elCountdown.style.opacity = opacity;
  }
  function updateRaceHUD(force) {
    const lapText = Math.min(race.lap, RACE_TOTAL_LAPS) + '/' + RACE_TOTAL_LAPS;
    let curMs = 0;
    if (race.phase === 'racing') curMs = race.elapsed - race.lapStart;
    else if (race.phase === 'finished') curMs = race.lastLapTime;
    const timeText = fmtRaceTime(curMs);
    const bestText = race.best == null ? '--:--.--' : fmtRaceTime(race.best);
    if (force || hudCache.lap !== lapText) {
      if (elLap) elLap.textContent = lapText;
      hudCache.lap = lapText;
    }
    if (force || hudCache.time !== timeText) {
      if (elLapTime) elLapTime.textContent = timeText;
      hudCache.time = timeText;
    }
    if (force || hudCache.best !== bestText) {
      if (elBestLap) elBestLap.textContent = bestText;
      hudCache.best = bestText;
    }
  }

  function beginRace() {
    race.phase = 'countdown';
    race.countdown = RACE_COUNTDOWN;
    race.elapsed = 0;
    race.lapStart = 0;
    race.lastLapTime = 0;
    race.lap = 1;
    race.leg = 0;
    race.lastIndex = 0;
    race.bestFlash = 0;
    raceGoHide = 0;
    if (elFinish) elFinish.style.display = 'none';
    if (elBestLap) elBestLap.style.color = '';
    resetFailureState();
    setLightPhase('red');
    setCountdown(String(RACE_COUNTDOWN), '1');
    updateRaceHUD(true);
  }

  function updateRace(dt) {
    if (race.phase === 'countdown') {
      race.countdown -= dt;
      if (race.countdown > 0) {
        setLightPhase(race.countdown <= 1 ? 'yellow' : 'red');
        setCountdown(String(Math.ceil(race.countdown)), '1');
      } else {
        race.phase = 'racing';
        race.elapsed = 0;
        race.lapStart = 0;
        race.leg = 0;
        race.lastIndex = 0;
        raceGoHide = 0.9;
        setLightPhase('green');
        setCountdown('GO!', '1');
      }
    } else if (race.phase === 'racing') {
      race.elapsed += dt * 1000;
      race.leg += Math.abs(car.speed) * dt;
      if (raceGoHide > 0) {
        raceGoHide -= dt;
        if (raceGoHide <= 0) setCountdown('', '0');
      }
    } else if (race.phase === 'finished') {
      if (raceGoHide > 0) {
        raceGoHide -= dt;
        if (raceGoHide <= 0) setCountdown('', '0');
      }
    }
    if (race.bestFlash > 0) {
      race.bestFlash -= dt;
      if (elBestLap) elBestLap.style.color = race.bestFlash > 0 ? '#ffd479' : '';
    }
    updateRaceHUD(false);
  }

  function finishRace() {
    race.phase = 'finished';
    clearFailure('finish');
    // 结束面板优先展示，隐藏过线自动修复等临时提示
    if (elFailToast) { elFailToast.style.opacity = '0'; elFailToast.style.display = 'none'; }
    mech.toastUntil = 0;
    setCountdown('', '0');
    if (elFinishInfo) {
      elFinishInfo.innerHTML =
        '总时间 <b>' + fmtRaceTime(race.elapsed) + '</b><br>' +
        '最佳单圈 <b style="color:#ffd479">' +
        (race.best == null ? '--:--.--' : fmtRaceTime(race.best)) + '</b>';
    }
    if (elFinish) elFinish.style.display = 'flex';
    updateRaceHUD(true);
  }

  function completeLap() {
    autoRepairOnLap(race.lap >= RACE_TOTAL_LAPS);   // 每圈过线自动完全修复（最后一圈静默修复，不遮挡结束面板）
    const lapTime = race.elapsed - race.lapStart;
    race.lastLapTime = lapTime;
    race.lapStart = race.elapsed;
    race.leg = 0;
    if (lapTime > 0 && (race.best == null || lapTime < race.best)) {
      race.best = lapTime;
      writeBestLap(lapTime);
      race.bestFlash = 2.0;
    }
    if (race.lap >= RACE_TOTAL_LAPS) finishRace();
    else race.lap++;
    updateRaceHUD(true);
  }

  // 赛道进度从末端回绕到起点 = 正向穿过终点线；配合行驶距离防止原地反复窜线
  function checkLapProgress(index) {
    if (race.phase !== 'racing') { race.lastIndex = index; return; }
    const prevIndex = race.lastIndex;
    const wrapped = prevIndex > TRACK_SEGMENTS * 0.85 && index < TRACK_SEGMENTS * 0.15;
    race.lastIndex = index;
    if (wrapped && race.leg > trackTotalLength * 0.5) completeLap();

    // 每个特定弯道处各有 50% 概率触发故障（同一条弯道每圈只判定一次）
    for (const corner of FAIL_CORNER_INDICES) {
      if (prevIndex < corner && index >= corner && mech.cornerRolled.indexOf(corner) < 0) {
        mech.cornerRolled.push(corner);
        if (!mech.type && Math.random() < 0.5) triggerFailure(pickFailureType());
      }
    }
  }

  function restartRace() {
    car.pos.set(startP.x, startGroundY, startP.z);
    car.heading = startHeading;
    car.speed = 0;
    car.steer = 0;
    car.rpm = IDLE;
    car.gear = 1;
    car.clutch = 1;
    car.wheelSpin = 0;
    car.bodyRoll = 0;
    car.bodyPitch = 0;
    car.offroad = false;
    car.offroadDist = 0;
    car.slopePitch = Math.atan2(startTan.y, Math.sqrt(startTan.x * startTan.x + startTan.z * startTan.z));
    shiftCooldown = 0;
    updateVisual();
    beginRace();
    startLoop();
  }

  const restartBtn = document.getElementById('dbRestartBtn');
  if (restartBtn) restartBtn.addEventListener('click', rtRestartTrip);

  /* ---------- 随机机械故障系统 ---------- */
  const FAIL_TYPES = {
    tire:       { label: '左前轮爆胎', toast: '⚠️ 左前轮爆胎！' },
    suspension: { label: '减震器损坏', toast: '⚠️ 减震器损坏！' },
    engine:     { label: '引擎缺缸',   toast: '⚠️ 引擎缺缸！' }
  };
  const FAIL_KINDS = ['tire', 'suspension', 'engine'];
  const FAIL_CORNER_INDICES = [0.20, 0.50, 0.80].map(f => Math.round(f * TRACK_SEGMENTS));

  const elVehState = document.getElementById('dbVehState');
  const elRepairHint = document.getElementById('dbRepairHint');
  const elFailToast = document.getElementById('dbFailToast');
  const elFailFlash = document.getElementById('dbFailFlash');

  const mech = {
    type: null,              // null | tire | suspension | engine
    nextRollAt: 0,           // 下一次随机判定的比赛时间（ms）
    cornerRolled: [],        // 本圈已经做过判定的弯道索引
    repairUsedLap: false,    // 本圈是否已用过手动维修
    smokeAcc: 0,
    toastUntil: 0
  };

  function syncVehicleHud() {
    const active = !!mech.type;
    if (elVehState) {
      elVehState.textContent = active ? FAIL_TYPES[mech.type].label : '正常';
      elVehState.style.color = active ? '#ff7b7b' : '#7de3a1';
    }
    if (elRepairHint) {
      if (!active) {
        elRepairHint.style.display = 'none';
        elRepairHint.textContent = '按 R 键紧急维修（每圈限 1 次）';
      } else {
        elRepairHint.style.display = 'block';
        elRepairHint.textContent = mech.repairUsedLap
          ? '本圈紧急维修已用完，请坚持跑完本圈'
          : '按 R 键紧急维修（每圈限 1 次）';
        elRepairHint.style.color = mech.repairUsedLap ? '#ffb36b' : '#ffd479';
      }
    }
  }

  function showFailToast(text, ms, color) {
    if (!elFailToast) return;
    elFailToast.textContent = text;
    elFailToast.style.color = color || '#ffd0d0';
    elFailToast.style.display = 'block';
    elFailToast.style.opacity = '1';
    mech.toastUntil = performance.now() + (ms || 2200);
  }

  function updateFailToast(now) {
    if (!elFailToast || !mech.toastUntil) return;
    const left = mech.toastUntil - now;
    if (left <= 0) {
      elFailToast.style.opacity = '0';
      mech.toastUntil = 0;
    } else {
      elFailToast.style.opacity = String(Math.min(1, left / 320).toFixed(3));
    }
  }

  function updateFailFlash(now) {
    if (!elFailFlash) return;
    if (!mech.type) { elFailFlash.style.opacity = '0'; return; }
    const pulse = 0.34 + 0.4 * Math.abs(Math.sin(now * 0.006));
    elFailFlash.style.opacity = pulse.toFixed(3);
  }

  function pickFailureType() {
    return FAIL_KINDS[Math.floor(Math.random() * FAIL_KINDS.length)];
  }

  // 只允许比赛进行中触发故障；返回是否触发成功
  function triggerFailure(type) {
    if (race.phase !== 'racing') return false;
    if (mech.type) return false;
    if (!FAIL_TYPES[type]) return false;
    mech.type = type;
    // 注意：不重置 repairUsedLap —— 手动维修是「每圈限 1 次」，同一圈内再次故障不能重复维修
    showFailToast(FAIL_TYPES[type].toast, 2600, '#ffb4b4');
    syncVehicleHud();
    updateVisual();
    return true;
  }

  function clearFailure(mode) {
    if (!mech.type) return;
    mech.type = null;
    mech.nextRollAt = race.elapsed + 15000 + Math.random() * 10000;
    syncVehicleHud();
    updateVisual();
    if (mode === 'manual') showFailToast('✅ 紧急维修完成，车辆恢复正常！', 2000, '#9dffb4');
    else if (mode === 'lap') showFailToast('✅ 过线自动修复，车辆恢复正常！', 2000, '#9dffb4');
  }

  function tryRepair() {
    if (race.phase !== 'racing' || !mech.type) return false;
    if (mech.repairUsedLap) {
      showFailToast('⛔ 本圈紧急维修次数已用完，请坚持跑完本圈', 2200, '#ffc46b');
      return false;
    }
    mech.repairUsedLap = true;
    clearFailure('manual');
    SFX.screw(3);   // 扳手拧紧螺丝的「咔哒」金属声
    return true;
  }

  function resetFailureState() {
    mech.type = null;
    mech.repairUsedLap = false;
    mech.cornerRolled = [];
    mech.smokeAcc = 0;
    mech.nextRollAt = 15000 + Math.random() * 10000;
    mech.toastUntil = 0;
    if (elFailToast) { elFailToast.style.opacity = '0'; elFailToast.style.display = 'none'; }
    if (elFailFlash) elFailFlash.style.opacity = '0';
    for (const p of smokePuffs) { p.mesh.visible = false; p.age = p.life; }
    syncVehicleHud();
    updateVisual();
  }

  // 每完成一圈：车辆完全修复，手动维修次数刷新
  function autoRepairOnLap(silent) {
    mech.repairUsedLap = false;
    mech.cornerRolled = [];
    mech.nextRollAt = race.elapsed + 15000 + Math.random() * 10000;
    if (mech.type) {
      clearFailure(silent ? 'finish' : 'lap');
      if (!silent) SFX.screw(1);
    } else syncVehicleHud();
  }

  /* 缺缸黑烟：预分配小球对象池，避免运行时反复创建 */
  const SMOKE_MAX = 28;
  const smokePuffs = [];
  {
    const geo = new T.SphereGeometry(0.16, 8, 6);
    for (let i = 0; i < SMOKE_MAX; i++) {
      const mat = new T.MeshBasicMaterial({
        color: 0x0b0b0b, transparent: true, opacity: 0.62,
        depthWrite: false, toneMapped: false
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      smokePuffs.push({ mesh: mesh, age: 0, life: 0, vy: 0, vx: 0, vz: 0, size: 1 });
    }
  }

  function spawnSmokePuff() {
    const p = smokePuffs.find(q => !q.mesh.visible);
    if (!p) return;
    const h = car.heading;
    const rx = Math.cos(h), rz = -Math.sin(h);   // 车身右侧
    const bx = Math.sin(h), bz = Math.cos(h);    // 车尾方向
    const jitter = (Math.random() - 0.5) * 0.22;
    p.mesh.position.set(
      car.pos.x + bx * 2.2 + rx * 0.55 + jitter,
      car.pos.y + 0.42,
      car.pos.z + bz * 2.2 + rz * 0.55 + jitter
    );
    p.age = 0;
    p.life = 0.9 + Math.random() * 0.5;
    p.vy = 0.9 + Math.random() * 0.6;
    p.vx = (Math.random() - 0.5) * 0.5;
    p.vz = (Math.random() - 0.5) * 0.5;
    p.size = 0.7 + Math.random() * 0.5;
    p.mesh.scale.setScalar(p.size);
    p.mesh.material.opacity = 0.62;
    p.mesh.visible = true;
  }

  function updateExhaustSmoke(dt) {
    if (race.phase === 'racing' && mech.type === 'engine') {
      mech.smokeAcc += dt;
      while (mech.smokeAcc >= 0.055) {
        mech.smokeAcc -= 0.055;
        spawnSmokePuff();
      }
    }
    for (const p of smokePuffs) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.life) { p.mesh.visible = false; continue; }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.position.y += p.vy * dt;
      p.vy += 0.7 * dt;
      const k = p.age / p.life;
      p.mesh.scale.setScalar(p.size * (0.7 + 1.9 * k));
      p.mesh.material.opacity = 0.62 * (1 - k);
    }
  }

  function updateFailure(dt) {
    const now = performance.now();
    updateFailFlash(now);
    updateFailToast(now);
    if (race.phase === 'racing' && !mech.type && race.elapsed >= mech.nextRollAt) {
      mech.nextRollAt = race.elapsed + 15000 + Math.random() * 10000;
      if (Math.random() < 0.5) triggerFailure(pickFailureType());
    }
    updateExhaustSmoke(dt);
  }

  // R 键：比赛中手动紧急维修，每圈限 1 次
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyR' || e.repeat) return;
    if (!gameActive() || isTyping()) return;
    if (race.phase !== 'racing') return;
    tryRepair();
  });

  setLightPhase('red');
  updateRaceHUD(true);
  syncVehicleHud();
  // 测试专用调试钩子：仅在 URL 带 ?db_race_test=1 时暴露，正常游玩不生效
  if (/[?&]db_race_test=1(?:&|$)/.test(location.search)) {
    window.__dbRaceDebug = {
      race: race, car: car, trackSamples: trackSamples,
      TRACK_SEGMENTS: TRACK_SEGMENTS, trackTotalLength: trackTotalLength,
      trafficLight: trafficLight, startP: startP, startTan: startTan,
      startHeading: startHeading, startGroundY: startGroundY,
      fmtRaceTime: fmtRaceTime, updateRaceHUD: updateRaceHUD,
      completeLap: completeLap, beginRace: beginRace, restartRace: restartRace,
      mech: mech, FAIL_TYPES: FAIL_TYPES, FAIL_CORNER_INDICES: FAIL_CORNER_INDICES,
      triggerFailure: triggerFailure, clearFailure: clearFailure,
      tryRepair: tryRepair, resetFailureState: resetFailureState,
      updateFailure: updateFailure, syncVehicleHud: syncVehicleHud,
      hoodMesh: hoodMesh, frontPivots: frontPivots, wheelMeshes: wheelMeshes,
      smokePuffs: smokePuffs, chassis: chassis, carGroup: carGroup,
      sfx: SFX, staticObstacles: staticObstacles,
      get maxSpeedMs() { return customMaxSpeed; },
      get maxSpeedKmh() { return Math.round(customMaxSpeed * 3.6); },
      get configMaxKmh() { return configMaxKmh; }
    };
  }

/* ==================== Road Trip Mechanic · 公路旅行 / 健康度 / 路边 3D 维修 ==================== */
  const TRIP_BEST_KEY = 'duobang_road_trip_best';
  const RT = {
    active: false, paused: false, over: false, started: false,
    distance: 0, best: 0, health: 100, faults: 0, nextFaultAt: 380,
    maxSpeed: 30, lastBestSave: 0, endPending: false
  };
  const RP = {
    active: false, done: false, type: 'tire', stage: 0, time: 0,
    jacked: false, lift: 0, liftTarget: 0,
    bolts: 5, angleAcc: 0, capTurns: 0, wrenchAngle: 0, wheelSpin: 0,
    cooled: false, cooling: 0, dust: false, spareInstalled: false,
    spareAnim: 0, selected: '', dragging: false, lastAngle: null, shake: 0,
    uiDirty: true, toastTimer: 0,
    scene: null, camera: null, raycaster: null, camBase: null,
    carLift: null, wheelGroup: null, boltsGroup: null, boltMeshes: [],
    jack: null, spare: null, spareHit: null, spareStart: new T.Vector3(),
    wrench: null, nozzle: null, toolGroups: {}, toolHit: {}, clickables: [],
    selectRing: null, engineBay: null, engineGroup: null, capMesh: null, steam: null,
    steamMat: null, steamPos: null, sparks: [], dusts: [],
    screen: { x: 0, y: 0, valid: false, radius: 80 }
  };
  let RT_UI = null;
  let rtTripToastTimer = 0;

  const RT_CSS = `
  #dbTripHud{position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:8;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;font-family:'Helvetica Neue',Arial,'PingFang SC',sans-serif;text-shadow:0 2px 12px rgba(0,0,0,.75);width:min(430px,calc(100% - 32px));}
  .db-trip-row{display:flex;gap:8px;align-items:stretch;width:100%;}
  .db-trip-pill{flex:1;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 13px;border-radius:12px;background:rgba(9,16,26,.72);border:1px solid rgba(125,211,252,.28);box-shadow:0 8px 24px rgba(0,0,0,.32);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-size:12px;letter-spacing:.3px;color:#cfe9ff;white-space:nowrap;}
  .db-trip-pill b{font-size:16px;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:.5px;}
  .db-trip-health b{color:#7ff0b0;}
  .db-trip-bar{width:100%;height:5px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;border:1px solid rgba(255,255,255,.08);}
  .db-trip-bar i{display:block;height:100%;width:100%;border-radius:99px;background:linear-gradient(90deg,#34d399,#22d3ee);transition:width .3s ease,background .3s ease;}
  .db-trip-meta{display:flex;align-items:center;justify-content:space-between;width:100%;font-size:10.5px;color:#9fb6cc;letter-spacing:.35px;}
  .db-trip-meta b{color:#e2f3ff;font-variant-numeric:tabular-nums;}
  #dbTripToast{position:absolute;left:50%;top:78px;transform:translate(-50%,-6px);padding:7px 15px;border-radius:999px;background:rgba(8,22,36,.9);border:1px solid rgba(125,211,252,.5);color:#e7f7ff;font-size:11.5px;white-space:nowrap;opacity:0;transition:opacity .2s ease,transform .2s ease;pointer-events:none;z-index:9;}
  #dbTripToast.is-on{opacity:1;transform:translate(-50%,0);}
  .db-trip-hide{display:none!important;}
  #gameTab.db-repairing #duobangHud > *:not(#dbTripHud):not(#dbRepairOverlay):not(#dbTripEnd){display:none!important;}
  #gameTab.db-playing #duobangHud > div:nth-child(8){display:none!important;}
  #gameTab.db-playing #duobangHud > div:nth-child(7) > div:nth-child(3){display:none!important;}
  .db-roadtrip-repairing .download-float-btn{display:none!important;}
  .db-ro-sel{display:none!important;}
  #dbRepairOverlay{position:absolute;inset:0;z-index:22;display:none;pointer-events:none;font-family:'Helvetica Neue',Arial,'PingFang SC',sans-serif;color:#eaf6ff;text-shadow:0 2px 12px rgba(0,0,0,.8);}
  #dbRepairOverlay.is-on{display:block;}
  .db-ro-vignette{position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,rgba(8,15,24,0) 18%,rgba(4,9,15,.34) 56%,rgba(2,5,9,.78) 100%);}
  .db-ro-top{position:absolute;left:16px;right:16px;top:10px;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;}
  .db-ro-fault{display:flex;flex-direction:column;gap:3px;padding:7px 12px;border-radius:12px;background:rgba(6,14,24,.8);border:1px solid rgba(255,255,255,.16);font-size:15px;font-weight:800;letter-spacing:.4px;}
  .db-ro-step{font-size:10px;font-weight:600;letter-spacing:1px;color:#9ec7e6;}
  .db-ro-hp{padding:7px 12px;border-radius:10px;background:rgba(6,14,24,.8);border:1px solid rgba(255,255,255,.14);font-size:11px;color:#b9d4e8;}
  .db-ro-hp b{font-size:17px;color:#7ff0b0;margin-left:4px;font-variant-numeric:tabular-nums;}
  .db-ro-board{position:absolute;left:16px;top:82px;width:246px;padding:11px 13px 12px;border-radius:14px;background:rgba(7,16,26,.84);border:1px solid rgba(56,189,248,.34);box-shadow:0 12px 34px rgba(0,0,0,.35);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
  .db-ro-board-head{display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:800;letter-spacing:1px;color:#7dd3fc;margin-bottom:7px;}
  .db-ro-teach{font-size:11.5px;line-height:1.65;color:#d7e9f7;}
  .db-ro-bolts{display:flex;align-items:center;gap:5px;margin-top:9px;padding-top:8px;border-top:1px dashed rgba(125,211,252,.22);font-size:10px;color:#9fd6f4;letter-spacing:.4px;}
  .db-ro-bolts i{width:13px;height:13px;border-radius:50%;border:1px solid rgba(125,211,252,.6);background:rgba(125,211,252,.18);}
  .db-ro-bolts i.off{border-color:rgba(255,255,255,.14);background:rgba(255,255,255,.04);}
  .db-ro-steps{position:absolute;right:16px;top:82px;width:206px;padding:10px 11px;border-radius:14px;background:rgba(7,16,26,.8);border:1px solid rgba(255,255,255,.13);box-shadow:0 12px 30px rgba(0,0,0,.3);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
  .db-ro-step-row{display:flex;align-items:flex-start;gap:8px;padding:6px 4px;border-radius:8px;color:#7e95a9;font-size:10.5px;line-height:1.45;}
  .db-ro-step-row b{flex:0 0 16px;height:16px;border-radius:50%;border:1px solid rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:9px;margin-top:1px;}
  .db-ro-step-row em{font-style:normal;color:#7e95a9;}
  .db-ro-step-row.done{color:#8ef0bb;}
  .db-ro-step-row.done b{border-color:#34d399;color:#34d399;background:rgba(52,211,153,.12);}
  .db-ro-step-row.active{color:#eaf6ff;background:rgba(56,189,248,.12);}
  .db-ro-step-row.active b{border-color:#38bdf8;color:#e0f2fe;background:rgba(56,189,248,.24);box-shadow:0 0 0 3px rgba(56,189,248,.1);}
  .db-ro-bottom{position:absolute;left:50%;top:88px;bottom:auto;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;max-width:min(460px,64%);text-align:center;}
  .db-ro-hint{padding:7px 14px;border-radius:999px;background:rgba(7,16,26,.82);border:1px solid rgba(125,211,252,.3);font-size:11px;line-height:1.45;color:#d7ecfa;}
  .db-ro-sel{font-size:10px;color:#93b7cf;letter-spacing:.5px;}
  .db-ro-sel b{color:#67e8f9;}
  #dbRepairToast{position:absolute;left:50%;bottom:118px;transform:translate(-50%,8px);max-width:min(520px,80%);padding:9px 16px;border-radius:12px;background:rgba(10,20,32,.94);border:1px solid rgba(255,190,110,.55);color:#ffe5bd;font-size:11.5px;line-height:1.5;text-align:center;opacity:0;transition:opacity .18s ease,transform .18s ease;pointer-events:none;}
  #dbRepairToast.is-on{opacity:1;transform:translate(-50%,0);}
  #dbRepairSpareBtn,#dbRepairContinue{position:absolute;pointer-events:auto;cursor:pointer;font-family:inherit;font-size:12px;font-weight:800;letter-spacing:.4px;color:#04121d;border:0;border-radius:999px;padding:10px 18px;background:linear-gradient(135deg,#7ff0b0,#38bdf8);box-shadow:0 8px 22px rgba(56,189,248,.3);display:none;}
  #dbRepairSpareBtn{right:18px;bottom:62px;}
  #dbRepairContinue{left:50%;bottom:78px;transform:translateX(-50%);background:linear-gradient(135deg,#7ff0b0,#34d399);}
  #dbRepairContinue:hover,#dbRepairSpareBtn:hover{filter:brightness(1.08);}
  #dbTripEnd{position:absolute;inset:0;z-index:32;display:none;align-items:center;justify-content:center;pointer-events:none;background:radial-gradient(circle at 50% 40%,rgba(4,10,18,.25),rgba(2,5,9,.72) 72%);}
  #dbTripEnd.is-on{display:flex;}
  .db-te-card{pointer-events:auto;width:min(360px,calc(100% - 36px));padding:22px 24px;border-radius:18px;background:linear-gradient(160deg,rgba(13,28,45,.97),rgba(7,14,24,.98));border:1px solid rgba(125,211,252,.3);box-shadow:0 22px 70px rgba(0,0,0,.5);text-align:center;}
  .db-te-icon{font-size:36px;line-height:1;margin-bottom:8px;}
  .db-te-title{font-size:19px;font-weight:900;letter-spacing:.5px;color:#f0faff;}
  .db-te-detail{margin:9px 0 15px;font-size:11.5px;line-height:1.8;color:#a9c4d8;}
  #dbTripRestart{pointer-events:auto;cursor:pointer;font-family:inherit;font-size:12px;font-weight:800;color:#05141f;border:0;border-radius:999px;padding:10px 22px;background:linear-gradient(135deg,#7ff0b0,#38bdf8);box-shadow:0 8px 22px rgba(56,189,248,.3);}
  #dbTripRestart:hover{filter:brightness(1.08);}
  @keyframes dbRoShake{0%,100%{transform:translate(0,0)}15%{transform:translate(-6px,2px)}30%{transform:translate(5px,-3px)}45%{transform:translate(-4px,3px)}60%{transform:translate(4px,-2px)}75%{transform:translate(-2px,1px)}}
  #dbRepairOverlay.db-ro-shake .db-ro-vignette{animation:dbRoShake .55s ease both;}
  @media (max-width:760px){
    .db-ro-board{width:200px;top:66px;padding:9px 10px;}
    .db-ro-steps{width:170px;top:66px;padding:8px;}
    .db-ro-teach{font-size:10.5px;}
    .db-ro-step-row{font-size:9.5px;}
    .db-ro-hint{font-size:10px;}
    .db-trip-pill{font-size:10px;padding:6px 9px;}
    .db-trip-pill b{font-size:14px;}
    #dbRepairToast{bottom:104px;font-size:10.5px;}
  }
  @media (max-width:520px){
    .db-ro-board{width:170px;}
    .db-ro-steps{width:150px;}
    .db-ro-board-head{font-size:9px;}
  }
  `;

  const RT_HTML = `
  <div id="dbTripHud">
    <div class="db-trip-row">
      <div class="db-trip-pill"><span>🛣️ 行驶里程</span><b id="dbTripDistance">0 m</b></div>
      <div class="db-trip-pill db-trip-health"><span>🚗 健康度</span><b id="dbTripHealth">100</b></div>
    </div>
    <div class="db-trip-bar"><i id="dbTripHealthBar"></i></div>
    <div class="db-trip-meta"><span id="dbTripStatus">按「开始公路旅行」出发</span><span>最远 <b id="dbTripBest">0 m</b></span></div>
    <div id="dbTripToast"></div>
  </div>
  <div id="dbRepairOverlay">
    <div class="db-ro-vignette"></div>
    <div class="db-ro-top">
      <div class="db-ro-fault"><span id="dbRepairFault">🛞 左前轮爆胎</span><span class="db-ro-step" id="dbRepairStep">步骤 1 / 4</span></div>
      <div class="db-ro-hp">健康度<b id="dbRepairHealth">100</b></div>
    </div>
    <div class="db-ro-board">
      <div class="db-ro-board-head">🧑‍🏫 随车教练 · 安全第一</div>
      <div class="db-ro-teach" id="dbRepairTeach"></div>
      <div class="db-ro-bolts" id="dbRepairBolts"></div>
    </div>
    <div class="db-ro-steps" id="dbRepairSteps"></div>
    <div class="db-ro-bottom">
      <div class="db-ro-hint" id="dbRoadHint"></div>
      <div class="db-ro-sel" id="dbRepairSelected">未选择工具</div>
    </div>
    <div id="dbRepairToast"></div>
    <button id="dbRepairSpareBtn" type="button">🛞 装上备胎</button>
    <button id="dbRepairContinue" type="button">✅ 继续上路</button>
  </div>
  <div id="dbTripEnd">
    <div class="db-te-card">
      <div class="db-te-icon">🏁</div>
      <div class="db-te-title">本次旅程结束</div>
      <div class="db-te-detail" id="dbTripEndDetail"></div>
      <button id="dbTripRestart" type="button">🔄 再出发</button>
    </div>
  </div>
  `;

  function rtReadBest() {
    try {
      const v = parseFloat(localStorage.getItem(TRIP_BEST_KEY));
      return (isFinite(v) && v > 0) ? v : 0;
    } catch (e) { return 0; }
  }
  function rtWriteBest() {
    try {
      if (window.safeSetItem) window.safeSetItem(TRIP_BEST_KEY, String(Math.round(Math.max(RT.best, RT.distance))));
      else localStorage.setItem(TRIP_BEST_KEY, String(Math.round(Math.max(RT.best, RT.distance))));
    } catch (e) {}
  }
  function rtFmt(m) {
    if (!isFinite(m) || m < 0) m = 0;
    return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km';
  }

  function rtInitUI() {
    if (document.getElementById('dbTripHud')) {
      if (RT_UI) return;
      const old = document.getElementById('dbTripHud');
      if (old) old.parentNode.removeChild(old);
    }
    if (!document.getElementById('dbRoadTripStyle')) {
      const st = document.createElement('style');
      st.id = 'dbRoadTripStyle';
      st.textContent = RT_CSS;
      document.head.appendChild(st);
    }
    const hud = document.getElementById('duobangHud');
    if (!hud) return;
    hud.insertAdjacentHTML('beforeend', RT_HTML);
    const q = id => document.getElementById(id);
    RT_UI = {
      tripHud: q('dbTripHud'), tripDistance: q('dbTripDistance'), tripHealth: q('dbTripHealth'),
      tripHealthBar: q('dbTripHealthBar'), tripBest: q('dbTripBest'), tripStatus: q('dbTripStatus'),
      tripToast: q('dbTripToast'), repairOverlay: q('dbRepairOverlay'),
      repairFault: q('dbRepairFault'), repairStep: q('dbRepairStep'), repairHealth: q('dbRepairHealth'),
      repairTeach: q('dbRepairTeach'), repairBolts: q('dbRepairBolts'), repairSteps: q('dbRepairSteps'),
      repairHint: q('dbRoadHint'), repairSelected: q('dbRepairSelected'),
      repairToast: q('dbRepairToast'), repairSpareBtn: q('dbRepairSpareBtn'),
      repairContinue: q('dbRepairContinue'), tripEnd: q('dbTripEnd'),
      tripEndDetail: q('dbTripEndDetail'), tripRestart: q('dbTripRestart'),
      lastDist: '', lastHealth: -1, lastBest: '', lastStatus: '', lastHpText: ''
    };
    ['dbScoreboard', 'dbVehStatus', 'dbCountdown', 'dbFinish', 'dbFailToast', 'dbFailFlash'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('db-trip-hide');
    });
    const clean = document.getElementById('dbCleanBtn');
    if (clean && clean.parentElement) clean.parentElement.style.display = 'none';
    const startBtn = document.getElementById('dbStartBtn');
    if (startBtn) startBtn.textContent = '🚗 开始公路旅行';
    RT_UI.repairSpareBtn.addEventListener('click', rtInstallSpare);
    RT_UI.repairContinue.addEventListener('click', rtContinueTrip);
    RT_UI.tripRestart.addEventListener('click', rtRestartTrip);
    cvs.addEventListener('pointerdown', rtPointerDown, { passive: false });
    window.addEventListener('pointermove', rtPointerMove, { passive: false });
    window.addEventListener('pointerup', rtPointerUp);
    window.addEventListener('pointercancel', rtPointerUp);
    rtUpdateHud();
  }

  function rtUpdateHud() {
    if (!RT_UI) return;
    const dTxt = rtFmt(RT.distance);
    if (dTxt !== RT_UI.lastDist) { RT_UI.tripDistance.textContent = dTxt; RT_UI.lastDist = dTxt; }
    const hp = Math.max(0, Math.min(100, Math.round(RT.health)));
    if (hp !== RT_UI.lastHealth) {
      RT_UI.tripHealth.textContent = hp;
      RT_UI.repairHealth.textContent = hp;
      RT_UI.tripHealthBar.style.width = hp + '%';
      RT_UI.tripHealthBar.style.background = hp > 60
        ? 'linear-gradient(90deg,#34d399,#22d3ee)'
        : hp > 30 ? 'linear-gradient(90deg,#fbbf24,#f97316)'
        : 'linear-gradient(90deg,#f87171,#ef4444)';
      RT_UI.lastHealth = hp;
    }
    const bTxt = rtFmt(Math.max(RT.best, RT.distance));
    if (bTxt !== RT_UI.lastBest) { RT_UI.tripBest.textContent = bTxt; RT_UI.lastBest = bTxt; }
    const status = RT.over ? '🏁 旅程结束'
      : RP.active ? '🔧 路边抢修中'
      : RT.active ? '🛣️ 手动驾驶 · 无时间限制'
      : '按「开始公路旅行」出发';
    if (status !== RT_UI.lastStatus) { RT_UI.tripStatus.textContent = status; RT_UI.lastStatus = status; }
  }

  function rtTripToast(msg, ms) {
    if (!RT_UI) return;
    RT_UI.tripToast.textContent = msg;
    RT_UI.tripToast.classList.add('is-on');
    clearTimeout(rtTripToastTimer);
    rtTripToastTimer = setTimeout(() => {
      if (RT_UI) RT_UI.tripToast.classList.remove('is-on');
    }, ms || 2600);
  }

  function rtToast(msg, ms) {
    if (!RT_UI) return;
    RT_UI.repairToast.textContent = msg;
    RT_UI.repairToast.classList.add('is-on');
    clearTimeout(RP.toastTimer);
    RP.toastTimer = setTimeout(() => {
      if (RT_UI) RT_UI.repairToast.classList.remove('is-on');
    }, ms || 2500);
  }

  function rtResetCar() {
    car.pos.copy(startP);
    car.pos.y = startGroundY;
    car.heading = startHeading;
    car.speed = 0;
    car.rpm = IDLE;
    car.gear = 1;
    car.clutch = 1;
    car.steer = 0;
    car.slip = 0;
    car.bodyRoll = 0;
    car.bodyPitch = 0;
    car.slopePitch = Math.atan2(startTan.y, Math.sqrt(startTan.x * startTan.x + startTan.z * startTan.z));
    car.offroad = false;
    car.offroadDist = 0;
    car.wheelSpin = 0;
    shiftCooldown = 0;
    if (carGroup) {
      carGroup.position.copy(car.pos);
      carGroup.rotation.y = car.heading;
      carGroup.rotation.x = car.slopePitch;
      carGroup.rotation.z = 0;
    }
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);
    camera.position.set(car.pos.x - fx * 11, car.pos.y + 4.6, car.pos.z - fz * 11);
    camLook.set(car.pos.x + fx * 8, car.pos.y + 1.4, car.pos.z + fz * 8);
    camera.lookAt(camLook);
  }

  function rtHideRepair() {
    if (RT_UI) RT_UI.repairOverlay.classList.remove('is-on');
    if (RT_UI && RT_UI.tripToast) RT_UI.tripToast.classList.remove('db-trip-hide');
    document.body.classList.remove('db-roadtrip-repairing');
    const gt = document.getElementById('gameTab');
    if (gt) gt.classList.remove('db-repairing');
    if (RT_UI && RT_UI.repairContinue) RT_UI.repairContinue.style.display = 'none';
    if (RT_UI && RT_UI.repairSpareBtn) RT_UI.repairSpareBtn.style.display = 'none';
  }

  function rtBeginTrip() {
    if (!RT_UI) rtInitUI();
    enterGameFullscreen();
    RT.active = true; RT.paused = false; RT.over = false; RT.endPending = false;
    RT.distance = 0; RT.health = 100; RT.faults = 0; RT.lastBestSave = 0;
    RT.maxSpeed = Math.max(12, Math.min(30, customMaxSpeed));
    RT.nextFaultAt = 380;
    RT.best = Math.max(RT.best, rtReadBest());
    RP.active = false; RP.done = false; RP.selected = ''; RP.dragging = false;
    RP.spareInstalled = false; RP.spareAnim = 0; RP.dust = false; RP.cooled = false;
    RP.jacked = false; RP.lift = 0; RP.liftTarget = 0; RP.bolts = 5; RP.capTurns = 0;
    RP.wheelSpin = 0; RP.angleAcc = 0; RP.wrenchAngle = 0; RP.stage = 0;
    rtHideRepair();
    if (RT_UI && RT_UI.tripEnd) RT_UI.tripEnd.classList.remove('is-on');
    const startBtn = document.getElementById('dbStartBtn');
    if (startBtn) startBtn.style.display = 'none';
    rtResetCar();
    race.phase = 'racing';
    if (trafficLight) trafficLight.visible = false;
    const gt = document.getElementById('gameTab');
    if (gt) gt.classList.add('db-playing');
    try { SFX.setActive(true); SFX.showUi(); } catch (e) {}
    if (!running) startLoop();
    rtUpdateHud();
    if (RP.active) rtUpdateRepairUI();
    rtTripToast('🛣️ 旅程开始！按住 D / W / ↑ 油门前进，S / ↓ 刹车，← → 转向。', 3200);
  }

  function rtRestartTrip() {
    enterGameFullscreen();
    rtWriteBest();
    if (RT_UI && RT_UI.tripEnd) RT_UI.tripEnd.classList.remove('is-on');
    rtBeginTrip();
  }

  function rtEndTrip() {
    if (RT.over) return;
    RT.over = true; RT.paused = true; RT.active = true; RT.endPending = true;
    RP.active = false; RP.done = false; RP.dragging = false;
    rtHideRepair();
    rtWriteBest();
    RT.best = Math.max(RT.best, RT.distance);
    if (RT_UI) {
      RT_UI.tripEndDetail.textContent = '本次行驶 ' + rtFmt(RT.distance) + ' · 完成 ' + RT.faults + ' 次路边维修\n最远里程 ' + rtFmt(RT.best);
      RT_UI.tripEnd.classList.add('is-on');
    }
    rtUpdateHud();
    try { SFX.impact(0.45); } catch (e) {}
  }

  function rtBeginFault(force) {
    if (!RT.active || RT.over || RP.active || RT.endPending) return;
    if (!RT_UI) rtInitUI();
    if (!RT_UI) return;
    const kind = force === 'tire' || force === 'engine'
      ? force
      : ((RT.faults % 2 === 0) ? 'tire' : 'engine');
    RT.paused = true;
    RT.faults += 1;
    RT.health = Math.max(1, RT.health - 4);
    car.speed = 0;
    car.rpm = IDLE;
    RP.active = true; RP.done = false; RP.type = kind; RP.stage = 0;
    RP.jacked = false; RP.lift = 0; RP.liftTarget = 0;
    RP.bolts = 5; RP.angleAcc = 0; RP.capTurns = 0; RP.wrenchAngle = 0;
    RP.cooled = false; RP.cooling = 0; RP.dust = false;
    RP.spareInstalled = false; RP.spareAnim = 0; RP.spareStart.set(1.85, 0.55, 0.55);
    RP.selected = ''; RP.dragging = false; RP.lastAngle = null;
    RP.wheelSpin = 0; RP.shake = 0.7; RP.time = 0; RP.uiDirty = true;
    if (!RP.scene) rtBuildScene();
    rtConfigureScene(kind);
    RT_UI.repairOverlay.classList.add('is-on');
    RT_UI.repairOverlay.classList.remove('db-ro-shake');
    void RT_UI.repairOverlay.offsetWidth;
    RT_UI.repairOverlay.classList.add('db-ro-shake');
    setTimeout(() => { if (RT_UI) RT_UI.repairOverlay.classList.remove('db-ro-shake'); }, 700);
    const gt = document.getElementById('gameTab');
    if (gt) gt.classList.add('db-repairing');
    document.body.classList.add('db-roadtrip-repairing');
    if (RT_UI.tripToast) RT_UI.tripToast.classList.add('db-trip-hide');
    RT_UI.repairContinue.style.display = 'none';
    RT_UI.repairSpareBtn.style.display = 'none';
    rtUpdateHud();
    rtUpdateRepairUI();
    try { SFX.impact(0.85); } catch (e) {}
    rtToast(kind === 'tire'
      ? '⚠️ 左前轮爆胎！靠边停车，按教练的步骤维修。'
      : '🌡️ 引擎过热！先别开水箱盖，用风枪降温。', 2800);
  }

  function rtContinueTrip() {
    if (!RP.active || !RP.done) return;
    RP.active = false; RP.done = false; RP.selected = '';
    RT.paused = false;
    RT.nextFaultAt = RT.distance + 460 + Math.random() * 160;
    RT.health = Math.max(1, Math.min(100, RT.health));
    car.speed = 0;
    car.rpm = IDLE;
    race.phase = 'racing';
    rtHideRepair();
    rtWriteBest();
    rtUpdateHud();
    rtTripToast('🛣️ 维修完成，继续上路！', 2600);
  }

  function rtDamage(n, msg) {
    RT.health = Math.max(0, RT.health - n);
    if (msg) rtToast(msg, 2800);
    rtUpdateHud();
    rtUpdateRepairUI();
    if (RT.health <= 0 && !RT.endPending) {
      RT.endPending = true;
      setTimeout(() => { if (!RT.over) rtEndTrip(); }, 900);
    }
  }

  /* ---------- 维修 UI / 状态机 ---------- */
  function rtUpdateRepairUI() {
    if (!RT_UI || !RP.active) return;
    const tire = RP.type === 'tire';
    const steps = tire ? [
      { t: '千斤顶顶车', d: '先拉手刹，再放千斤顶' },
      { t: '十字扳手拆螺丝', d: '按住鼠标顺时针画圈' },
      { t: '风枪清灰', d: '可选，安装更稳' },
      { t: '换上备胎', d: '装好后再检查' }
    ] : [
      { t: '风枪降温', d: '别直接碰高温水箱盖' },
      { t: '扳手拧开水箱盖', d: '顺时针画圈' },
      { t: '继续上路', d: '检查后出发' }
    ];
    let activeIdx;
    if (tire) {
      activeIdx = RP.done ? 4 : !RP.jacked ? 0 : RP.bolts > 0 ? 1 : !RP.dust ? 2 : 3;
    } else {
      activeIdx = RP.done ? 2 : !RP.cooled ? 0 : 1;
    }
    RT_UI.repairFault.textContent = tire ? '🛞 左前轮爆胎' : '🌡️ 引擎过热';
    RT_UI.repairStep.textContent = RP.done ? '维修完成' : '步骤 ' + (Math.min(activeIdx, steps.length - 1) + 1) + ' / ' + steps.length;
    RT_UI.repairHealth.textContent = Math.max(0, Math.round(RT.health));
    RT_UI.repairSteps.innerHTML = steps.map((s, i) => {
      const done = tire
        ? (i === 0 ? RP.jacked : i === 1 ? RP.bolts <= 0 : i === 2 ? RP.dust : RP.done)
        : (i === 0 ? RP.cooled : i === 1 ? RP.done : RP.done);
      const active = !RP.done && i === activeIdx;
      return '<div class="db-ro-step-row ' + (done ? 'done ' : '') + (active ? 'active' : '') + '"><b>' + (done ? '✓' : (i + 1)) + '</b><span><strong>' + s.t + '</strong><br><em>' + s.d + '</em></span></div>';
    }).join('');
    if (tire) {
      let html = '';
      for (let i = 0; i < 5; i++) html += '<i class="' + (i < RP.bolts ? '' : 'off') + '"></i>';
      RT_UI.repairBolts.innerHTML = html + '<span style="margin-left:4px;">螺丝 ' + RP.bolts + ' / 5</span>';
    } else {
      RT_UI.repairBolts.innerHTML = '<span>水箱盖：' + (RP.done ? '已打开' : RP.cooled ? '可操作' : '高温') + '</span>';
    }
    let teach, hint;
    if (tire) {
      if (RP.done) { teach = '干得漂亮！工具收回后备箱，确认车轮螺栓已紧固，再继续上路。'; hint = '点击「继续上路」出发'; }
      else if (!RP.jacked) { teach = '爆胎时，记得先拉手刹，再放千斤顶哦！千万别直接用扳手硬拧。'; hint = '① 点击工具【千斤顶】把车顶起来'; }
      else if (RP.bolts > 0) { teach = '车轮已经离地。用【十字扳手】按住鼠标顺时针画圈，拆下 5 颗螺丝。'; hint = '② 选中【十字扳手】，按住鼠标顺时针画圈'; }
      else if (!RP.dust) { teach = '螺丝拆完了。用【风枪】吹净轮毂灰尘，安装时更稳，还能加分。'; hint = '③ 可选：用【风枪】清理灰尘，或直接装备胎'; }
      else { teach = '轮毂已经清理干净，把备胎装上去吧。'; hint = '④ 点击【备胎】或右下角「装上备胎」'; }
    } else {
      if (RP.done) { teach = '温度正常，水箱盖也打开了。确认冷却液液位后继续上路吧。'; hint = '点击「继续上路」出发'; }
      else if (RP.cooling > 0) { teach = '风枪正在给引擎降温，高温时千万不要直接拧水箱盖。'; hint = '等待降温完成…'; }
      else if (!RP.cooled) { teach = '引擎过热时，先让引擎降温，再打开水箱盖，避免蒸汽烫伤。'; hint = '① 选中【风枪】，点击引擎开始降温'; }
      else { teach = '温度降下来了。用【十字扳手】按住鼠标顺时针画圈，拧开水箱盖。'; hint = '② 选中【十字扳手】，按住鼠标顺时针画圈'; }
    }
    RT_UI.repairTeach.textContent = teach;
    RT_UI.repairHint.textContent = hint;
    const names = { jack: '千斤顶', wrench: '十字扳手', air: '风枪', spare: '备胎' };
    RT_UI.repairSelected.innerHTML = RP.selected
      ? '当前工具：<b>' + (names[RP.selected] || RP.selected) + '</b>'
      : '未选择工具 · 点击画面下方的 3D 工具';
    RT_UI.repairSpareBtn.style.display = (tire && RP.bolts <= 0 && !RP.spareInstalled && !RP.done) ? 'inline-flex' : 'none';
    RT_UI.repairContinue.style.display = RP.done ? 'inline-flex' : 'none';
    rtRefreshSelection();
  }

  function rtRefreshSelection() {
    if (!RP.selectRing) return;
    const pos = RP.selected === 'jack' ? -1.3
      : RP.selected === 'wrench' ? 0
      : RP.selected === 'air' ? 1.3 : null;
    if (pos === null) { RP.selectRing.visible = false; return; }
    RP.selectRing.visible = true;
    RP.selectRing.position.set(pos, 0.14, 1.55);
  }

  function rtSelectTool(tool) {
    if (!RP.active || RP.done) return;
    if (tool === 'spare') { rtInstallSpare(); return; }
    if (tool === 'jack') {
      if (RP.type !== 'tire') { rtToast('引擎过热不需要千斤顶，先用风枪给引擎降温。'); return; }
      if (RP.jacked) { rtToast('千斤顶已经就位，车轮已经离地。'); return; }
      RP.jacked = true; RP.liftTarget = 1; RP.stage = 1; RP.selected = 'jack';
      try { SFX.screw(2); } catch (e) {}
      rtToast('✅ 千斤顶已就位，车轮正在顶起…');
      RP.uiDirty = true; rtUpdateRepairUI();
      return;
    }
    if (tool === 'wrench') {
      if (RP.type === 'tire' && !RP.jacked) { rtWrongWrench(); return; }
      if (RP.type === 'engine' && !RP.cooled) { rtToast('引擎还很烫，先用风枪降温，再碰水箱盖。'); return; }
      RP.selected = 'wrench';
      RP.uiDirty = true; rtUpdateRepairUI();
      rtToast(RP.type === 'tire' ? '选中十字扳手：按住鼠标，绕车轮顺时针画圈。' : '选中十字扳手：按住鼠标，顺时针画圈拧开水箱盖。', 2200);
      return;
    }
    if (tool === 'air') {
      RP.selected = 'air';
      RP.uiDirty = true; rtUpdateRepairUI();
      rtToast(RP.type === 'tire' ? '选中风枪：点击车轮清理灰尘（螺丝没拆完时别吹螺丝）。' : '选中风枪：点击引擎开始降温。', 2400);
      return;
    }
  }

  function rtWrongWrench() {
    RP.wheelSpin = 12;
    RP.shake = 0.32;
    try { SFX.impact(0.24); } catch (e) {}
    rtToast('⚠️ 请先用千斤顶把车顶起来！车轮会打滑，螺丝拧不动。', 2800);
  }

  function rtUseAir() {
    if (!RP.active || RP.done) return;
    RP.selected = 'air';
    if (RP.type === 'tire') {
      if (RP.bolts > 0) {
        rtSpawnSparks(8);
        RP.shake = 0.3;
        rtDamage(6, '⚠️ 别用风枪吹螺丝！摩擦火花会伤到轮毂（健康度 -6）。');
        try { SFX.impact(0.35); } catch (e) {}
      } else {
        rtCleanDust();
      }
      return;
    }
    if (RP.cooling > 0) { rtToast('风枪正在降温，耐心等一下。'); return; }
    if (RP.cooled) { rtToast('引擎已经降温，用扳手打开水箱盖吧。'); return; }
    RP.cooling = 2.6;
    RP.selected = 'air';
    RP.uiDirty = true; rtUpdateRepairUI();
    rtToast('💨 风枪正在给引擎降温…');
    try { SFX.screw(4); } catch (e) {}
  }

  function rtCleanDust() {
    if (RP.dust) { rtToast('轮毂已经很干净了。'); return; }
    RP.dust = true;
    if (RP.bolts <= 0) RP.stage = 3;
    rtSpawnDust();
    RT.health = Math.min(100, RT.health + 2);
    rtUpdateHud();
    rtToast('✨ 轮毂灰尘清理完成，健康度 +2。', 2400);
    RP.uiDirty = true; rtUpdateRepairUI();
  }

  function rtBoltTurn() {
    if (!RP.active || RP.done) return;
    if (RP.type === 'tire') {
      if (RP.bolts <= 0) return;
      const idx = RP.bolts - 1;
      if (RP.boltMeshes[idx]) RP.boltMeshes[idx].visible = false;
      RP.bolts -= 1;
      RP.wrenchAngle += 0.65;
      if (RP.boltsGroup) RP.boltsGroup.rotation.z = RP.wrenchAngle;
      rtSpawnSparks(3);
      try { SFX.screw(2); } catch (e) {}
      if (RP.bolts <= 0) {
        RP.stage = 2;
        RP.selected = '';
        if (RP.wrench) RP.wrench.visible = false;
        if (RP.spare) RP.spare.visible = true;
        if (RP.spareHit) RP.spareHit.visible = true;
        rtToast('5 颗螺丝都拆下来了。现在可以点击备胎，或先用风枪清灰。', 3000);
      } else {
        rtToast('🔩 拆下一颗螺丝，还剩 ' + RP.bolts + ' 颗。', 1100);
      }
    } else {
      RP.capTurns += Math.PI * 2;
      if (RP.capMesh) RP.capMesh.rotation.y = RP.capTurns;
      if (RP.wrench) RP.wrench.rotation.z = RP.capTurns;
      rtSpawnSparks(2);
      try { SFX.screw(2); } catch (e) {}
      if (RP.capTurns >= Math.PI * 2) { rtFinishRepair(); return; }
    }
    RP.uiDirty = true; rtUpdateRepairUI();
  }

  function rtInstallSpare() {
    if (!RP.active || RP.done) return;
    if (RP.type !== 'tire') { rtToast('引擎过热不需要备胎，先降温并检查水箱盖。'); return; }
    if (RP.bolts > 0) { rtToast('先把 5 颗螺丝全部拆下来，才能换备胎。', 2600); return; }
    if (RP.spareInstalled) return;
    RP.spareInstalled = true;
    RP.spareAnim = 0.001;
    RP.selected = '';
    if (RP.spare) {
      RP.spare.visible = true;
      RP.spare.position.copy(RP.spareStart);
      if (RP.spareHit) RP.spareHit.visible = false;
    }
    if (RP.wheelGroup) RP.wheelGroup.visible = false;
    rtToast('🛞 正在安装备胎…', 1800);
    RP.uiDirty = true; rtUpdateRepairUI();
  }

  function rtFinishRepair() {
    if (RP.done) return;
    RP.done = true; RP.stage = 4; RP.selected = ''; RP.spareInstalled = true;
    RP.liftTarget = 0;
    if (RP.wrench) RP.wrench.visible = false;
    if (RP.nozzle) RP.nozzle.visible = false;
    if (RP.spare) RP.spare.visible = false;
    if (RP.type === 'tire' && RP.wheelGroup) RP.wheelGroup.visible = true;
    RT.health = Math.min(100, RT.health + 4);
    RT.paused = true;
    rtUpdateHud();
    rtUpdateRepairUI();
    rtToast('✅ 维修完成！健康度 +4，点击「继续上路」出发。', 3200);
    try { SFX.screw(3); } catch (e) {}
  }

  /* ---------- 3D 维修场景 ---------- */
  function rtStd(color, metal, rough) {
    return new T.MeshStandardMaterial({ color: color, metalness: metal == null ? 0.35 : metal, roughness: rough == null ? 0.55 : rough });
  }
  function rtBox(w, h, d, mat) { return new T.Mesh(new T.BoxGeometry(w, h, d), mat); }
  function rtCyl(rt, rb, h, seg, mat) { return new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 24), mat); }
  function rtMakeLabel(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 84;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 84);
    const r = 18;
    g.beginPath();
    g.moveTo(8 + r, 8); g.lineTo(248 - r, 8); g.quadraticCurveTo(248, 8, 248, 8 + r);
    g.lineTo(248, 76 - r); g.quadraticCurveTo(248, 76, 248 - r, 76);
    g.lineTo(8 + r, 76); g.quadraticCurveTo(8, 76, 8, 76 - r);
    g.lineTo(8, 8 + r); g.quadraticCurveTo(8, 8, 8 + r, 8);
    g.closePath();
    g.fillStyle = 'rgba(4,12,22,.84)'; g.fill();
    g.strokeStyle = 'rgba(125,211,252,.65)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#dff4ff';
    g.font = '700 34px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 43);
    const tex = new T.CanvasTexture(c);
    tex.minFilter = T.LinearFilter;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    sp.scale.set(0.9, 0.295, 1);
    sp.renderOrder = 20;
    return sp;
  }

  function rtBuildScene() {
    if (RP.scene) return;
    const S = new T.Scene();
    S.background = new T.Color(0x05080d);
    S.fog = new T.Fog(0x05080d, 9, 22);
    const cam = new T.PerspectiveCamera(42, 1, 0.1, 100);
    cam.position.set(0, 1.85, 4.9);
    cam.lookAt(0, 1.15, 0);
    RP.scene = S; RP.camera = cam; RP.raycaster = new T.Raycaster();
    RP.camBase = { px: 0, py: 1.85, pz: 4.9, lx: 0, ly: 1.15, lz: 0 };

    S.add(new T.HemisphereLight(0xc7e3ff, 0x14100c, 0.85));
    const key = new T.DirectionalLight(0xffffff, 1.2); key.position.set(3.4, 6.4, 4.4); S.add(key);
    const rimLight = new T.DirectionalLight(0x4aa8ff, 0.7); rimLight.position.set(-4, 3.4, -3.4); S.add(rimLight);
    const warm = new T.PointLight(0xffb46b, 0.85, 10); warm.position.set(0, 2.4, 2.1); S.add(warm);

    const floor = new T.Mesh(new T.PlaneGeometry(34, 34), rtStd(0x0c131c, 0.12, 0.92));
    floor.rotation.x = -Math.PI / 2; S.add(floor);
    const grid = new T.GridHelper(22, 22, 0x2c4055, 0x17222e);
    grid.position.y = 0.012; S.add(grid);
    const wall = rtBox(14, 5, 0.24, rtStd(0x0a1119, 0.2, 0.9));
    wall.position.set(0, 2.4, -4.2); S.add(wall);
    for (let i = -3; i <= 3; i++) {
      const strip = rtBox(1.4, 0.035, 0.02, new T.MeshBasicMaterial({ color: 0x123247 }));
      strip.position.set(i * 1.9, 0.7 + (i % 2 === 0 ? 0 : 1.6), -4.05); S.add(strip);
    }

    /* 举升组：车身 + 翼子板 + 车轮 */
    const carLift = new T.Group(); S.add(carLift); RP.carLift = carLift;
    const bodyMat = rtStd(0x8f1d2c, 0.55, 0.42);
    const body = rtBox(3.0, 1.5, 0.56, bodyMat); body.position.set(0, 1.28, -0.5); carLift.add(body);
    const skirt = rtBox(3.0, 0.2, 0.6, rtStd(0x111a24, 0.25, 0.8)); skirt.position.set(0, 0.47, -0.48); carLift.add(skirt);
    const doorLine = rtBox(0.035, 1.35, 0.03, rtStd(0x5f101b, 0.2, 0.7)); doorLine.position.set(-0.62, 1.3, -0.21); carLift.add(doorLine);
    const arch = new T.Mesh(new T.TorusGeometry(0.83, 0.085, 8, 40, Math.PI), bodyMat);
    arch.position.set(0, 1.02, 0.04); carLift.add(arch);

    const wheelGroup = new T.Group(); wheelGroup.position.set(0, 1.02, 0.14); carLift.add(wheelGroup); RP.wheelGroup = wheelGroup;
    const tireMat = rtStd(0x13171d, 0.05, 0.98);
    const tire = rtCyl(0.64, 0.64, 0.34, 48, tireMat); tire.rotation.x = Math.PI / 2; wheelGroup.add(tire);
    const sidewall = new T.Mesh(new T.TorusGeometry(0.5, 0.1, 10, 32), tireMat); sidewall.position.z = 0.14; wheelGroup.add(sidewall);
    const rim = rtCyl(0.33, 0.33, 0.37, 32, rtStd(0xb9c4d0, 0.95, 0.22)); rim.rotation.x = Math.PI / 2; rim.position.z = 0.03; wheelGroup.add(rim);
    const hub = rtCyl(0.13, 0.13, 0.4, 24, rtStd(0xd8e0e8, 0.9, 0.25)); hub.rotation.x = Math.PI / 2; hub.position.z = 0.04; wheelGroup.add(hub);
    const boltsGroup = new T.Group(); boltsGroup.position.z = 0.22; wheelGroup.add(boltsGroup); RP.boltsGroup = boltsGroup;
    const boltMat = rtStd(0xd6dde5, 0.95, 0.24);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      const b = rtCyl(0.045, 0.05, 0.07, 12, boltMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0);
      boltsGroup.add(b); RP.boltMeshes.push(b);
    }

    /* 剪式千斤顶 */
    const jack = new T.Group(); jack.position.set(0.88, 0.02, 0.4); S.add(jack); RP.jack = jack;
    const jm = rtStd(0x8d99a6, 0.75, 0.45);
    const jbase = rtBox(0.56, 0.08, 0.34, jm); jbase.position.y = 0.04; jack.add(jbase);
    const a1 = rtBox(0.07, 0.46, 0.1, jm); a1.position.set(-0.14, 0.28, 0); a1.rotation.z = 0.55; jack.add(a1);
    const a2 = rtBox(0.07, 0.46, 0.1, jm); a2.position.set(0.14, 0.28, 0); a2.rotation.z = -0.55; jack.add(a2);
    const jtop = rtBox(0.48, 0.07, 0.18, rtStd(0x2b333c, 0.6, 0.5)); jtop.position.y = 0.52; jack.add(jtop);

    /* 工具台 */
    const bench = rtBox(4.2, 0.08, 0.62, rtStd(0x0b1520, 0.35, 0.75)); bench.position.set(0, 0.04, 1.76); S.add(bench);
    [-1.3, 0, 1.3].forEach(x => {
      const ped = rtCyl(0.27, 0.27, 0.05, 24, rtStd(0x162432, 0.4, 0.6)); ped.position.set(x, 0.1, 1.76); S.add(ped);
    });

    const toolDefs = [
      { id: 'jack', x: -1.3, label: '千斤顶' },
      { id: 'wrench', x: 0, label: '十字扳手' },
      { id: 'air', x: 1.3, label: '风枪' }
    ];
    toolDefs.forEach(def => {
      const g = new T.Group(); g.position.set(def.x, 0.13, 1.76); S.add(g);
      if (def.id === 'jack') {
        const b = rtBox(0.44, 0.06, 0.28, jm); b.position.y = 0.03; g.add(b);
        const x1 = rtBox(0.06, 0.34, 0.08, jm); x1.position.set(-0.1, 0.21, 0); x1.rotation.z = 0.55; g.add(x1);
        const x2 = rtBox(0.06, 0.34, 0.08, jm); x2.position.set(0.1, 0.21, 0); x2.rotation.z = -0.55; g.add(x2);
        const tp = rtBox(0.38, 0.05, 0.16, rtStd(0x2b333c, 0.6, 0.5)); tp.position.y = 0.4; g.add(tp);
      } else if (def.id === 'wrench') {
        const wm = rtStd(0xc8d2dc, 0.95, 0.24);
        const w1 = rtBox(0.5, 0.075, 0.06, wm); w1.position.y = 0.22; w1.rotation.z = Math.PI / 4; g.add(w1);
        const w2 = rtBox(0.5, 0.075, 0.06, wm); w2.position.y = 0.22; w2.rotation.z = -Math.PI / 4; g.add(w2);
        const wc = rtCyl(0.095, 0.095, 0.08, 20, wm); wc.rotation.x = Math.PI / 2; wc.position.set(0, 0.22, 0); g.add(wc);
      } else {
        const am = rtStd(0x1f6f8b, 0.45, 0.5);
        const body = rtBox(0.3, 0.16, 0.14, am); body.position.y = 0.18; g.add(body);
        const barrel = rtCyl(0.04, 0.04, 0.26, 16, rtStd(0x9fb3c4, 0.8, 0.35)); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.24, -0.13); g.add(barrel);
        const handle = rtBox(0.09, 0.2, 0.08, rtStd(0x12212c, 0.3, 0.7)); handle.position.set(0, 0.03, 0.03); g.add(handle);
        const grip = rtBox(0.22, 0.04, 0.1, rtStd(0xe8a33d, 0.4, 0.5)); grip.position.set(0, -0.08, 0.03); g.add(grip);
      }
      const label = rtMakeLabel(def.label); label.position.set(0, 0.88, 0); label.userData.tool = def.id; g.add(label); RP.clickables.push(label);
      const hit = rtBox(0.84, 0.9, 0.7, new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.y = 0.38; hit.userData.tool = def.id; g.add(hit);
      RP.clickables.push(hit);
      RP.toolGroups[def.id] = g;
      RP.toolHit[def.id] = hit;
    });

    /* 十字扳手（手上大扳手） */
    const wrench = new T.Group(); wrench.visible = false; S.add(wrench); RP.wrench = wrench;
    const wm2 = rtStd(0xe0b25a, 0.9, 0.28);
    const wb1 = rtBox(1.02, 0.11, 0.08, wm2); wb1.rotation.z = Math.PI / 4; wrench.add(wb1);
    const wb2 = rtBox(1.02, 0.11, 0.08, wm2); wb2.rotation.z = -Math.PI / 4; wrench.add(wb2);
    const wc2 = rtCyl(0.13, 0.13, 0.12, 20, rtStd(0xc9d4df, 0.95, 0.2)); wc2.rotation.x = Math.PI / 2; wrench.add(wc2);

    /* 风枪（手上操作） */
    const nozzle = new T.Group(); nozzle.visible = false; S.add(nozzle); RP.nozzle = nozzle;
    const nb = rtBox(0.34, 0.15, 0.13, rtStd(0x1f7f9e, 0.4, 0.45)); nozzle.add(nb);
    const nbar = rtCyl(0.045, 0.045, 0.32, 16, rtStd(0xa7bccd, 0.85, 0.3)); nbar.rotation.x = Math.PI / 2; nbar.position.z = -0.2; nozzle.add(nbar);
    const ncone = new T.Mesh(new T.ConeGeometry(0.07, 0.18, 14), new T.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.65 }));
    ncone.rotation.x = -Math.PI / 2; ncone.position.z = -0.4; nozzle.add(ncone);
    const nh = rtBox(0.1, 0.2, 0.08, rtStd(0x11212c, 0.3, 0.7)); nh.position.set(0, -0.15, 0.04); nozzle.add(nh);

    /* 备胎 */
    const spare = new T.Group(); spare.position.set(1.85, 0.55, 0.55); spare.visible = false; S.add(spare); RP.spare = spare;
    const st1 = rtCyl(0.62, 0.62, 0.32, 40, tireMat); st1.rotation.x = Math.PI / 2; spare.add(st1);
    const st2 = rtCyl(0.3, 0.3, 0.34, 28, rtStd(0xaab6c2, 0.9, 0.25)); st2.rotation.x = Math.PI / 2; spare.add(st2);
    const sh = rtCyl(0.11, 0.11, 0.36, 18, rtStd(0xd2dbe4, 0.9, 0.2)); sh.rotation.x = Math.PI / 2; spare.add(sh);
    const spareHit = rtBox(0.95, 0.95, 0.4, new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    spareHit.userData.tool = 'spare'; spareHit.visible = false; spare.add(spareHit); RP.spareHit = spareHit; RP.clickables.push(spareHit);
    const spareLabel = rtMakeLabel('备胎'); spareLabel.position.set(0, 0.86, 0); spareLabel.userData.tool = 'spare'; spare.add(spareLabel); RP.clickables.push(spareLabel);

    /* 引擎舱 */
    const engineBay = new T.Group(); engineBay.visible = false; S.add(engineBay); RP.engineBay = engineBay;
    const hood = rtBox(3.2, 1.9, 0.48, rtStd(0x741625, 0.5, 0.5)); hood.position.set(0, 1.0, -0.45); engineBay.add(hood);
    const bayBg = rtBox(2.8, 1.5, 0.1, rtStd(0x0b0f14, 0.2, 0.9)); bayBg.position.set(0, 1.15, -0.2); engineBay.add(bayBg);
    const engineGroup = new T.Group(); engineBay.add(engineGroup); RP.engineGroup = engineGroup;
    const em = rtStd(0x394552, 0.8, 0.42);
    const block = rtBox(1.52, 0.92, 0.8, em); block.position.set(0, 1.18, 0.08); engineGroup.add(block);
    const cover = rtBox(1.24, 0.17, 0.62, rtStd(0x263440, 0.85, 0.4)); cover.position.set(0, 1.7, 0.08); engineGroup.add(cover);
    const cap = rtCyl(0.12, 0.12, 0.14, 18, rtStd(0xf0b53c, 0.55, 0.4)); cap.position.set(0.36, 1.84, 0.2); engineGroup.add(cap); RP.capMesh = cap;
    const capLabel = rtMakeLabel('水箱盖'); capLabel.position.set(0.36, 2.06, 0.34); capLabel.scale.multiplyScalar(0.62); engineBay.add(capLabel);
    const hose = new T.Mesh(new T.TorusGeometry(0.24, 0.045, 8, 20, Math.PI), rtStd(0x111820, 0.2, 0.8));
    hose.position.set(-0.48, 1.68, 0.18); engineGroup.add(hose);
    const warning = rtBox(0.26, 0.12, 0.04, new T.MeshBasicMaterial({ color: 0xf97316 })); warning.position.set(-0.55, 1.38, 0.5); engineGroup.add(warning);

    /* 蒸汽 */
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      spPos[i * 3] = 0.3 + Math.random() * 0.3;
      spPos[i * 3 + 1] = 1.7 + Math.random() * 0.7;
      spPos[i * 3 + 2] = 0.2 + Math.random() * 0.2;
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const steamMat = new T.PointsMaterial({ color: 0xe8f4ff, size: 0.075, transparent: true, opacity: 0.45, depthWrite: false });
    const steam = new T.Points(spGeo, steamMat); engineBay.add(steam);
    RP.steam = steam; RP.steamMat = steamMat; RP.steamPos = spPos;

    /* 选中环 */
    const ring = new T.Mesh(new T.TorusGeometry(0.3, 0.016, 8, 32), new T.MeshBasicMaterial({ color: 0x38bdf8 }));
    ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.14, 1.76); ring.visible = false; S.add(ring); RP.selectRing = ring;

    /* 火花 / 灰尘 */
    for (let i = 0; i < 14; i++) {
      const s = new T.Mesh(new T.SphereGeometry(0.028, 6, 6), new T.MeshBasicMaterial({ color: 0xffcf6a }));
      s.visible = false; s.userData = { life: 0, vx: 0, vy: 0, vz: 0 }; S.add(s); RP.sparks.push(s);
    }
    for (let i = 0; i < 14; i++) {
      const d = new T.Mesh(new T.SphereGeometry(0.045, 6, 6), new T.MeshBasicMaterial({ color: 0xb8c6d4, transparent: true, opacity: 0 }));
      d.visible = false; d.userData = { life: 0, vx: 0, vy: 0, vz: 0 }; S.add(d); RP.dusts.push(d);
    }
  }

  function rtConfigureScene(kind) {
    if (!RP.scene) rtBuildScene();
    RP.type = kind;
    RP.lift = 0; RP.liftTarget = 0;
    if (RP.carLift) { RP.carLift.visible = kind === 'tire'; RP.carLift.position.y = 0; }
    if (RP.jack) { RP.jack.visible = kind === 'tire'; RP.jack.scale.y = 1; }
    if (RP.wheelGroup) { RP.wheelGroup.visible = kind === 'tire'; RP.wheelGroup.rotation.z = 0; RP.wheelGroup.scale.set(1, 1, 1); }
    if (RP.boltsGroup) RP.boltsGroup.rotation.z = 0;
    RP.boltMeshes.forEach(b => { b.visible = true; });
    if (RP.spare) { RP.spare.visible = false; RP.spare.position.copy(RP.spareStart); }
    if (RP.spareHit) RP.spareHit.visible = false;
    if (RP.wrench) { RP.wrench.visible = false; RP.wrench.rotation.z = 0; }
    if (RP.nozzle) RP.nozzle.visible = false;
    if (RP.engineBay) RP.engineBay.visible = kind === 'engine';
    if (RP.engineGroup) RP.engineGroup.visible = kind === 'engine';
    if (RP.capMesh) RP.capMesh.rotation.y = 0;
    if (RP.steam) RP.steam.visible = kind === 'engine';
    if (RP.steamMat) RP.steamMat.opacity = 0.45;
    if (RP.selectRing) RP.selectRing.visible = false;
    RP.sparks.forEach(s => { s.visible = false; s.userData.life = 0; });
    RP.dusts.forEach(d => { d.visible = false; d.userData.life = 0; });
    if (RP.camera) {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      RP.camera.aspect = w > 1 && h > 1 ? w / h : 1.7;
      RP.camera.position.set(0, 1.85, 4.9);
      RP.camera.lookAt(0, 1.15, 0);
      RP.camera.updateProjectionMatrix();
    }
    RP.screen.valid = false;
  }

  function rtSpawnSparks(n) {
    const baseY = RP.type === 'tire' ? 1.02 + RP.lift * 0.22 : 1.72;
    const baseZ = RP.type === 'tire' ? 0.28 : 0.4;
    let made = 0;
    for (let i = 0; i < RP.sparks.length && made < (n || 6); i++) {
      const s = RP.sparks[i];
      if (s.userData.life > 0) continue;
      s.visible = true;
      s.position.set((Math.random() - 0.5) * 0.3, baseY + (Math.random() - 0.5) * 0.3, baseZ + Math.random() * 0.15);
      s.userData.life = 0.4 + Math.random() * 0.35;
      s.userData.vx = (Math.random() - 0.5) * 2.4;
      s.userData.vy = 1 + Math.random() * 2.2;
      s.userData.vz = (Math.random() - 0.5) * 1.2;
      s.scale.setScalar(0.7 + Math.random() * 0.8);
      made++;
    }
  }

  function rtSpawnDust() {
    const baseY = 1.02 + RP.lift * 0.22;
    RP.dusts.forEach((d, i) => {
      d.visible = true;
      d.position.set((Math.random() - 0.5) * 0.8, baseY + (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.25);
      d.userData.life = 0.7 + Math.random() * 0.5;
      d.userData.vx = (Math.random() - 0.5) * 0.7;
      d.userData.vy = 0.25 + Math.random() * 0.5;
      d.userData.vz = (Math.random() - 0.5) * 0.4;
      d.material.opacity = 0.35;
      d.scale.setScalar(0.8 + Math.random() * 0.8);
    });
  }

  function rtUpdateParticles(dt) {
    RP.sparks.forEach(s => {
      if (s.userData.life <= 0) return;
      s.userData.life -= dt;
      if (s.userData.life <= 0) { s.visible = false; return; }
      s.userData.vy -= 5.5 * dt;
      s.position.x += s.userData.vx * dt;
      s.position.y += s.userData.vy * dt;
      s.position.z += s.userData.vz * dt;
      s.material.opacity = Math.max(0, s.userData.life / 0.7);
      s.material.transparent = true;
    });
    RP.dusts.forEach(d => {
      if (d.userData.life <= 0) return;
      d.userData.life -= dt;
      if (d.userData.life <= 0) { d.visible = false; return; }
      d.position.x += d.userData.vx * dt;
      d.position.y += d.userData.vy * dt;
      d.position.z += d.userData.vz * dt;
      d.material.opacity = Math.max(0, d.userData.life * 0.4);
    });
    if (RP.steam && RP.steamPos && RP.steam.visible) {
      for (let i = 0; i < 24; i++) {
        RP.steamPos[i * 3 + 1] += dt * (0.35 + (i % 3) * 0.12);
        RP.steamPos[i * 3] += Math.sin(performance.now() * 0.001 + i) * dt * 0.08;
        if (RP.steamPos[i * 3 + 1] > 2.5) {
          RP.steamPos[i * 3 + 1] = 1.68;
          RP.steamPos[i * 3] = 0.24 + Math.random() * 0.35;
          RP.steamPos[i * 3 + 2] = 0.18 + Math.random() * 0.25;
        }
      }
      RP.steam.geometry.attributes.position.needsUpdate = true;
      if (RP.steamMat) RP.steamMat.opacity = RP.cooled ? 0.08 : 0.42;
    }
  }

  function rtProjectWheel() {
    if (!RP.camera) return { x: 0, y: 0, valid: false };
    const v = new T.Vector3();
    if (RP.type === 'tire') v.set(0, 1.02 + RP.lift * 0.22, 0.28);
    else v.set(0.36, 1.84, 0.24);
    v.project(RP.camera);
    const w = cvs.clientWidth || 1, h = cvs.clientHeight || 1;
    RP.screen.x = (v.x * 0.5 + 0.5) * w;
    RP.screen.y = (-v.y * 0.5 + 0.5) * h;
    RP.screen.valid = v.z < 1 && v.z > -1;
    RP.screen.radius = Math.max(52, Math.min(150, w * 0.18));
    return RP.screen;
  }

  function rtAngleAt(e) {
    const r = cvs.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    return Math.atan2(py - RP.screen.y, px - RP.screen.x);
  }

  function rtPickTool(e) {
    if (!RP.camera) return null;
    const r = cvs.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    RP.raycaster.setFromCamera({ x: nx, y: ny }, RP.camera);
    const hits = RP.raycaster.intersectObjects(RP.clickables, false);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (!h.object.visible) continue;
      if (h.object.userData && h.object.userData.tool) return h.object.userData.tool;
    }
    return null;
  }

  function rtPointerDown(e) {
    if (!RP.active || RP.done) return;
    if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const tool = rtPickTool(e);
    if (tool) { rtSelectTool(tool); return; }
    if (RP.selected === 'wrench') {
      if (RP.type === 'tire' && !RP.jacked) { rtWrongWrench(); return; }
      if (RP.type === 'engine' && !RP.cooled) { rtToast('引擎还很烫，先用风枪降温。'); return; }
      RP.dragging = true;
      RP.lastAngle = rtAngleAt(e);
      cvs.style.cursor = 'grabbing';
      return;
    }
    if (RP.selected === 'air') { rtUseAir(); return; }
    if (RP.selected === 'spare') { rtInstallSpare(); return; }
    rtToast('先在下方选择 3D 工具，再点击车轮或引擎。');
  }

  function rtPointerMove(e) {
    if (!RP.active || !RP.dragging) return;
    e.preventDefault();
    const a = rtAngleAt(e);
    if (RP.lastAngle === null) { RP.lastAngle = a; return; }
    let d = a - RP.lastAngle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    RP.lastAngle = a;
    if (d <= 0.0005) {
      if (RP.wrench) RP.wrench.rotation.z -= 0.2;
      return;
    }
    RP.angleAcc += d;
    RP.wrenchAngle += d;
    if (RP.wrench) RP.wrench.rotation.z = RP.wrenchAngle;
    if (RP.type === 'tire' && RP.boltsGroup) RP.boltsGroup.rotation.z = RP.wrenchAngle;
    if (RP.angleAcc >= Math.PI * 2 - 0.008) {
      RP.angleAcc = Math.max(0, RP.angleAcc - Math.PI * 2);
      rtBoltTurn();
    }
  }

  function rtPointerUp() {
    if (!RP.dragging) return;
    RP.dragging = false;
    RP.lastAngle = null;
    cvs.style.cursor = '';
  }

  function rtUpdateRepair(dt) {
    if (!RP.active) return;
    RP.time += dt;
    const b = RP.camBase || { px: 0, py: 1.85, pz: 4.9, lx: 0, ly: 1.15, lz: 0 };
    const shake = Math.max(0, RP.shake);
    if (shake > 0) {
      RP.camera.position.set(b.px + (Math.random() - 0.5) * 0.09 * shake, b.py + (Math.random() - 0.5) * 0.07 * shake, b.pz);
      RP.camera.lookAt(b.lx, b.ly, b.lz);
      RP.shake = Math.max(0, shake - dt * 1.6);
    } else {
      RP.camera.position.set(b.px, b.py, b.pz);
      RP.camera.lookAt(b.lx, b.ly, b.lz);
    }
    RP.lift += (RP.liftTarget - RP.lift) * Math.min(1, dt * 5.5);
    if (RP.carLift) RP.carLift.position.y = RP.lift * 0.22;
    if (RP.jack) RP.jack.scale.y = 1 + RP.lift * 0.82;
    if (RP.wheelSpin > 0.01) {
      if (RP.wheelGroup) RP.wheelGroup.rotation.z += RP.wheelSpin * dt;
      RP.wheelSpin *= Math.max(0, 1 - dt * 2.6);
    }
    if (RP.cooling > 0) {
      RP.cooling -= dt;
      if (RP.cooling <= 0) {
        RP.cooling = 0; RP.cooled = true; RP.stage = 1;
        rtToast('✅ 温度降下来了，现在可以用扳手打开水箱盖。', 2800);
        RP.uiDirty = true;
      }
    }
    if (RP.selected === 'wrench' && !RP.done) {
      if (RP.wrench) {
        RP.wrench.visible = true;
        if (RP.type === 'tire') RP.wrench.position.set(0, 1.02 + RP.lift * 0.22, 0.6);
        else RP.wrench.position.set(0.36, 1.84, 0.58);
        RP.wrench.rotation.z = RP.wrenchAngle + Math.sin(RP.time * 2.2) * 0.03;
      }
    } else if (RP.wrench) {
      RP.wrench.visible = false;
    }
    if (RP.selected === 'air' && !RP.done) {
      if (RP.nozzle) {
        RP.nozzle.visible = true;
        if (RP.type === 'tire') RP.nozzle.position.set(0.72, 1.06 + RP.lift * 0.22, 0.56);
        else RP.nozzle.position.set(0.92, 1.56, 0.56);
        RP.nozzle.rotation.z = Math.sin(RP.time * 3) * 0.04;
      }
    } else if (RP.nozzle) {
      RP.nozzle.visible = false;
    }
    if (RP.spareAnim > 0) {
      RP.spareAnim = Math.min(1, RP.spareAnim + dt * 1.4);
      if (RP.spare) {
        RP.spare.visible = true;
        const target = new T.Vector3(0, 1.02 + RP.lift * 0.22, 0.42);
        RP.spare.position.lerpVectors(RP.spareStart, target, RP.spareAnim);
        RP.spare.rotation.z = RP.spareAnim * Math.PI * 2;
      }
      if (RP.spareAnim >= 1) {
        RP.spareAnim = 0;
        if (RP.spare) RP.spare.visible = false;
        if (RP.type === 'tire' && RP.wheelGroup) RP.wheelGroup.visible = true;
        rtFinishRepair();
      }
    }
    rtUpdateParticles(dt);
    rtProjectWheel();
    if (RP.uiDirty) { RP.uiDirty = false; rtUpdateRepairUI(); }
  }

  function rtNoop() {}

  rtInitUI();
  if (RT_UI) {
    RT.best = rtReadBest();
    rtUpdateHud();
  }
  window.__dbRoadTrip = {
    version: '1.0.0',
    get RT() { return RT; },
    get RP() { return RP; },
    get UI() { return RT_UI; },
    beginTrip: rtBeginTrip,
    restartTrip: rtRestartTrip,
    beginFault: rtBeginFault,
    selectTool: rtSelectTool,
    useAir: rtUseAir,
    installSpare: rtInstallSpare,
    continueTrip: rtContinueTrip,
    finishRepair: rtFinishRepair,
    turn: rtBoltTurn,
    wheelScreen: rtProjectWheel,
    toolScreen(id) {
      const g = RP.toolGroups[id]; if (!g) return null;
      const v = g.position.clone(); v.y += 0.38; v.project(RP.camera);
      const r = cvs.getBoundingClientRect();
      return { x: (v.x * 0.5 + 0.5) * r.width, y: (-v.y * 0.5 + 0.5) * r.height, valid: v.z < 1 };
    },
    scene: () => RP.scene
  };
  window.__dbRoadTripReady = true;


  /* ---------- 循环与生命周期 ---------- */
  let running = false, started = false, lastT = 0;

  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (w < 2 || h < 2) return false;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (RP.camera) {
      RP.camera.aspect = w / h;
      RP.camera.updateProjectionMatrix();
    }
    return true;
  }

  const layoutGame = resize;
  let wrapHomeParent = null;
  let wrapHomeNext = null;
  let wrapMovedToBody = false;

  /* ---------- 全屏沉浸式布局 / 退出 / 复位 ---------- */
  function enterGameFullscreen() {
    if (!wrap || wrap.classList.contains('game3d-fullscreen')) return;
    /* 关键：父级 .tab 带 transform，fixed 会被困在 Tab 内；挂到 body 才真正铺满视口 */
    if (!wrapMovedToBody) {
      wrapHomeParent = wrap.parentNode;
      wrapHomeNext = wrap.nextSibling;
      document.body.appendChild(wrap);
      wrapMovedToBody = true;
    }
    wrap.classList.add('game3d-fullscreen');
    document.body.classList.add('game3d-fullscreen-open');
    requestAnimationFrame(function () {
      layoutGame();
      setTimeout(function () { if (running || started) layoutGame(); }, 260);
    });
  }

  function leaveGameFullscreen() {
    const wasFull = wrap.classList.contains('game3d-fullscreen');
    wrap.classList.remove('game3d-fullscreen');
    document.body.classList.remove('game3d-fullscreen-open');
    if (wrapMovedToBody) {
      const parent = wrapHomeParent;
      const next = wrapHomeNext;
      if (parent && parent.isConnected) {
        if (next && next.parentNode === parent) parent.insertBefore(wrap, next);
        else parent.appendChild(wrap);
      }
      wrapMovedToBody = false;
      wrapHomeParent = null;
      wrapHomeNext = null;
    }
    if (wasFull) setTimeout(function () { if (gameActive()) layoutGame(); }, 60);
  }

  function resetGameToIdle() {
    RT.active = false; RT.paused = false; RT.over = false;
    RT.endPending = false; RT.distance = 0; RT.faults = 0;
    RP.active = false; RP.done = false; RP.dragging = false;
    race.phase = 'idle';
    car.speed = 0; car.steer = 0; car.rpm = IDLE;
    for (const k in input) input[k] = false;
    started = false;
    stopLoop();
    try { SFX.setActive(false); } catch (e) {}
    const gt = document.getElementById('gameTab');
    if (gt) gt.classList.remove('db-playing', 'db-repairing');
    document.body.classList.remove('db-roadtrip-repairing');
    if (RT_UI) {
      if (RT_UI.repairOverlay) RT_UI.repairOverlay.classList.remove('is-on');
      if (RT_UI.tripEnd) RT_UI.tripEnd.classList.remove('is-on');
      if (RT_UI.tripToast) RT_UI.tripToast.classList.remove('is-on', 'db-trip-hide');
      if (RT_UI.repairContinue) RT_UI.repairContinue.style.display = 'none';
      if (RT_UI.repairSpareBtn) RT_UI.repairSpareBtn.style.display = 'none';
    }
    const finish = document.getElementById('dbFinish');
    if (finish) finish.style.display = 'none';
    const startBtnEl = document.getElementById('dbStartBtn');
    if (startBtnEl) startBtnEl.style.display = '';
    rtResetCar();
    rtUpdateHud();
  }

  function exitGameToHome() {
    resetGameToIdle();
    leaveGameFullscreen();
    if (typeof window.showTab === 'function') window.showTab('home');
  }

  function renderOnce() {
    if (!resize()) return;
    updateVisual();
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);
    camera.position.set(car.pos.x - fx * 11, car.pos.y + 4.6, car.pos.z - fz * 11);
    camLook.set(car.pos.x + fx * 8, car.pos.y + 1.4, car.pos.z + fz * 8);
    camera.lookAt(camLook);
    renderer.render(scene, camera);
  }

  function loop(t) {
    if (!running) return;
    /* 性能：不在赛车 Tab / 画布不可见时挂起循环，回到页面时自动续跑 */
    if (window.DuoBangPerf && !window.DuoBangPerf.allow('race', 'game', wrap)) {
      window.DuoBangPerf.resume('race', loop);
      return;
    }
    const rawDt = Math.max(0, (t - lastT) / 1000);
    const dt = Math.min(rawDt, 0.05);
    lastT = t;
    if (RT.active && !RT.over) {
      if (RP.active) rtUpdateRepair(dt);
      else if (!RT.paused) updatePhysics(dt);
    } else if (!RT.active) {
      updatePhysics(dt);
    }
    updateVisual();
    updateCamera(dt);
    updateHUD();
    SFX.update();
    if (RP.active && RP.scene) renderer.render(RP.scene, RP.camera);
    else renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  function startLoop() {
    if (!started || running) return;
    running = true;
    lastT = performance.now();
    if (window.DuoBangPerf) window.DuoBangPerf.observe('race', wrap);
    requestAnimationFrame(loop);
  }
  function stopLoop() { running = false; }

  const startBtn = document.getElementById('dbStartBtn');
  // 移动端触屏与桌面共用：在用户手势里创建/解锁 AudioContext（浏览器禁止自动播放）
  startBtn.addEventListener('pointerdown', () => { SFX.init(); }, { passive: true });
  startBtn.addEventListener('click', () => {
    started = true;
    enterGameFullscreen();
    startBtn.style.display = 'none';
    SFX.init();
    SFX.setActive(true);
    SFX.showUi();
    if (!resize()) {
      leaveGameFullscreen();
      startBtn.style.display = '';
      started = false;
      return;
    }
    rtBeginTrip();
    document.getElementById('gameTab').classList.add('db-playing');
  });

  const exitBtn = document.getElementById('dbExitGameBtn');
  if (exitBtn) {
    exitBtn.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      exitGameToHome();
    });
  }
  window.addEventListener('keydown', e => {
    if (e.code !== 'Escape' || e.repeat || isTyping()) return;
    if (!wrap.classList.contains('game3d-fullscreen')) return;
    e.preventDefault();
    exitGameToHome();
  });

  // 首次点击页面任意位置时再兜底解锁一次（部分移动端浏览器需要）
  document.addEventListener('pointerdown', () => { if (started) SFX.resume(); }, { passive: true });

  /* ==================== 移动端横屏守护 + 外层滑动隔离 ====================
     只做「显示 / 暂停 / 阻止默认滚动」，不修改任何物理、赛道、计时逻辑。 */
  const landscapeGate = (function () {
    const gameTab = document.getElementById('gameTab');
    const overlay = document.createElement('div');
    overlay.id = 'dbLandscapeGate';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', '横屏提示');
    overlay.innerHTML =
      '<div class="db-lg-box">' +
        '<div class="db-lg-icon">📱</div>' +
        '<h3 class="db-lg-title">🔄 请旋转手机至横屏以获得最佳体验</h3>' +
        '<p class="db-lg-sub">横屏可以看到完整赛道和全部操控按键；竖屏也能玩，但视野会比较窄。</p>' +
        '<button type="button" class="db-lg-continue" id="dbLandscapeContinue">仍然继续</button>' +
      '</div>';
    gameTab.appendChild(overlay);

    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    let dismissed = false;
    const touchCount = (navigator.maxTouchPoints || navigator.msMaxTouchPoints || 0);

    function isMobile() {
      return coarse || touchCount > 0 || Math.min(window.innerWidth, window.innerHeight) <= 900 || window.innerWidth <= 767;
    }
    function isPortrait() { return window.innerHeight >= window.innerWidth; }
    function shouldBlock() { return isMobile() && isPortrait() && !dismissed && gameActive(); }

    function show() {
      overlay.classList.add('show');
      gameTab.classList.add('db-gated');
    }
    function hide() {
      overlay.classList.remove('show');
      gameTab.classList.remove('db-gated');
    }
    // 返回 true 表示本次应该被遮罩拦住
    function sync() {
      if (shouldBlock()) { stopLoop(); show(); return true; }
      hide();
      return false;
    }
    function onViewportChange() {
      if (!gameActive()) return;
      if (shouldBlock()) { stopLoop(); show(); return; }
      hide();
      if (started) startLoop();
    }

    const continueBtn = overlay.querySelector('#dbLandscapeContinue');
    if (continueBtn) {
      continueBtn.addEventListener('click', function () {
        dismissed = true;
        hide();
        if (window.duobangGame) window.duobangGame.show();
      });
    }
    window.addEventListener('orientationchange', function () { setTimeout(onViewportChange, 120); });
    window.addEventListener('resize', duobangThrottle(onViewportChange, 180));

    // 游戏进行中不允许外层页面跟着手指滚动（只阻止默认滚动，不干预物理）
    wrap.addEventListener('touchmove', function (e) {
      if (gameActive() && started && e.cancelable) e.preventDefault();
    }, { passive: false });

    return { sync: sync, hide: hide, shouldBlock: shouldBlock, isMobile: isMobile };
  })();

  // 暴露给 showTab 使用
  window.duobangGame = {
    show() {
      if (landscapeGate.sync()) return;
      if (!resize()) {
        setTimeout(() => window.duobangGame.show(), 60);
        return;
      }
      if (!started) renderOnce();
      else { SFX.setActive(true); startLoop(); }
    },
    hide() {
      resetGameToIdle();
      leaveGameFullscreen();
      stopLoop();
      SFX.setActive(false);
      landscapeGate.hide();
      document.getElementById('gameTab').classList.remove('db-playing');
    },
    resize() {
      if (!layoutGame()) return;
      if (!running && started) renderOnce();
    },
    sfx: SFX
  };

  // 起跑线：把车直接放到闭环赛道 0 号采样点，并朝向赛道前进方向
  const startInfo = nearestTrack(trackSamples[0].p.x, trackSamples[0].p.z, 1);
  car.pos.set(
    trackSamples[0].p.x,
    trackSurfaceHeight(trackSamples[0].p.x, trackSamples[0].p.z, startInfo),
    trackSamples[0].p.z
  );
  car.heading = Math.atan2(-trackSamples[0].tan.x, -trackSamples[0].tan.z);
  car.slopePitch = Math.atan2(
    startInfo.tan.y,
    Math.sqrt(startInfo.tan.x * startInfo.tan.x + startInfo.tan.z * startInfo.tan.z)
  );
  renderOnce();

  window.addEventListener('resize', duobangThrottle(() => {
    if (gameActive()) window.duobangGame.resize();
  }, 200));
})();
