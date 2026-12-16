/* ============================================================
   DuoBang 多帮 · 英标插头与接线原理
   源: index.html 第 23376-25047 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== 英标插头与接线原理（学习中心） ==================== */
(function () {
  'use strict';

  var container = document.getElementById('plug-container');
  if (!container) { return; }

  var hintEl = document.getElementById('plug-hint');
  var labelEl = document.getElementById('plug-label');
  var taskEl = document.getElementById('plug-task');
  var taskMainEl = document.getElementById('plug-task-main');
  var taskSubEl = document.getElementById('plug-task-sub');
  var resetBtn = document.getElementById('plug-reset');
  var powerBtn = document.getElementById('plug-power');
  var tapeBtn = document.getElementById('plug-tape');
  var flashEl = document.getElementById('plug-flash');
  var studyTab = document.getElementById('studyTab');
  var termDescEl = document.getElementById('plug-term-desc');
  var libEl = document.getElementById('plug-terminal-lib');
  var libBackBtn = document.getElementById('plug-lib-back');
  var libButtons = Array.prototype.slice.call(document.querySelectorAll('#plug-terminal-lib .uk-plug-lib-item'));

  if (!window.THREE) {
    if (hintEl) { hintEl.textContent = '⚠️ 3D 引擎加载失败，请检查网络后刷新'; }
    return;
  }
  var THREE = window.THREE;

  var scene = null;
  var camera = null;
  var renderer = null;
  var canvas = null;
  var raycaster = null;
  var pointer = null;
  var initialized = false;

  var interactive = [];
  var hovered = null;
  var labelAnchor = null;

  var cam = { theta: 0.45, phi: 1.02, radius: 8.4, target: null };
  var drag = { active: false, lastX: 0, lastY: 0, moved: 0 };

  var HOVER_EMISSIVE = 0x7a1d1d;

  /* 接线状态：L / N / E 三极是否已正确接好 */
  let connected = { L: false, N: false, E: false };

  var WIRE_KEYS = ['wireL', 'wireN', 'wireE'];
  var WIRE_LINKS = {
    wireL: { flag: 'L', taskName: '棕色火线', role: '火线', must: '棕色线', pinKey: 'pinL', out: [0.94, -0.06, 0.34] },
    wireN: { flag: 'N', taskName: '蓝色零线', role: '零线', must: '蓝色线', pinKey: 'pinN', out: [-0.94, -0.06, 0.34] },
    wireE: { flag: 'E', taskName: '黄绿地线', role: '地线', must: '黄绿线', pinKey: 'pinE', out: [0.34, 0.72, 0.6] }
  };
  var PIN_FLAG = { pinL: 'L', pinN: 'N', pinE: 'E' };

  var wireGroups = {};
  var pins = {};
  var wireDrag = null;
  var plane = null;
  var tweens = [];
  var powered = false;
  var miswired = false;
  var shellMesh = null;
  var powerLight = null;
  var taskTimer = 0;
  var flashTimer = 0;
  var pulseStart = 0;

  /* 电工胶布 / 端子库状态 */
  var DEFAULT_HINT = '👆 拖拽旋转，点击零件查看说明';
  var plugObjects = [];
  var terminalRoot = null;
  var tapeMode = false;
  var taped = { L: false, N: false, E: false };
  var tapeGroups = {};
  var tapeTweens = [];
  var showcase = { active: false, key: null, root: null, prevRadius: 8.4, pickables: [] };
  var terminalHover = null;

  var PARTS = {
    shell: '插头外壳：绝缘阻燃塑料（BS 1363 方形壳体）',
    gland: '电缆护套：灰色橡胶防拉脱结构',
    pin: '插脚：黄铜导电',
    l: '棕色线：火线 Live (L)',
    n: '蓝色线：零线 Neutral (N)',
    e: '黄绿线：地线 Earth (E)',
    terminalL: '黄铜端子：压接棕色火线 L',
    terminalN: '黄铜端子：压接蓝色零线 N',
    terminalE: '黄铜端子：压接黄绿地线 E'
  };

  function makeMaterial(color, metalness, roughness) {
    return new THREE.MeshStandardMaterial({
      color: color,
      metalness: metalness == null ? 0.2 : metalness,
      roughness: roughness == null ? 0.55 : roughness,
      emissive: 0x000000,
      emissiveIntensity: 1
    });
  }

  function makeMesh(geometry, material, x, y, z) {
    var mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function addInteractive(mesh, key, info) {
    mesh.userData.partKey = key;
    mesh.userData.info = info;
    interactive.push(mesh);
    return mesh;
  }

  function addEdges(mesh, color, opacity) {
    var edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry, 24),
      new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opacity == null ? 0.35 : opacity })
    );
    mesh.add(edges);
  }

  function findPart(key) {
    for (var i = 0; i < interactive.length; i++) {
      if (interactive[i].userData.partKey === key) { return interactive[i]; }
    }
    return null;
  }

  /* ---------- 电线 + 黄铜端子 ---------- */
  function buildWire(config) {
    var group = new THREE.Group();
    var length = config.length;
    var radius = config.radius || 0.11;

    var wireMat = makeMaterial(config.color, 0.12, 0.48);
    var wire = makeMesh(new THREE.CylinderGeometry(radius, radius, length, 20, 1), wireMat, 0, 0, 0);
    addInteractive(wire, config.key, config.info);
    group.add(wire);

    if (config.bands) {
      var bandMat = makeMaterial(config.bands, 0.1, 0.5);
      for (var b = 0; b < 6; b++) {
        var band = new THREE.Mesh(
          new THREE.TorusGeometry(radius + 0.004, 0.01, 8, 20),
          bandMat
        );
        band.rotation.x = Math.PI / 2;
        band.position.y = -length / 2 + (b + 0.5) * (length / 6);
        group.add(band);
      }
    }

    var ferruleMat = makeMaterial(0xFFD700, 0.72, 0.26);
    var ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.3, 16), ferruleMat);
    ferrule.position.y = length / 2 - 0.15;
    ferrule.castShadow = true;
    group.add(ferrule);

    var terminalMat = makeMaterial(0xFFD700, 0.75, 0.22);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 12, 28), terminalMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = length / 2 + 0.07;
    ring.castShadow = true;
    addInteractive(ring, config.terminalKey, config.terminalInfo);
    group.add(ring);

    group.position.set(config.position[0], config.position[1], config.position[2]);
    group.rotation.set(config.rotation[0], config.rotation[1], config.rotation[2]);
    group.userData.wireKey = config.key;
    group.userData.ringOffset = length / 2 + 0.07;
    group.userData.wireLength = length;
    group.userData.home = {
      position: group.position.clone(),
      quaternion: group.quaternion.clone()
    };
    wireGroups[config.key] = group;
    return group;
  }

  /* ---------- 场景搭建 ---------- */
  function buildScene() {
    cam.target = new THREE.Vector3(0, -0.15, 0.35);

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));

    var dir = new THREE.DirectionalLight(0xffffff, 1.0);
    dir.position.set(5.5, 9.5, 6.5);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -7;
    dir.shadow.camera.right = 7;
    dir.shadow.camera.top = 7;
    dir.shadow.camera.bottom = -7;
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 30;
    dir.shadow.bias = -0.0006;
    scene.add(dir);

    var floor = makeMesh(
      new THREE.CircleGeometry(4.4, 64),
      makeMaterial(0x0d1218, 0.15, 0.95),
      0, -1.7, 0
    );
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;
    scene.add(floor);

    var grid = new THREE.GridHelper(9.0, 22, 0x1d3a45, 0x142832);
    grid.position.y = -1.69;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    scene.add(grid);

    powerLight = new THREE.PointLight(0x8effc0, 0, 7);
    powerLight.position.set(0, -0.1, 0.9);
    scene.add(powerLight);

    terminalRoot = new THREE.Group();
    terminalRoot.visible = false;
    scene.add(terminalRoot);

    /* ----- 插头主体：浅灰方形外壳，散落拆解状态 ----- */
    var body = makeMesh(
      new THREE.BoxGeometry(2.6, 2.6, 1.15),
      makeMaterial(0xeeeeee, 0.28, 0.42),
      0, -0.35, 0
    );
    addInteractive(body, 'shell', PARTS.shell);
    shellMesh = body;
    addEdges(body, 0x9aa8b4, 0.5);
    scene.add(body);
    plugObjects.push(body);

    var facePlate = makeMesh(
      new THREE.BoxGeometry(2.08, 2.08, 0.05),
      makeMaterial(0x141a1f, 0.15, 0.9),
      0, -0.35, 0.59
    );
    scene.add(facePlate);
    plugObjects.push(facePlate);


    var gland = makeMesh(
      new THREE.CylinderGeometry(0.24, 0.3, 0.7, 20),
      makeMaterial(0xd8d8d8, 0.2, 0.55),
      0, -0.35, -0.92
    );
    gland.rotation.x = Math.PI / 2;
    addInteractive(gland, 'gland', PARTS.gland);
    scene.add(gland);
    plugObjects.push(gland);

    /* ----- 三个插脚：L 偏右、N 偏左、E 正上方偏后 ----- */
    var pinDefs = [
      { key: 'pinL', flag: 'L', x: 0.78, y: -0.72, z: 1.0, w: 0.26, h: 0.6, d: 0.92 },
      { key: 'pinN', flag: 'N', x: -0.78, y: -0.72, z: 1.0, w: 0.26, h: 0.6, d: 0.92 },
      { key: 'pinE', flag: 'E', x: 0, y: 0.52, z: 0.92, w: 0.34, h: 0.34, d: 1.06 }
    ];
    for (var p = 0; p < pinDefs.length; p++) {
      var cfg = pinDefs[p];
      var pin = makeMesh(
        new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d),
        makeMaterial(0xb87333, 0.3, 0.4),
        cfg.x, cfg.y, cfg.z
      );
      addInteractive(pin, cfg.key, PARTS.pin);
      pins[cfg.key] = {
        mesh: pin,
        flag: cfg.flag,
        tip: new THREE.Vector3(cfg.x, cfg.y, cfg.z + cfg.d / 2)
      };
      scene.add(pin);
      plugObjects.push(pin);
    }

    /* ----- 三根电线 + 黄铜端子 ----- */
    var wireLGroup = buildWire({
      key: 'wireL', terminalKey: 'terminalL',
      color: 0x8B4513, info: PARTS.l, terminalInfo: PARTS.terminalL,
      length: 1.9,
      position: [2.2, -1.45, 1.35],
      rotation: [0, -0.3, -Math.PI / 2]
    });
    scene.add(wireLGroup);
    plugObjects.push(wireLGroup);

    var wireNGroup = buildWire({
      key: 'wireN', terminalKey: 'terminalN',
      color: 0x0000FF, info: PARTS.n, terminalInfo: PARTS.terminalN,
      length: 1.9,
      position: [-2.2, -1.45, 1.35],
      rotation: [0, 0.3, Math.PI / 2]
    });
    scene.add(wireNGroup);
    plugObjects.push(wireNGroup);

    var wireEGroup = buildWire({
      key: 'wireE', terminalKey: 'terminalE',
      color: 0x008000, bands: 0xf2dc4a,
      info: PARTS.e, terminalInfo: PARTS.terminalE,
      length: 1.7,
      position: [0, -1.5, 2.45],
      rotation: [0, -0.16, -Math.PI / 2]
    });
    scene.add(wireEGroup);
    plugObjects.push(wireEGroup);
  }

  /* ---------- 相机 / 投影 ---------- */
  function updateCamera() {
    if (!camera) { return; }
    var sinPhi = Math.sin(cam.phi);
    camera.position.set(
      cam.target.x + cam.radius * sinPhi * Math.sin(cam.theta),
      cam.target.y + cam.radius * Math.cos(cam.phi),
      cam.target.z + cam.radius * sinPhi * Math.cos(cam.theta)
    );
    camera.lookAt(cam.target);
  }

  function updateLabelPosition() {
    if (!labelAnchor || !labelEl || !camera) { return; }
    var v = new THREE.Vector3();
    labelAnchor.getWorldPosition(v);
    v.project(camera);
    var w = container.clientWidth;
    var h = container.clientHeight;
    if (v.z > 1) {
      labelEl.style.display = 'none';
      return;
    }
    if (labelEl.textContent) { labelEl.style.display = 'block'; }
    var x = (v.x * 0.5 + 0.5) * w;
    var y = (-v.y * 0.5 + 0.5) * h;
    var halfW = (labelEl.offsetWidth || 120) / 2 + 10;
    var labH = labelEl.offsetHeight || 30;
    x = Math.max(halfW, Math.min(w - halfW, x));
    y = Math.max(labH * 1.36 + 8, Math.min(h - 10, y));
    labelEl.style.left = x + 'px';
    labelEl.style.top = y + 'px';
    labelEl.style.transform = 'translate(-50%, -135%)';
  }

  /* ---------- 高亮 / 拾取 / 标签 ---------- */
  function setHover(mesh) {
    if (hovered === mesh) { return; }
    if (hovered) { restoreMeshEmissive(hovered); }
    hovered = mesh || null;
    if (hovered) {
      var hoverWire = wireOfPart(hovered.userData.partKey);
      if (hoverWire && isWireDone(hoverWire)) {
        hovered.material.emissive.setHex(0x2fe07a);
        hovered.material.emissiveIntensity = 1;
      } else {
        hovered.material.emissive.setHex(HOVER_EMISSIVE);
        hovered.material.emissiveIntensity = 1;
      }
    }
    if (canvas && !wireDrag && !drag.active) { canvas.style.cursor = hovered ? 'pointer' : 'grab'; }
  }

  function updatePointer(clientX, clientY) {
    if (!pointer) { return; }
    var rect = container.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pickPart(clientX, clientY) {
    if (!raycaster || !camera) { return null; }
    if (showcase.active) { return null; }
    updatePointer(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(interactive, false);
    return hits.length ? hits[0].object : null;
  }

  function selectPart(mesh) {
    labelAnchor = mesh || null;
    if (!labelEl) { return; }
    if (!labelAnchor) {
      labelEl.style.display = 'none';
      labelEl.textContent = '';
      return;
    }
    labelEl.textContent = labelAnchor.userData.info;
    labelEl.style.display = 'block';
    updateLabelPosition();
  }

  function isInsideCanvas(clientX, clientY) {
    var rect = container.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }

  function handleClick(clientX, clientY) {
    selectPart(pickPart(clientX, clientY));
  }

  /* ==================== 接线闯关玩法 ==================== */
  function clampNumber(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function wireOfPart(partKey) {
    if (partKey === 'wireL' || partKey === 'terminalL') { return 'wireL'; }
    if (partKey === 'wireN' || partKey === 'terminalN') { return 'wireN'; }
    if (partKey === 'wireE' || partKey === 'terminalE') { return 'wireE'; }
    return null;
  }

  function isWireDone(wireKey) {
    var def = WIRE_LINKS[wireKey];
    return !!(def && connected[def.flag]);
  }

  function setWireEmissive(wireKey, hex, intensity) {
    var targets = [findPart(wireKey), findPart('terminal' + wireKey.slice(4))];
    for (var i = 0; i < targets.length; i++) {
      if (targets[i] && targets[i].material) {
        targets[i].material.emissive.setHex(hex);
        targets[i].material.emissiveIntensity = intensity;
      }
    }
  }

  function restoreWireEmissive(wireKey) {
    if (isWireDone(wireKey)) { setWireEmissive(wireKey, 0x18b35a, 0.85); }
    else { setWireEmissive(wireKey, 0x000000, 0); }
  }

  function restoreMeshEmissive(mesh) {
    if (!mesh || !mesh.material) { return; }
    var wireKey = wireOfPart(mesh.userData.partKey);
    if (wireKey && isWireDone(wireKey)) {
      mesh.material.emissive.setHex(0x18b35a);
      mesh.material.emissiveIntensity = 0.85;
      return;
    }
    if (mesh.userData.partKey === 'shell' && powered) {
      mesh.material.emissive.setHex(0x2ad06a);
      mesh.material.emissiveIntensity = 0.62;
      return;
    }
    mesh.material.emissive.setHex(0x000000);
    mesh.material.emissiveIntensity = 0;
  }

  function terminalWorld(wireKey) {
    var ring = findPart('terminal' + wireKey.slice(4));
    if (!ring) { return null; }
    var point = new THREE.Vector3();
    ring.getWorldPosition(point);
    return point;
  }

  function wireSegmentDistance(wireKey, point) {
    var group = wireGroups[wireKey];
    if (!group || !point) { return Infinity; }
    var half = (group.userData.wireLength || 2.1) / 2;
    var a = new THREE.Vector3(0, half, 0).applyQuaternion(group.quaternion).add(group.position);
    var b = new THREE.Vector3(0, -half, 0).applyQuaternion(group.quaternion).add(group.position);
    var ab = b.clone().sub(a);
    var lenSq = ab.lengthSq() || 1;
    var t = Math.max(0, Math.min(1, point.clone().sub(a).dot(ab) / lenSq));
    return point.distanceTo(a.addScaledVector(ab, t));
  }

  function pinNearPoint(point) {
    var keys = ['pinL', 'pinN', 'pinE'];
    var best = null;
    for (var i = 0; i < keys.length; i++) {
      var dist = point.distanceTo(pins[keys[i]].tip);
      if (!best || dist < best.dist) { best = { key: keys[i], flag: PIN_FLAG[keys[i]], dist: dist }; }
    }
    return best;
  }

  function pinNearScreen(clientX, clientY, radiusPx) {
    if (!initialized) { return null; }
    var keys = ['pinL', 'pinN', 'pinE'];
    var best = null;
    for (var i = 0; i < keys.length; i++) {
      var sp = worldToScreen(pins[keys[i]].tip.clone());
      if (!sp) { continue; }
      var d = Math.sqrt(Math.pow(sp.x - clientX, 2) + Math.pow(sp.y - clientY, 2));
      if (d <= radiusPx && (!best || d < best.dist)) {
        best = { key: keys[i], flag: PIN_FLAG[keys[i]], dist: d };
      }
    }
    return best;
  }

  function nearestPinInfo(point) {
    if (!point) { return null; }
    var keys = ['pinL', 'pinN', 'pinE'];
    var best = null;
    for (var i = 0; i < keys.length; i++) {
      var tip = pins[keys[i]].tip;
      var dist = point.distanceTo(tip);
      if (!best || dist < best.dist) {
        best = { key: keys[i], flag: PIN_FLAG[keys[i]], dist: dist };
      }
    }
    return best;
  }

  function doneCount() {
    return (connected.L ? 1 : 0) + (connected.N ? 1 : 0) + (connected.E ? 1 : 0);
  }

  function nextWire() {
    for (var i = 0; i < WIRE_KEYS.length; i++) {
      if (!isWireDone(WIRE_KEYS[i])) { return WIRE_KEYS[i]; }
    }
    return null;
  }

  function taskFor(wireKey) {
    var def = WIRE_LINKS[wireKey];
    return '任务：将' + def.taskName + '接入 ' + def.flag + ' 极';
  }

  function setTask(main, sub, tone) {
    if (taskMainEl) { taskMainEl.textContent = main; }
    if (taskSubEl) { taskSubEl.textContent = sub || ''; }
    if (taskEl) { taskEl.className = 'uk-plug-task' + (tone ? ' is-' + tone : ''); }
  }

  function updateTask() {
    if (showcase.active) { return; }
    var wireKey = nextWire();
    if (tapeMode) {
      if (tapedCount() === 3) {
        setTask('🎉 绝缘处理完美，符合安全规范！', '三根接头都已包好绝缘胶布', 'ok');
        return;
      }
      setTask('🎗️ 缠胶布模式', '已绝缘 ' + tapedCount() + '/3 · 点击已接好的接头包裹绝缘', '');
      return;
    }
    if (!wireKey) {
      if (tapedCount() === 3) {
        setTask('🎉 绝缘处理完美，符合安全规范！', '已完成 3/3 · 点击「⚡ 通电测试」验证电路', 'ok');
      } else {
        setTask('🎉 三根线已接好，点击「⚡ 通电测试」', '已完成 3/3 · 可用「🎗️ 电工胶布」做绝缘处理', 'ok');
      }
      return;
    }
    setTask(taskFor(wireKey), '已完成 ' + doneCount() + '/3 · 拖拽电线端子到对应插脚', '');
  }

  function scheduleTaskRefresh(delay) {
    clearTimeout(taskTimer);
    taskTimer = setTimeout(updateTask, delay || 1800);
  }

  function flashScreen() {
    if (!flashEl) { return; }
    clearTimeout(flashTimer);
    flashEl.classList.remove('is-flash');
    void flashEl.offsetWidth;
    flashEl.classList.add('is-flash');
    flashTimer = setTimeout(function () { flashEl.classList.remove('is-flash'); }, 560);
  }

  function shakeScreen() {
    if (!container) { return; }
    container.classList.remove('is-shaking');
    void container.offsetWidth;
    container.classList.add('is-shaking');
    setTimeout(function () { container.classList.remove('is-shaking'); }, 640);
    flashScreen();
  }

  function setPinLit(pinKey, on) {
    var pin = pins[pinKey];
    if (!pin) { return; }
    if (on) {
      pin.mesh.material.emissive.setHex(0x0f7a37);
      pin.mesh.material.emissiveIntensity = 0.9;
    } else {
      pin.mesh.material.emissive.setHex(0x000000);
      pin.mesh.material.emissiveIntensity = 0;
    }
  }

  function clearPinLights() {
    setPinLit('pinL', false);
    setPinLit('pinN', false);
    setPinLit('pinE', false);
  }

  function screenToPlane(clientX, clientY, point) {
    if (!plane || !camera || !raycaster) { return null; }
    updatePointer(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    var dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    plane.setFromNormalAndCoplanarPoint(dir, point);
    var hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, hit)) { return null; }
    return hit;
  }

  function beginWireDrag(wireKey, clientX, clientY) {
    var group = wireGroups[wireKey];
    if (!group || isWireDone(wireKey)) { return false; }
    var hit = screenToPlane(clientX, clientY, group.position);
    if (!hit) { return false; }
    wireDrag = {
      key: wireKey,
      group: group,
      startPos: group.position.clone(),
      startHit: hit,
      startQuat: group.quaternion.clone(),
      moved: 0,
      lastX: clientX,
      lastY: clientY
    };
    group.scale.setScalar(1.1);
    setWireEmissive(wireKey, 0xff8a1f, 1.0);
    selectPart(null);
    setHover(null);
    clearPinLights();
    if (canvas) { canvas.style.cursor = 'grabbing'; }
    return true;
  }

  function moveWireDrag(clientX, clientY) {
    if (!wireDrag) { return; }
    var hit = screenToPlane(clientX, clientY, wireDrag.startPos);
    if (!hit) { return; }
    var next = wireDrag.startPos.clone().add(hit.sub(wireDrag.startHit));
    next.x = clampNumber(next.x, -6.5, 6.5);
    next.y = clampNumber(next.y, -2.6, 4.2);
    next.z = clampNumber(next.z, -3, 7);
    wireDrag.group.position.copy(next);
    wireDrag.group.quaternion.copy(wireDrag.startQuat);
    var near = pinNearScreen(clientX, clientY, 30);
    if (!near) {
      var terminalNear = nearestPinInfo(terminalWorld(wireDrag.key));
      if (terminalNear && terminalNear.dist < 1.5) { near = terminalNear; }
    }
    if (!near) {
      var wireNear = null;
      var flags = ['L', 'N', 'E'];
      for (var i = 0; i < flags.length; i++) {
        var pinKey = flags[i] === 'L' ? 'pinL' : (flags[i] === 'N' ? 'pinN' : 'pinE');
        var d = wireSegmentDistance(wireDrag.key, pins[pinKey].tip);
        if (d < 0.9 && (!wireNear || d < wireNear.dist)) {
          wireNear = { key: pinKey, flag: PIN_FLAG[pinKey], dist: d };
        }
      }
      if (wireNear) { near = wireNear; }
    }
    clearPinLights();
    if (near) { setPinLit(near.key, true); }
  }

  function tweenWire(group, targetPos, targetQuat, duration) {
    for (var i = tweens.length - 1; i >= 0; i--) {
      if (tweens[i].group === group) { tweens.splice(i, 1); }
    }
    tweens.push({
      group: group,
      fromPos: group.position.clone(),
      toPos: targetPos.clone(),
      fromQuat: group.quaternion.clone(),
      toQuat: targetQuat.clone(),
      start: performance.now(),
      duration: duration || 460
    });
  }

  function updateTweens(now) {
    for (var i = tweens.length - 1; i >= 0; i--) {
      var t = tweens[i];
      var k = Math.min(1, (now - t.start) / t.duration);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      t.group.position.lerpVectors(t.fromPos, t.toPos, e);
      t.group.quaternion.copy(t.fromQuat).slerp(t.toQuat, e);
      if (k >= 1) { tweens.splice(i, 1); }
    }
  }

  function attachWire(wireKey) {
    var group = wireGroups[wireKey];
    var def = WIRE_LINKS[wireKey];
    var pin = pins[def.pinKey];
    if (!group || !pin) { return; }
    var out = new THREE.Vector3(def.out[0], def.out[1], def.out[2]).normalize();
    var offset = group.userData.ringOffset || 1.02;
    var targetPos = pin.tip.clone().addScaledVector(out, offset);
    var targetQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      out.clone().multiplyScalar(-1)
    );
    tweenWire(group, targetPos, targetQuat, 540);
  }

  function returnWireHome(wireKey) {
    var group = wireGroups[wireKey];
    if (group && group.userData.home) {
      tweenWire(group, group.userData.home.position, group.userData.home.quaternion, 440);
    }
  }

  function connectWire(wireKey) {
    connected[WIRE_LINKS[wireKey].flag] = true;
    setWireEmissive(wireKey, 0x18b35a, 0.85);
    attachWire(wireKey);
    var nextKey = nextWire();
    setTask(
      '✅ ' + WIRE_LINKS[wireKey].flag + ' 极连接正确',
      nextKey
        ? '已完成 ' + doneCount() + '/3 · 下一步：' + taskFor(nextKey).replace('任务：', '')
        : '已完成 3/3 · 点击「⚡ 通电测试」',
      'ok'
    );
    scheduleTaskRefresh(1900);
  }

  function failWire(wireKey) {
    var def = WIRE_LINKS[wireKey];
    flashScreen();
    setTask(
      '❌ 错误！' + def.flag + ' 极（' + def.role + '）必须接' + def.must,
      '接线失败 · 线材已弹回原位，请重新接入',
      'err'
    );
    returnWireHome(wireKey);
    restoreWireEmissive(wireKey);
  }

  function endWireDrag(clientX, clientY) {
    if (!wireDrag) { return; }
    var dragState = wireDrag;
    wireDrag = null;
    clearPinLights();
    dragState.group.scale.setScalar(1);
    if (canvas) { canvas.style.cursor = 'grab'; }
    if (dragState.moved <= 6) {
      restoreMeshEmissive(findPart(dragState.key));
      selectPart(findPart(dragState.key));
      return;
    }
    var snap = pinNearScreen(clientX, clientY, 48);
    if (!snap) {
      var terminalNear = nearestPinInfo(terminalWorld(dragState.key));
      if (terminalNear && terminalNear.dist < 2.0) { snap = terminalNear; }
    }
    if (!snap) {
      var flags = ['L', 'N', 'E'];
      for (var i = 0; i < flags.length; i++) {
        var pinKey = flags[i] === 'L' ? 'pinL' : (flags[i] === 'N' ? 'pinN' : 'pinE');
        var d = wireSegmentDistance(dragState.key, pins[pinKey].tip);
        if (d < 1.2 && (!snap || d < snap.dist)) {
          snap = { key: pinKey, flag: PIN_FLAG[pinKey], dist: d };
        }
      }
    }
    if (!snap) {
      returnWireHome(dragState.key);
      restoreWireEmissive(dragState.key);
      updateTask();
      if (taskSubEl) { taskSubEl.textContent = '未吸附到插脚 · 已放回原位，请重新尝试'; }
      return;
    }
    if (snap.flag === WIRE_LINKS[dragState.key].flag) { connectWire(dragState.key); }
    else { failWire(dragState.key); }
  }

  function resetWiring() {
    if (!initialized) { return; }
    if (showcase.active) { exitShowcase(true); }
    clearTimeout(taskTimer);
    clearTimeout(flashTimer);
    tapeMode = false;
    syncTapeButton();
    setHintText(DEFAULT_HINT);
    removeTapes();
    terminalHover = null;
    tweens.length = 0;
    if (wireDrag) {
      wireDrag.group.scale.setScalar(1);
      wireDrag = null;
    }
    clearPinLights();
    for (var i = 0; i < WIRE_KEYS.length; i++) {
      var wireKey = WIRE_KEYS[i];
      var group = wireGroups[wireKey];
      connected[WIRE_LINKS[wireKey].flag] = false;
      if (group) {
        group.scale.setScalar(1);
        tweenWire(group, group.userData.home.position, group.userData.home.quaternion, 480);
      }
      setWireEmissive(wireKey, 0x000000, 0);
    }
    powered = false;
    miswired = false;
    if (shellMesh) {
      shellMesh.material.emissive.setHex(0x000000);
      shellMesh.material.emissiveIntensity = 0;
    }
    if (powerLight) { powerLight.intensity = 0; }
    if (flashEl) { flashEl.classList.remove('is-flash'); }
    if (container) { container.classList.remove('is-shaking'); }
    if (canvas) { canvas.style.cursor = 'grab'; }
    selectPart(null);
    setHover(null);
    updateTask();
  }

  function powerTest() {
    if (!initialized) { return; }
    if (showcase.active) { exitShowcase(true); }
    clearTimeout(taskTimer);
    if (miswired) {
      powered = false;
      shakeScreen();
      setTask('💥 短路！接线错误引发爆炸', '请点击「🔄 重置线材」后重新接线', 'err');
      return;
    }
    if (connected.L && connected.N && connected.E) {
      powered = true;
      pulseStart = performance.now();
      if (shellMesh) {
        shellMesh.material.emissive.setHex(0x2ad06a);
        shellMesh.material.emissiveIntensity = 0.62;
      }
      if (powerLight) { powerLight.intensity = 1.0; }
      setTask('🎉 电路接通，测试成功！', '230V ~ 50Hz · 13A · 三极接线正确', 'ok');
      return;
    }
    powered = false;
    setTask('⚠️ 请先完成所有接线', '已完成 ' + doneCount() + '/3 · 还需接入 ' + (3 - doneCount()) + ' 根', 'warn');
    scheduleTaskRefresh(2200);
  }

  /* ==================== 电工胶布绝缘 ==================== */
  var TAPE_HINT = '🎗️ 点击接头即可缠胶布';

  function disposeGroup(root) {
    if (!root) { return; }
    root.traverse(function (o) {
      if (o.geometry) { o.geometry.dispose(); }
      if (o.material) {
        if (o.material.map) { o.material.map.dispose(); }
        o.material.dispose();
      }
    });
  }

  function flagWireKey(flag) {
    for (var i = 0; i < WIRE_KEYS.length; i++) {
      if (WIRE_LINKS[WIRE_KEYS[i]].flag === flag) { return WIRE_KEYS[i]; }
    }
    return null;
  }

  function tapeFlagOfPart(partKey) {
    if (!partKey) { return null; }
    var wk = wireOfPart(partKey);
    if (wk) { return WIRE_LINKS[wk].flag; }
    if (PIN_FLAG[partKey]) { return PIN_FLAG[partKey]; }
    return null;
  }

  function tapedCount() {
    return (taped.L ? 1 : 0) + (taped.N ? 1 : 0) + (taped.E ? 1 : 0);
  }

  function syncTapeButton() {
    if (!tapeBtn) { return; }
    if (tapeMode) { tapeBtn.classList.add('is-active'); }
    else { tapeBtn.classList.remove('is-active'); }
  }

  function setHintText(text) {
    if (hintEl) { hintEl.textContent = text; }
  }

  function tapeJoint(flag) {
    if (!connected[flag] || taped[flag]) { return false; }
    var wireKey = flagWireKey(flag);
    var def = WIRE_LINKS[wireKey];
    var pin = def ? pins[def.pinKey] : null;
    if (!def || !pin) { return false; }
    var out = new THREE.Vector3(def.out[0], def.out[1], def.out[2]).normalize();
    var group = new THREE.Group();
    var wrapMat = makeMaterial(0x14161c, 0.05, 0.92);
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.238, 0.52, 24, 1), wrapMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    var ridgeMat = makeMaterial(0x2a313a, 0.1, 0.78);
    for (var i = -1; i <= 1; i++) {
      var ridge = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.015, 8, 24), ridgeMat);
      ridge.rotation.x = Math.PI / 2;
      ridge.position.y = i * 0.17;
      group.add(ridge);
    }
    group.position.copy(pin.tip).addScaledVector(out, 0.09);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
    group.userData.flag = flag;
    group.scale.set(1, 0.02, 1);
    scene.add(group);
    tapeGroups[flag] = group;
    taped[flag] = true;
    tapeTweens.push({ group: group, start: performance.now(), duration: 460 });
    setWireEmissive(wireKey, 0x18b35a, 0.85);
    afterTape(flag);
    return true;
  }

  function afterTape(flag) {
    var n = tapedCount();
    clearTimeout(taskTimer);
    if (n === 3 && doneCount() === 3) {
      tapeMode = false;
      syncTapeButton();
      setHintText(DEFAULT_HINT);
      setTask('🎉 绝缘处理完美，符合安全规范！', '已完成 3/3 · 点击「⚡ 通电测试」验证电路', 'ok');
      return;
    }
    setTask('✅ ' + flag + ' 极接头已绝缘', '胶布 ' + n + '/3 · 已接好的接头可继续缠胶布', 'ok');
    scheduleTaskRefresh(2400);
  }

  function updateTapeTweens(now) {
    for (var i = tapeTweens.length - 1; i >= 0; i--) {
      var t = tapeTweens[i];
      if (!t.group || !t.group.parent) { tapeTweens.splice(i, 1); continue; }
      var k = Math.min(1, (now - t.start) / t.duration);
      var e = 1 - Math.pow(1 - k, 3);
      t.group.scale.y = 0.02 + 0.98 * e;
      if (k >= 1) { tapeTweens.splice(i, 1); }
    }
  }

  function removeTapes() {
    for (var flag in tapeGroups) {
      if (!Object.prototype.hasOwnProperty.call(tapeGroups, flag)) { continue; }
      var g = tapeGroups[flag];
      if (g && g.parent) { g.parent.remove(g); }
      disposeGroup(g);
    }
    tapeGroups = {};
    tapeTweens.length = 0;
    taped.L = false;
    taped.N = false;
    taped.E = false;
  }

  function toggleTapeMode() {
    if (!initialized) { return; }
    if (showcase.active) { exitShowcase(true); }
    if (tapeMode) {
      tapeMode = false;
      syncTapeButton();
      setHintText(DEFAULT_HINT);
      setHover(null);
      updateTask();
      return;
    }
    if (doneCount() === 0) {
      setHintText(DEFAULT_HINT);
      setTask('⚠️ 请先接线再缠胶布', '拖拽电线端子接到对应插脚后，再点「🎗️ 电工胶布」', 'warn');
      scheduleTaskRefresh(2200);
      return;
    }
    if (tapedCount() === 3) {
      setTask('🎉 绝缘处理完美，符合安全规范！', '三根接头都已包好绝缘胶布', 'ok');
      return;
    }
    tapeMode = true;
    syncTapeButton();
    setHintText(TAPE_HINT);
    selectPart(null);
    setHover(null);
    clearTimeout(taskTimer);
    setTask('🎗️ 缠胶布模式', '已绝缘 ' + tapedCount() + '/3 · 点击已接好的接头包裹绝缘', '');
  }

  /* ==================== 黄铜端子库 ==================== */
  var TERMINAL_ITEMS = {
    ring: { name: '圆环端子', en: 'Ring Terminal', use: '通过螺丝固定在接线柱上，接触面积最大，抗振动不易松脱。' },
    spade: { name: '插片端子', en: 'Spade Terminal', use: '插入簧片式插座即可导通，便于快速拆装与检修。' },
    nut: { name: '压线帽', en: 'Wire Nut', use: '把多股线头并拢后旋入压紧，适合家庭照明等小电流接线。' },
    butt: { name: '裸铜压接端子', en: 'Butt Connector', use: '用压线钳把两段导线冷压接续，机械强度高、免焊接。' }
  };

  function buildTerminalModel(key) {
    if (!terminalRoot) { return null; }
    while (terminalRoot.children.length) {
      var old = terminalRoot.children[0];
      terminalRoot.remove(old);
      disposeGroup(old);
    }
    showcase.pickables = [];
    var root = new THREE.Group();
    var mat = makeMaterial(0xb87333, 0.5, 0.34);

    function add(geo, x, y, z) {
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    }

    if (key === 'ring') {
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.95, 22), 0, -0.5, 0);
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 22), 0, -0.02, 0);
      add(new THREE.BoxGeometry(0.3, 0.46, 0.16), 0, 0.24, 0);
      add(new THREE.TorusGeometry(0.42, 0.13, 14, 32), 0, 0.74, 0);
    } else if (key === 'spade') {
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.95, 22), 0, -0.5, 0);
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 22), 0, -0.02, 0);
      add(new THREE.BoxGeometry(0.24, 0.36, 0.14), 0, 0.16, 0);
      add(new THREE.BoxGeometry(0.68, 0.3, 0.16), 0, 0.42, 0);
      add(new THREE.BoxGeometry(0.15, 0.56, 0.14), -0.2, 0.82, 0);
      add(new THREE.BoxGeometry(0.15, 0.56, 0.14), 0.2, 0.82, 0);
    } else if (key === 'nut') {
      add(new THREE.CylinderGeometry(0.5, 0.24, 1.3, 26), 0, 0.12, 0);
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 22), 0, 0.8, 0);
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 22), 0, -0.56, 0);
      var ribDefs = [[0.58, 0.44], [0.26, 0.37], [-0.06, 0.31], [-0.34, 0.26]];
      for (var i = 0; i < ribDefs.length; i++) {
        var rib = new THREE.Mesh(new THREE.TorusGeometry(ribDefs[i][1], 0.032, 8, 26), mat);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = ribDefs[i][0];
        rib.castShadow = true;
        root.add(rib);
      }
      root.scale.setScalar(1.22);
    } else {
      add(new THREE.CylinderGeometry(0.2, 0.2, 1.9, 24), 0, 0, 0);
      add(new THREE.CylinderGeometry(0.235, 0.235, 0.2, 24), 0, 0, 0);
      add(new THREE.CylinderGeometry(0.205, 0.205, 0.09, 24), 0, 0.93, 0);
      add(new THREE.CylinderGeometry(0.205, 0.205, 0.09, 24), 0, -0.93, 0);
      var ringYs = [-0.62, 0.62];
      for (var r = 0; r < ringYs.length; r++) {
        var rg = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.042, 8, 26), mat);
        rg.rotation.x = Math.PI / 2;
        rg.position.y = ringYs[r];
        rg.castShadow = true;
        root.add(rg);
      }
    }

    root.userData.mat = mat;
    root.position.set(0, -0.12, 0.42);
    root.rotation.y = 0.6;
    root.traverse(function (o) { if (o.isMesh) { showcase.pickables.push(o); } });
    terminalRoot.add(root);
    terminalRoot.visible = true;
    showcase.root = root;
    return root;
  }

  function updateLibUI() {
    if (libEl) {
      if (showcase.active) { libEl.classList.add('is-open'); }
      else { libEl.classList.remove('is-open'); }
    }
    for (var i = 0; i < libButtons.length; i++) {
      var btn = libButtons[i];
      if (showcase.active && btn.getAttribute('data-key') === showcase.key) { btn.classList.add('is-active'); }
      else { btn.classList.remove('is-active'); }
    }
  }

  function setPlugVisible(visible) {
    for (var i = 0; i < plugObjects.length; i++) { plugObjects[i].visible = visible; }
    for (var flag in tapeGroups) {
      if (Object.prototype.hasOwnProperty.call(tapeGroups, flag) && tapeGroups[flag]) {
        tapeGroups[flag].visible = visible;
      }
    }
  }

  function showTerminal(key) {
    if (!initialized || !TERMINAL_ITEMS[key]) { return; }
    if (showcase.active && showcase.key === key) { exitShowcase(); return; }
    if (showcase.active) { exitShowcase(true); }
    if (tapeMode) {
      tapeMode = false;
      syncTapeButton();
    }
    selectPart(null);
    setHover(null);
    clearTimeout(taskTimer);
    showcase.active = true;
    showcase.key = key;
    showcase.prevRadius = cam.radius;
    buildTerminalModel(key);
    setPlugVisible(false);
    cam.radius = 6.3;
    updateCamera();
    if (termDescEl) {
      termDescEl.textContent = TERMINAL_ITEMS[key].name + '：' + TERMINAL_ITEMS[key].use;
      termDescEl.classList.add('is-show');
    }
    updateLibUI();
    setHintText('👆 拖拽旋转 · 右侧可切换');
    setTask('🔧 端子库 · ' + TERMINAL_ITEMS[key].name, TERMINAL_ITEMS[key].en + ' · 模型缓慢自转，可拖拽旋转', '');
  }

  function exitShowcase(silent) {
    if (!showcase.active) { return; }
    showcase.active = false;
    if (terminalRoot) {
      terminalRoot.visible = false;
      while (terminalRoot.children.length) {
        var old = terminalRoot.children[0];
        terminalRoot.remove(old);
        disposeGroup(old);
      }
    }
    showcase.key = null;
    showcase.root = null;
    showcase.pickables = [];
    setPlugVisible(true);
    cam.radius = showcase.prevRadius || 8.4;
    updateCamera();
    if (termDescEl) {
      termDescEl.classList.remove('is-show');
      termDescEl.textContent = '';
    }
    updateLibUI();
    terminalHover = null;
    if (canvas) { canvas.style.cursor = 'grab'; }
    setHintText(tapeMode ? TAPE_HINT : DEFAULT_HINT);
    if (!silent) { updateTask(); }
  }

  function updateTerminalHover(clientX, clientY) {
    if (!showcase.active || !showcase.root) { return; }
    updatePointer(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(showcase.pickables, false);
    var mat = showcase.root.userData.mat;
    if (hits.length) {
      terminalHover = showcase.key;
      if (canvas) { canvas.style.cursor = 'pointer'; }
      if (mat) {
        mat.emissive.setHex(HOVER_EMISSIVE);
        mat.emissiveIntensity = 0.9;
      }
    } else {
      terminalHover = null;
      if (canvas && !drag.active) { canvas.style.cursor = 'grab'; }
      if (mat) {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  }

  function showcaseClick(clientX, clientY) {
    if (!showcase.active || !showcase.root) { return; }
    updatePointer(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(showcase.pickables, false);
    var item = TERMINAL_ITEMS[showcase.key];
    var mat = showcase.root.userData.mat;
    if (hits.length && termDescEl && item) {
      termDescEl.textContent = item.name + '：' + item.use;
      termDescEl.classList.add('is-show');
      if (mat) {
        mat.emissive.setHex(HOVER_EMISSIVE);
        mat.emissiveIntensity = 0.85;
      }
    }
  }

  function bindToolbar() {
    if (resetBtn) {
      resetBtn.addEventListener('click', function (event) {
        if (event) { event.preventDefault(); }
        resetWiring();
      });
    }
    if (powerBtn) {
      powerBtn.addEventListener('click', function (event) {
        if (event) { event.preventDefault(); }
        powerTest();
      });
    }
    if (tapeBtn) {
      tapeBtn.addEventListener('click', function (event) {
        if (event) { event.preventDefault(); }
        toggleTapeMode();
      });
    }
    for (var i = 0; i < libButtons.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function (event) {
          if (event) { event.preventDefault(); }
          showTerminal(btn.getAttribute('data-key'));
        });
      })(libButtons[i]);
    }
    if (libBackBtn) {
      libBackBtn.addEventListener('click', function (event) {
        if (event) { event.preventDefault(); }
        exitShowcase();
      });
    }
  }

  function worldToScreen(point) {
    if (!initialized || !camera || !container) { return null; }
    var projected = point.clone().project(camera);
    var rect = container.getBoundingClientRect();
    return {
      x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height
    };
  }
  /* ---------- 鼠标交互 ---------- */
  function onMouseDown(event) {
    if (event.button !== 0) { return; }
    event.preventDefault();
    var hit = pickPart(event.clientX, event.clientY);
    var hitFlag = hit ? tapeFlagOfPart(hit.userData.partKey) : null;
    if (tapeMode && hitFlag && connected[hitFlag]) {
      if (taped[hitFlag]) {
        setTask('🧷 ' + hitFlag + ' 极接头已经包好胶布', '点击其它已接好的接头继续', '');
      } else {
        tapeJoint(hitFlag);
      }
      return;
    }
    var pressWire = hit ? wireOfPart(hit.userData.partKey) : null;
    if (pressWire && !isWireDone(pressWire) && beginWireDrag(pressWire, event.clientX, event.clientY)) {
      return;
    }
    drag.active = true;
    drag.moved = 0;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    if (canvas) { canvas.style.cursor = 'grabbing'; }
  }

  function onMouseMove(event) {
    if (wireDrag) {
      wireDrag.moved += Math.abs(event.clientX - wireDrag.lastX) + Math.abs(event.clientY - wireDrag.lastY);
      wireDrag.lastX = event.clientX;
      wireDrag.lastY = event.clientY;
      moveWireDrag(event.clientX, event.clientY);
      return;
    }
    if (drag.active) {
      var dx = event.clientX - drag.lastX;
      var dy = event.clientY - drag.lastY;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      cam.theta -= dx * 0.0075;
      cam.phi = Math.max(0.42, Math.min(1.56, cam.phi - dy * 0.006));
      updateCamera();
      updateLabelPosition();
      return;
    }
    if (showcase.active) {
      if (isInsideCanvas(event.clientX, event.clientY)) {
        updateTerminalHover(event.clientX, event.clientY);
      }
      return;
    }
    if (!isInsideCanvas(event.clientX, event.clientY)) {
      setHover(null);
      return;
    }
    setHover(pickPart(event.clientX, event.clientY));
  }

  function onMouseUp(event) {
    if (wireDrag) {
      endWireDrag(event.clientX, event.clientY);
      return;
    }
    if (!drag.active) { return; }
    drag.active = false;
    if (canvas) { canvas.style.cursor = hovered ? 'pointer' : 'grab'; }
    if (drag.moved <= 6 && isInsideCanvas(event.clientX, event.clientY)) {
      if (showcase.active) { showcaseClick(event.clientX, event.clientY); }
      else { handleClick(event.clientX, event.clientY); }
    }
  }

  function onWheel(event) {
    event.preventDefault();
    if (wireDrag) { return; }
    cam.radius = Math.max(5.6, Math.min(13, cam.radius + event.deltaY * 0.004));
    updateCamera();
    updateLabelPosition();
  }

  var touchPoints = {}; // 触摸点 identifier -> {x,y}；支持双指捏合缩放
  var touchPinch = 0;

  function onTouchStart(event) {
    var i, t, ids;
    for (i = 0; i < event.changedTouches.length; i++) {
      t = event.changedTouches[i];
      touchPoints[t.identifier] = { x: t.clientX, y: t.clientY };
    }
    ids = Object.keys(touchPoints);
    if (ids.length >= 2) {
      // 第二根手指落下：进入双指捏合缩放，中止旋转/拖拽
      touchPinch = Math.hypot(touchPoints[ids[0]].x - touchPoints[ids[1]].x, touchPoints[ids[0]].y - touchPoints[ids[1]].y);
      drag.active = false;
      if (wireDrag) {
        endWireDrag(touchPoints[ids[0]].x, touchPoints[ids[0]].y);
      }
      return;
    }
    touchPinch = 0;
    if (event.touches.length !== 1) { return; }
    var touchStart = event.touches[0];
    var hit = pickPart(touchStart.clientX, touchStart.clientY);
    var hitFlag = hit ? tapeFlagOfPart(hit.userData.partKey) : null;
    if (tapeMode && hitFlag && connected[hitFlag]) {
      if (!taped[hitFlag]) { tapeJoint(hitFlag); }
      return;
    }
    var pressWire = hit ? wireOfPart(hit.userData.partKey) : null;
    if (pressWire && !isWireDone(pressWire) && beginWireDrag(pressWire, touchStart.clientX, touchStart.clientY)) {
      return;
    }
    drag.active = true;
    drag.moved = 0;
    drag.lastX = touchStart.clientX;
    drag.lastY = touchStart.clientY;
  }

  function onTouchMove(event) {
    if (event.touches.length >= 2) {
      event.preventDefault();
      var i, t;
      for (i = 0; i < event.changedTouches.length; i++) {
        t = event.changedTouches[i];
        if (touchPoints[t.identifier]) touchPoints[t.identifier] = { x: t.clientX, y: t.clientY };
      }
      var ids = Object.keys(touchPoints);
      if (ids.length >= 2) {
        var d = Math.hypot(touchPoints[ids[0]].x - touchPoints[ids[1]].x, touchPoints[ids[0]].y - touchPoints[ids[1]].y);
        if (touchPinch > 0 && d > 0) {
          cam.radius = Math.max(5.6, Math.min(13, cam.radius * (touchPinch / d)));
          updateCamera();
          updateLabelPosition();
        }
        touchPinch = d;
      }
      return;
    }
    if (event.touches.length !== 1) { return; }
    event.preventDefault();
    var touch = event.touches[0];
    if (wireDrag) {
      wireDrag.moved += Math.abs(touch.clientX - wireDrag.lastX) + Math.abs(touch.clientY - wireDrag.lastY);
      wireDrag.lastX = touch.clientX;
      wireDrag.lastY = touch.clientY;
      moveWireDrag(touch.clientX, touch.clientY);
      return;
    }
    if (!drag.active) { return; }
    var dx = touch.clientX - drag.lastX;
    var dy = touch.clientY - drag.lastY;
    drag.lastX = touch.clientX;
    drag.lastY = touch.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    cam.theta -= dx * 0.0075;
    cam.phi = Math.max(0.42, Math.min(1.56, cam.phi - dy * 0.006));
    updateCamera();
    updateLabelPosition();
  }

  function onTouchEnd(event) {
    var i, t;
    for (i = 0; i < event.changedTouches.length; i++) {
      t = event.changedTouches[i];
      delete touchPoints[t.identifier];
    }
    if (Object.keys(touchPoints).length < 2) { touchPinch = 0; }
    if (Object.keys(touchPoints).length >= 1) { return; } // 捏合后仍有手指按住：不触发点击/拖拽收尾
    if (wireDrag) {
      var endTouch = event.changedTouches && event.changedTouches.length ? event.changedTouches[0] : null;
      endWireDrag(endTouch ? endTouch.clientX : wireDrag.lastX, endTouch ? endTouch.clientY : wireDrag.lastY);
      return;
    }
    if (!drag.active) { return; }
    drag.active = false;
    if (drag.moved <= 8 && event.changedTouches && event.changedTouches.length) {
      handleClick(event.changedTouches[0].clientX, event.changedTouches[0].clientY);
    }
  }

  function onTouchCancel(event) {
    onTouchEnd(event);
  }

  function bindEvents() {
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', function () { if (!drag.active && !wireDrag) { setHover(null); } });
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd);
    canvas.addEventListener('touchcancel', onTouchCancel);
    window.addEventListener('resize', duobangThrottle(function () { setTimeout(resize, 80); }, 200));
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { resize(); });
      ro.observe(container);
    }
  }

  function resize() {
    if (!renderer || !camera) { return; }
    var w = container.clientWidth;
    var h = container.clientHeight;
    if (!w || !h) { return; }
    renderer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    updateLabelPosition();
  }

  function animate() {
    if (!renderer) { return; }
    /* 性能：离开学习中心 / 页面隐藏时停帧 */
    if (window.DuoBangPerf && !window.DuoBangPerf.allow('studylab', 'study', container)) {
      window.DuoBangPerf.resume('studylab', animate);
      return;
    }
    requestAnimationFrame(animate);
    var now = performance.now();
    updateTweens(now);
    updateTapeTweens(now);
    if (showcase.active && showcase.root) {
      showcase.root.rotation.y += 0.0075;
    }
    if (powered && shellMesh) {
      var pulse = 0.5 + 0.5 * Math.sin((now - pulseStart) / 380);
      shellMesh.material.emissiveIntensity = 0.5 + pulse * 0.5;
      if (powerLight) { powerLight.intensity = 0.9 + pulse * 0.9; }
    }
    updateLabelPosition();
    renderer.render(scene, camera);
  }

  /* ---------- 初始化（学习中心 tab 显示后再建 WebGL，避免 0 尺寸） ---------- */
  function init() {
    if (initialized) { return; }
    if (!container.clientWidth || !container.clientHeight) { return; }

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 120);
    pointer = new THREE.Vector2();
    raycaster = new THREE.Raycaster();
    plane = new THREE.Plane();

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      if (hintEl) { hintEl.textContent = '⚠️ 当前设备不支持 WebGL，无法显示 3D 插头'; }
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    if (THREE.sRGBEncoding !== undefined) { renderer.outputEncoding = THREE.sRGBEncoding; }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('aria-label', '英标插头 3D 拆解模型，可拖拽旋转');
    container.insertBefore(canvas, container.firstChild);

    buildScene();
    bindEvents();
    updateLibUI();
    updateTask();

    initialized = true;
    updateCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
    resize();
  }

  function ensureInit() {
    if (!initialized) { init(); }
    else { resize(); }
  }

  if (studyTab && window.MutationObserver) {
    var tabObserver = new MutationObserver(function () {
      if (studyTab.classList.contains('active')) {
        setTimeout(ensureInit, 60);
        setTimeout(ensureInit, 350);
      }
    });
    tabObserver.observe(studyTab, { attributes: true, attributeFilter: ['class'] });
  }
  if (studyTab && studyTab.classList.contains('active')) { setTimeout(ensureInit, 100); }
  setTimeout(ensureInit, 300);
  window.addEventListener('load', function () { setTimeout(ensureInit, 180); });

  bindToolbar();
  updateTask();

  /* ---------- 调试 / 自动化验收接口 ---------- */
  window.__ukPlugViewer = {
    version: 3,
    isReady: function () { return initialized; },
    parts: function () {
      return interactive.map(function (mesh) {
        return { key: mesh.userData.partKey, info: mesh.userData.info };
      });
    },
    hovered: function () { return hovered ? hovered.userData.partKey : null; },
    emissive: function (key) {
      var mesh = findPart(key);
      return mesh ? mesh.material.emissive.getHexString() : null;
    },
    emissiveIntensity: function (key) {
      var mesh = findPart(key);
      return mesh ? mesh.material.emissiveIntensity : null;
    },
    label: function () {
      return {
        text: labelEl ? labelEl.textContent : '',
        visible: !!(labelEl && labelEl.style.display === 'block')
      };
    },
    task: function () {
      return {
        main: taskMainEl ? taskMainEl.textContent : '',
        sub: taskSubEl ? taskSubEl.textContent : '',
        tone: taskEl ? taskEl.className : ''
      };
    },
    game: function () {
      return {
        connected: { L: connected.L, N: connected.N, E: connected.E },
        powered: powered,
        miswired: miswired,
        dragging: wireDrag ? wireDrag.key : null,
        tweens: tweens.length
      };
    },
    camera: function () {
      return { theta: cam.theta, phi: cam.phi, radius: cam.radius };
    },
    screenPoint: function (key) {
      if (!initialized) { return null; }
      var mesh = findPart(key);
      if (!mesh) { return null; }
      var v = new THREE.Vector3();
      mesh.getWorldPosition(v);
      return worldToScreen(v);
    },
    pinScreen: function (flag) {
      if (!initialized) { return null; }
      var pinKey = flag === 'L' ? 'pinL' : (flag === 'N' ? 'pinN' : 'pinE');
      if (!pins[pinKey]) { return null; }
      return worldToScreen(pins[pinKey].tip.clone());
    },
    terminalScreen: function (wireKey) {
      if (!initialized) { return null; }
      var point = terminalWorld(wireKey);
      return point ? worldToScreen(point) : null;
    },
    wireScreen: function (wireKey) {
      var group = wireGroups[wireKey];
      if (!initialized || !group) { return null; }
      return worldToScreen(group.position.clone());
    },
    pinTip: function (flag) {
      var pinKey = flag === 'L' ? 'pinL' : (flag === 'N' ? 'pinN' : 'pinE');
      var pin = pins[pinKey];
      return pin ? { x: pin.tip.x, y: pin.tip.y, z: pin.tip.z } : null;
    },
    pickAt: function (x, y) {
      var mesh = pickPart(x, y);
      return mesh ? mesh.userData.partKey : null;
    },
    terminalInfo: function (wireKey) {
      var t = terminalWorld(wireKey);
      if (!t) { return null; }
      var out = { x: t.x, y: t.y, z: t.z, tips: {} };
      var flags = ['L', 'N', 'E'];
      for (var i = 0; i < flags.length; i++) {
        var pinKey = flags[i] === 'L' ? 'pinL' : (flags[i] === 'N' ? 'pinN' : 'pinE');
        out.tips[flags[i]] = t.distanceTo(pins[pinKey].tip);
      }
      return out;
    },
    reset: function () { resetWiring(); },
    powerTest: function () { powerTest(); },
    forceMiswire: function () { miswired = true; },
    tape: function () {
      return {
        mode: tapeMode,
        count: tapedCount(),
        taped: { L: taped.L, N: taped.N, E: taped.E },
        hint: hintEl ? hintEl.textContent : ''
      };
    },
    tapeJoint: function (flag) { return tapeJoint(flag); },
    tapeScale: function (flag) {
      var g = tapeGroups[flag];
      if (!g) { return null; }
      return { x: g.scale.x, y: g.scale.y, z: g.scale.z, visible: g.visible, bands: g.children.length };
    },
    showTerminal: function (key) { showTerminal(key); return showcase.key; },
    exitTerminal: function () { exitShowcase(); },
    terminal: function () {
      return {
        active: showcase.active,
        key: showcase.key,
        name: showcase.key && TERMINAL_ITEMS[showcase.key] ? TERMINAL_ITEMS[showcase.key].name : '',
        desc: termDescEl ? termDescEl.textContent : '',
        descVisible: !!(termDescEl && termDescEl.classList.contains('is-show')),
        rotation: showcase.root ? showcase.root.rotation.y : null,
        children: terminalRoot ? terminalRoot.children.length : 0,
        hint: hintEl ? hintEl.textContent : '',
        camRadius: cam.radius,
        menuOpen: !!(libEl && libEl.classList.contains('is-open')),
        plugVisible: plugObjects.length ? plugObjects[0].visible : null
      };
    },
    terminalEmissive: function () {
      if (!showcase.root || !showcase.root.userData.mat) { return null; }
      var m = showcase.root.userData.mat;
      return { hex: m.emissive.getHexString(), intensity: m.emissiveIntensity };
    },
    terminalScreen: function () {
      if (!initialized || !showcase.root) { return null; }
      var box = new THREE.Box3().setFromObject(showcase.root);
      var center = new THREE.Vector3();
      box.getCenter(center);
      return worldToScreen(center);
    },
    select: function (key) {
      selectPart(findPart(key));
      return labelEl ? labelEl.textContent : '';
    },
    clear: function () { selectPart(null); }
  };
})();
