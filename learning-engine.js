/* ============================================================
   DuoBang 多帮 · Perodua Axia V8 引擎数字孪生
   源: index.html 第 19672-21152 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== Perodua Axia V8 引擎数字孪生（学习中心） ==================== */
(function () {
  'use strict';

  var THREE = window.THREE;
  var container = document.getElementById('engine-container');
  if (!container) return;

  var studyTab = document.getElementById('studyTab');
  var labelLayer = document.getElementById('engine-label-layer');
  var hintEl = document.getElementById('engine-explode-hint');
  var resetBtn = document.getElementById('engine-reset-btn');
  var loadingEl = document.getElementById('engine-loading');
  var loadTextEl = document.getElementById('engine-load-text');
  var loadBarEl = document.getElementById('engine-load-bar');
  var errorEl = document.getElementById('engine-error');
  var errorMsgEl = document.getElementById('engine-error-msg');
  var retryBtn = document.getElementById('engine-retry-btn');
  var bottomBar = document.getElementById('engine-bottom-bar');
  var statusEl = document.getElementById('engine-model-status');

  var scene = null;
  var camera = null;
  var renderer = null;
  var clock = null;
  var engineRoot = null;
  var hitGroup = null;
  var model = null;
  var modelLoadStarted = false;
var engineGltfCache = null;
  var loadState = 'idle';
  var loadErrorText = '';
  var initialized = false;
  var fallbackShown = false;

  var parts = [];
  var partById = {};
  var visualMeshes = [];
  var hitMeshes = [];
  var raycaster = null;
  var pointer = null;
  var hoveredPart = null;
  var selectedPart = null;

  var enginePowerBtn = null;
  var engineAnimNote = null;
  var isEngineRunning = false;
  var isEnginePaused = false;
  var engineAnimTime = 0;
  var engineLastTick = 0;
  var engineAnimMode = 'none';
  var engineMatchCount = 0;
  var engineAnimNodes = { pistons: [], cranks: [], shafts: [] };
  var engineNodeLog = [];
  var engineModelBaseY = 0;
  var engineFloatOffset = 0;
  var engineResetPending = false;

  var cam = {
    theta: 0.68,
    phi: 1.10,
    radius: 9.4,
    target: null
  };
  var dragging = false;
  var pointerMoved = false;
  var lastX = 0;
  var lastY = 0;

  var engineCenterWorld = null;
  var tempVec = null;
  var tempVec2 = null;
  var tempBox = null;
  var tempQuat = null;
  var spinAxis = null;

  var baseRing = null;
  var baseRing2 = null;
  var baseLight = null;
  var baseCore = null;
  var emptyMs = 0;

  var META = {
    'Head': { name: 'V8 气缸盖', desc: '铝合金气缸盖 · 每缸 4 气门 · 双顶置凸轮轴', spec: '气门 32 个 · 燃烧室 52cc' },
    'Block': { name: 'V8 缸体', desc: '90° V8 铝合金缸体 · 活塞与曲轴总成', spec: '缸径 94mm · 行程 89mm · 排量 4.0L' },
    'Intake': { name: '进气歧管', desc: '等长进气道 · 节气门体与进气歧管', spec: '节气门 76mm · 最大增压 0.8bar' },
    'Oil pan': { name: '油底壳', desc: '湿式油底壳 · 集油与机油散热', spec: '机油容量 6.5L · 油压 4.2bar' },
    'Bolts': { name: '高强度螺栓', desc: '缸盖 / 主轴承 / 连杆螺栓组', spec: '缸盖扭矩 110N·m · 10.9 级' },
    'Dip stick': { name: '机油尺', desc: '检查机油液位与油品状态', spec: '上限 / 下限刻度 · 6.5L' },
    'Valve covers': { name: '气门室盖', desc: '铝合金气门室盖 · 集成油气分离', spec: '8 缸 · 双列布置' },
    'Distributor': { name: '分电器', desc: '点火正时分配 · 高压点火线路', spec: '8 缸高压输出 · 顺序点火' },
    'Transmission': { name: '变速箱', desc: '纵置自动变速箱 · 后驱传动', spec: '8 速 · 最大扭矩 500N·m' },
    'Fuel pump': { name: '燃油泵', desc: '高压燃油泵 · 缸内直喷供油', spec: '供油压力 4.2bar · 流量 180L/h' },
    'Pulleys': { name: '皮带轮组', desc: '曲轴 / 水泵 / 发电机多楔带轮', spec: '6PK 多楔带 · 自动张紧' },
    'Belt': { name: '多楔带', desc: '附件驱动带 · 连接曲轴与辅机', spec: '6PK 规格 · 耐温 120°C' },
    'Alternator': { name: '发电机', desc: '为整车电器与电瓶充电', spec: '14V · 150A · 2.1kW' },
    'Spark plugs': { name: '火花塞', desc: '铱金火花塞 · 点燃缸内混合气', spec: '间隙 1.1mm · 8 支' },
    'Headers': { name: '排气歧管', desc: '不锈钢等长排气歧管 · 降低排气干涉', spec: '4-2-1 布局 · 耐温 900°C' },
    'Lines': { name: '油路管线', desc: '机油 / 冷却液 / 燃油管路', spec: '耐压 10bar · 芳纶增强' },
    'Turbo': { name: '涡轮增压器', desc: '双涡轮增压 · 提高进气密度', spec: '最大增压 0.8bar · 双涡管' },
    'Exhaust': { name: '排气系统', desc: '排气总管 · 三元催化与消声器', spec: '不锈钢 · 双出排气' }
  };

  function setStatus(text, ready) {
    if (statusEl) statusEl.textContent = text;
    if (bottomBar) {
      if (ready) bottomBar.classList.add('is-ready');
      else bottomBar.classList.remove('is-ready');
    }
  }

  function showLoading() {
    if (loadingEl) loadingEl.style.display = 'flex';
    if (errorEl) errorEl.style.display = 'none';
    if (loadBarEl) loadBarEl.style.width = '0%';
    if (loadTextEl) loadTextEl.textContent = '正在加载 engine.glb · 0%';
    container.setAttribute('data-engine-state', 'loading');
    setStatus('LOADING V8 DIGITAL TWIN…', false);
  }

  function showError(message) {
    if (fallbackShown) return;
    fallbackShown = true;
    loadState = 'error';
    loadErrorText = message;
    container.setAttribute('data-engine-state', 'error');
    if (loadingEl) loadingEl.style.display = 'none';
    if (errorEl) errorEl.style.display = 'flex';
    if (errorMsgEl) errorMsgEl.textContent = message;
    setStatus('MODEL OFFLINE', false);
    updateEngineButton();
    if (window.console && console.warn) console.warn('[engine] ' + message);
  }

  function clearError() {
    fallbackShown = false;
    loadErrorText = '';
    if (errorEl) errorEl.style.display = 'none';
  }

  function updateProgress(xhr) {
    if (!loadTextEl && !loadBarEl) return;
    var loaded = xhr && xhr.loaded ? xhr.loaded : 0;
    var total = xhr && xhr.total ? xhr.total : 0;
    var percent = total > 0 ? Math.min(99, Math.floor((loaded / total) * 100)) : 0;
    if (loadBarEl) loadBarEl.style.width = percent + '%';
    var loadedMb = (loaded / (1024 * 1024)).toFixed(1);
    if (total > 0) {
      var totalMb = (total / (1024 * 1024)).toFixed(1);
      if (loadTextEl) loadTextEl.textContent = '正在加载 engine.glb · ' + percent + '%（' + loadedMb + ' / ' + totalMb + ' MB）';
    } else if (loadTextEl) {
      loadTextEl.textContent = '正在加载 engine.glb · ' + loadedMb + ' MB';
    }
  }

  function makeMaterialStandard(mesh, baseName) {
    if (!mesh.isMesh || !mesh.material) return;
    var source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    var cloned = [];
    for (var i = 0; i < source.length; i++) {
      var mat = source[i].clone();
      var rubber = /Belt|Lines|Dip stick/i.test(baseName);
      var ceramic = /Spark plugs|Distributor|Alternator/i.test(baseName);
      if (mat.color) {
        var lum = mat.color.r * 0.2126 + mat.color.g * 0.7152 + mat.color.b * 0.0722;
        if (lum > 0.7) mat.color.multiplyScalar(0.56);
        else if (lum > 0.35) mat.color.multiplyScalar(0.78);
      }
      if ('metalness' in mat) {
        mat.metalness = rubber ? 0.30 : (ceramic ? 0.58 : 0.92);
        mat.roughness = rubber ? 0.62 : (ceramic ? 0.40 : 0.36);
      }
      if ('envMapIntensity' in mat) mat.envMapIntensity = 0.82;
      if (mat.emissive) {
        mat.userData.engineEmissive = mat.emissive.getHex();
        mat.userData.engineEmissiveIntensity = typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 1;
      }
      mat.needsUpdate = true;
      cloned.push(mat);
    }
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  }

  function addEnvPanel(envScene, color, pos, scale) {
    var mat = new THREE.MeshBasicMaterial({ color: color });
    mat.toneMapped = false;
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    envScene.add(mesh);
  }

  function setupEnvironment() {
    if (!THREE.PMREMGenerator || !renderer) return;
    try {
      var pmrem = new THREE.PMREMGenerator(renderer);
      if (pmrem.compileCubemapShader) pmrem.compileCubemapShader();
      var envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x04070b);
      addEnvPanel(envScene, 0x7f8b96, [0, 8, 0], [12, 0.3, 12]);
      addEnvPanel(envScene, 0x007a9e, [-8, 3, 6], [0.4, 7, 7]);
      addEnvPanel(envScene, 0x063a86, [8, 2, -5], [0.4, 6, 6]);
      addEnvPanel(envScene, 0x7a5200, [5, 4, 7], [4, 0.35, 0.8]);
      addEnvPanel(envScene, 0x1b2b36, [0, -4, 0], [12, 0.3, 12]);
      var envRT = pmrem.fromScene(envScene, 0.06, 0.1, 100);
      scene.environment = envRT.texture;
      if (pmrem.dispose) pmrem.dispose();
      envScene.traverse(function (obj) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    } catch (err) {
      if (window.console && console.warn) console.warn('[engine] environment map unavailable', err);
    }
  }

  function setupLights() {
    var hemi = new THREE.HemisphereLight(0x9fd8ff, 0x05070a, 0.28);
    scene.add(hemi);

    var key = new THREE.SpotLight(0xffffff, 2.5, 38, Math.PI / 5.2, 0.55, 1.2);
    key.position.set(7.5, 10.5, 8.5);
    key.target.position.set(0, 2.2, 0);
    scene.add(key);
    scene.add(key.target);

    var rim = new THREE.SpotLight(0x00b7ff, 2.0, 36, Math.PI / 4.5, 0.68, 1.3);
    rim.position.set(-8.5, 6.5, -7.5);
    rim.target.position.set(0, 2.0, 0);
    scene.add(rim);
    scene.add(rim.target);

    var warm = new THREE.PointLight(0xffb703, 0.42, 14, 2);
    warm.position.set(4.8, 3.2, 4.5);
    scene.add(warm);

    var coolFill = new THREE.PointLight(0x0a7cff, 0.36, 16, 2);
    coolFill.position.set(-5.5, 2.0, 4.0);
    scene.add(coolFill);
  }

  function makeRadialShadowTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }

  function setupBase() {
    var baseMat = new THREE.MeshStandardMaterial({
      color: 0x040c15,
      metalness: 0.86,
      roughness: 0.42,
      emissive: 0x001c2e,
      emissiveIntensity: 0.28
    });
    baseCore = new THREE.Mesh(new THREE.CylinderGeometry(3.24, 3.55, 0.16, 96), baseMat);
    baseCore.position.y = 0.02;
    scene.add(baseCore);

    var ringMat = new THREE.MeshBasicMaterial({ color: 0x00c8e6, transparent: true, opacity: 0.34 });
    ringMat.toneMapped = false;
    baseRing = new THREE.Mesh(new THREE.TorusGeometry(3.30, 0.028, 12, 128), ringMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.11;
    scene.add(baseRing);

    var ring2Mat = new THREE.MeshBasicMaterial({ color: 0x0a7cff, transparent: true, opacity: 0.28 });
    ring2Mat.toneMapped = false;
    baseRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.018, 10, 96), ring2Mat);
    baseRing2.rotation.x = Math.PI / 2;
    baseRing2.position.y = 0.105;
    scene.add(baseRing2);

    baseLight = new THREE.PointLight(0x008cff, 0.68, 8, 2);
    baseLight.position.set(0, 0.55, 0);
    scene.add(baseLight);

    var shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(9.5, 9.5),
      new THREE.MeshBasicMaterial({
        map: makeRadialShadowTexture(),
        transparent: true,
        opacity: 0.68,
        depthWrite: false
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.07;
    scene.add(shadow);
  }

  function updateCamera() {
    if (!camera) return;
    var sinPhi = Math.sin(cam.phi);
    camera.position.set(
      cam.target.x + cam.radius * sinPhi * Math.sin(cam.theta),
      cam.target.y + cam.radius * Math.cos(cam.phi),
      cam.target.z + cam.radius * sinPhi * Math.cos(cam.theta)
    );
    camera.lookAt(cam.target);
  }

  function partBaseName(name) {
    return String(name || '').replace(/_\d+$/, '').replace(/\.\d+$/, '').trim();
  }

  function setPartGlow(part, hex, intensity, mix) {
    if (!part || !part.materials) return;
    for (var i = 0; i < part.materials.length; i++) {
      var mat = part.materials[i];
      if (!mat || !mat.emissive) continue;
      if (typeof mat.userData.engineColor === 'undefined' && mat.color) {
        mat.userData.engineColor = mat.color.getHex();
      }
      if (hex === null) {
        if (typeof mat.userData.engineEmissive !== 'undefined') mat.emissive.setHex(mat.userData.engineEmissive);
        mat.emissiveIntensity = typeof mat.userData.engineEmissiveIntensity === 'number' ? mat.userData.engineEmissiveIntensity : 1;
        if (mat.color && typeof mat.userData.engineColor !== 'undefined') mat.color.setHex(mat.userData.engineColor);
      } else {
        mat.emissive.setHex(hex);
        mat.emissiveIntensity = intensity;
        if (mat.color && typeof mat.userData.engineColor !== 'undefined') {
          mat.color.setHex(mat.userData.engineColor);
          mat.color.lerp(new THREE.Color(hex), mix || 0);
        }
      }
    }
  }

  function clearPartGlow(part) {
    setPartGlow(part, null, 0);
  }

  function createLabel(part) {
    if (!labelLayer) return;
    var el = document.createElement('div');
    el.className = 'engine-part-label';
    el.setAttribute('data-part-id', part.id);
    var name = document.createElement('div');
    name.className = 'name';
    name.textContent = part.displayName;
    var desc = document.createElement('div');
    desc.className = 'desc';
    desc.textContent = part.desc;
    var spec = document.createElement('div');
    spec.className = 'spec';
    spec.textContent = part.spec;
    var tag = document.createElement('div');
    tag.className = 'tag';
    tag.textContent = '已拆解 · 点击空白处或复位按钮还原';
    el.appendChild(name);
    el.appendChild(desc);
    el.appendChild(spec);
    el.appendChild(tag);
    labelLayer.appendChild(el);
    part.labelEl = el;
  }

  function partAnchor(part) {
    if (!part || !part.node) return null;
    if (!tempBox) return part.node.getWorldPosition(new THREE.Vector3());
    tempBox.setFromObject(part.node);
    if (tempBox.isEmpty()) return part.node.getWorldPosition(new THREE.Vector3());
    var center = tempBox.getCenter(new THREE.Vector3());
    var size = tempBox.getSize(tempVec);
    center.y += size.y * 0.14;
    return center;
  }

  function screenOfPart(part) {
    if (!part || !camera || !renderer) return null;
    var anchor = partAnchor(part);
    if (!anchor) return null;
    var ndc = anchor.clone().project(camera);
    var rect = renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + (ndc.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-ndc.y * 0.5 + 0.5) * rect.height,
      z: ndc.z
    };
  }

  function updateLabelPosition() {
    if (!selectedPart || !selectedPart.labelEl) return;
    var label = selectedPart.labelEl;
    var anchor = partAnchor(selectedPart);
    if (!anchor || !camera) {
      label.style.display = 'none';
      return;
    }
    var ndc = anchor.clone().project(camera);
    if (ndc.z < -1 || ndc.z > 1) {
      label.style.display = 'none';
      return;
    }
    var rect = container.getBoundingClientRect();
    var x = (ndc.x * 0.5 + 0.5) * rect.width;
    var y = (-ndc.y * 0.5 + 0.5) * rect.height - 34;
    label.style.display = 'block';
    var halfW = label.offsetWidth ? label.offsetWidth / 2 : 90;
    var safeLeft = rect.width > 700 ? 178 : 8;
    var safeRight = rect.width > 700 ? rect.width - 184 : rect.width - 8;
    x = Math.max(safeLeft + halfW, Math.min(safeRight - halfW, x));
    y = Math.max(74, Math.min(rect.height - 64, y));
    label.style.left = x + 'px';
    label.style.top = y + 'px';
  }

  function showPartLabel(part) {
    if (!part || !part.labelEl) return;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].labelEl && parts[i] !== part) parts[i].labelEl.style.display = 'none';
    }
    part.labelEl.style.display = 'block';
    updateLabelPosition();
  }

  function hidePartLabel(part) {
    if (part && part.labelEl) part.labelEl.style.display = 'none';
  }

  function hideAllLabels() {
    for (var i = 0; i < parts.length; i++) hidePartLabel(parts[i]);
  }

  function updateHint() {
    if (!hintEl) return;
    hintEl.textContent = selectedPart
      ? '🧩 ' + selectedPart.displayName + ' · 已拆解'
      : '👆 点击零件查看拆解';
  }

  function findPart(id) {
    return id && partById[id] ? partById[id] : null;
  }

  function startPartMotion(part, state, duration) {
    if (!part || !part.node) return;
    part.state = state;
    part.animFrom = part.node.position.clone();
    part.animFromQuat = part.node.quaternion.clone();
    part.animStart = performance.now();
    part.animDuration = duration || 760;
    part.animSpinFrom = part.spinAngle || 0;
  }

  function selectPart(part) {
    if (!part || part === selectedPart) return;
    clearHover();
    if (selectedPart) {
      var old = selectedPart;
      selectedPart = null;
      startPartMotion(old, 'returning', 680);
      hidePartLabel(old);
      clearPartGlow(old);
    }
    selectedPart = part;
    isEnginePaused = true;
    engineResetPending = false;
    part.spinAngle = 0;
    startPartMotion(part, 'out', 860);
    setPartGlow(part, 0x00bfe0, 0.75, 0.22);
    showPartLabel(part);
    updateHint();
    if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'pointer';
  }

  function beginReturn(part) {
    if (!part || part.state === 'home') return;
    part.state = 'returning';
    hidePartLabel(part);
    clearPartGlow(part);
  }

  function resetAll() {
    selectedPart = null;
    hoveredPart = null;
    var moving = false;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.state !== 'home') {
        startPartMotion(p, 'returning', 700);
        moving = true;
      }
      hidePartLabel(p);
      clearPartGlow(p);
    }
    if (moving) {
      isEnginePaused = true;
      engineResetPending = true;
    } else {
      isEnginePaused = false;
      engineResetPending = false;
    }
    updateHint();
    if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'grab';
  }

  function buildParts() {
    if (!model) return;
    var partRoot = model.getObjectByName('GLTF_SceneRootNode');
    if (!partRoot) partRoot = model;
    var candidates = partRoot.children.slice();

    for (var i = 0; i < candidates.length; i++) {
      var node = candidates[i];
      if (!node) continue;
      var box = new THREE.Box3().setFromObject(node);
      if (box.isEmpty()) continue;
      var size = box.getSize(new THREE.Vector3());
      var center = box.getCenter(new THREE.Vector3());
      var baseName = partBaseName(node.name);
      /* GLTF 节点名会把空格转成下划线（如 Spark_plugs），这里仅做显示名兜底，不改动物理与材质 */
      var meta = META[baseName] || META[String(baseName).replace(/_/g, ' ')] || {};
      var id = 'part-' + i;
      var part = {
        id: id,
        node: node,
        baseName: baseName,
        displayName: meta.name || baseName || ('V8 组件 ' + (i + 1)),
        desc: meta.desc || 'V8 引擎数字孪生组件',
        spec: meta.spec || ('部件编号 ' + (i + 1)),
        basePos: node.position.clone(),
        baseQuat: node.quaternion.clone(),
        baseWorld: node.getWorldPosition(new THREE.Vector3()),
        centerWorld: center,
        hitBaseY: center.y,
        size: size,
        volume: Math.max(0.0001, size.x * size.y * size.z),
        targetPos: null,
        state: 'home',
        spinAngle: 0,
        materials: [],
        labelEl: null,
        hitMesh: null
      };
      partById[id] = part;

      node.traverse(function (child) {
        if (!child.isMesh) return;
        child.userData.partId = id;
        makeMaterialStandard(child, baseName);
        var mats = Array.isArray(child.material) ? child.material : [child.material];
        for (var m = 0; m < mats.length; m++) {
          if (mats[m] && part.materials.indexOf(mats[m]) === -1) part.materials.push(mats[m]);
        }
        visualMeshes.push(child);
      });

      var pad = Math.max(0.055, Math.max(size.x, size.y, size.z) * 0.025);
      var hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false
      });
      hitMat.toneMapped = false;
      var hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(size.x + pad, size.y + pad, size.z + pad),
        hitMat
      );
      hitMesh.position.copy(center);
      hitMesh.userData.partId = id;
      hitMesh.userData.volume = part.volume;
      hitMesh.castShadow = false;
      hitMesh.receiveShadow = false;
      hitGroup.add(hitMesh);
      part.hitMesh = hitMesh;
      hitMeshes.push(hitMesh);

      createLabel(part);
      parts.push(part);
    }

    for (var p = 0; p < parts.length; p++) {
      computeTarget(parts[p]);
    }
  }

  function computeTarget(part) {
    var dir = part.centerWorld.clone().sub(engineCenterWorld);
    if (dir.lengthSq() < 0.000001) dir.set(0, 1, 0);
    dir.normalize();
    dir.y += 0.24;
    dir.normalize();
    var distance = 2.2 + Math.min(1.0, part.size.length() * 0.05);
    var desiredWorld = part.baseWorld.clone().add(dir.multiplyScalar(distance));
    part.targetPos = part.node.parent.worldToLocal(desiredWorld);
  }

  function createEngineControls() {
    if (!container || enginePowerBtn) return;
    enginePowerBtn = document.createElement('button');
    enginePowerBtn.type = 'button';
    enginePowerBtn.id = 'engine-power-btn';
    enginePowerBtn.textContent = '🟢 启动引擎';
    enginePowerBtn.style.cssText = 'position:absolute;left:14px;bottom:48px;z-index:8;width:148px;height:38px;border-radius:10px;border:1px solid rgba(0,212,255,.55);background:rgba(0,28,44,.9);color:#7fe3ff;font:600 13px/1 "Segoe UI",system-ui,sans-serif;cursor:pointer;letter-spacing:.4px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 0 18px rgba(0,180,255,.18);transition:background .2s,color .2s,border-color .2s;';
    enginePowerBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleEngineAnimation();
    });
    container.appendChild(enginePowerBtn);

    engineAnimNote = document.createElement('div');
    engineAnimNote.id = 'engine-anim-note';
    engineAnimNote.textContent = '该模型不支持内部零件拆解联动';
    engineAnimNote.style.cssText = 'position:absolute;left:14px;bottom:94px;z-index:8;width:148px;box-sizing:border-box;padding:7px 8px;border-radius:8px;background:rgba(54,36,0,.82);border:1px solid rgba(255,196,0,.55);color:#ffd166;font:11px/1.5 "Segoe UI",system-ui,sans-serif;display:none;pointer-events:none;';
    container.appendChild(engineAnimNote);
    updateEngineButton();
  }

  function updateEngineButton() {
    if (!enginePowerBtn) return;
    var ready = loadState === 'ready';
    enginePowerBtn.disabled = !ready;
    enginePowerBtn.textContent = isEngineRunning ? '🛑 关闭引擎' : '🟢 启动引擎';
    enginePowerBtn.style.opacity = ready ? '1' : '.55';
    enginePowerBtn.style.cursor = ready ? 'pointer' : 'wait';
    if (isEngineRunning) {
      enginePowerBtn.style.color = '#ffb3b3';
      enginePowerBtn.style.borderColor = 'rgba(255,90,90,.65)';
      enginePowerBtn.style.background = 'rgba(54,16,24,.9)';
    } else {
      enginePowerBtn.style.color = '#7fe3ff';
      enginePowerBtn.style.borderColor = 'rgba(0,212,255,.55)';
      enginePowerBtn.style.background = 'rgba(0,28,44,.9)';
    }
  }

  function toggleEngineAnimation() {
    if (loadState !== 'ready') return;
    if (isEngineRunning) stopEngineAnimation();
    else startEngineAnimation();
  }

  function startEngineAnimation() {
    if (loadState !== 'ready' || isEngineRunning) return;
    isEngineRunning = true;
    engineAnimTime = 0;
    engineLastTick = performance.now();
    if (engineAnimNote && engineAnimMode === 'float') engineAnimNote.style.display = 'block';
    updateEngineButton();
  }

  function stopEngineAnimation() {
    if (!isEngineRunning) return;
    isEngineRunning = false;
    if (!selectedPart) restoreEnginePose();
    updateEngineButton();
  }

  function isAncestorNode(parent, child) {
    var p = child ? child.parent : null;
    while (p) {
      if (p === parent) return true;
      p = p.parent;
    }
    return false;
  }

  function isNodeInsideSelectedPart(node) {
    if (!selectedPart || !selectedPart.node || !node) return false;
    if (selectedPart.node === node) return true;
    return isAncestorNode(selectedPart.node, node);
  }

  function syncHitMeshesHome(offset) {
    var dy = offset || 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.state === 'home' && p.hitMesh && typeof p.hitBaseY === 'number') {
        p.hitMesh.position.y = p.hitBaseY + dy;
      }
    }
  }

  function restoreEnginePose() {
    if (!model) return;
    if (engineAnimMode === 'float') {
      engineFloatOffset = 0;
      model.position.y = engineModelBaseY;
      syncHitMeshesHome(0);
    }
    var i;
    for (i = 0; i < engineAnimNodes.pistons.length; i++) {
      var piston = engineAnimNodes.pistons[i];
      if (!isNodeInsideSelectedPart(piston.obj)) {
        piston.obj.position.copy(piston.basePos);
        piston.obj.quaternion.copy(piston.baseQuat);
      }
    }
    for (i = 0; i < engineAnimNodes.cranks.length; i++) {
      var crank = engineAnimNodes.cranks[i];
      if (!isNodeInsideSelectedPart(crank.obj)) {
        crank.obj.position.copy(crank.basePos);
        crank.obj.quaternion.copy(crank.baseQuat);
      }
    }
    for (i = 0; i < engineAnimNodes.shafts.length; i++) {
      var shaft = engineAnimNodes.shafts[i];
      if (!isNodeInsideSelectedPart(shaft.obj)) {
        shaft.obj.position.copy(shaft.basePos);
        shaft.obj.quaternion.copy(shaft.baseQuat);
      }
    }
  }

  function addAnimNode(kind, obj) {
    var list = engineAnimNodes[kind];
    for (var i = 0; i < list.length; i++) {
      if (list[i].obj === obj) return;
      if (isAncestorNode(list[i].obj, obj)) return;
      if (isAncestorNode(obj, list[i].obj)) {
        list.splice(i, 1);
        i -= 1;
        engineMatchCount -= 1;
      }
    }
    var bbox = new THREE.Box3().setFromObject(obj);
    var size = bbox.isEmpty() ? new THREE.Vector3(1, 1, 1) : bbox.getSize(new THREE.Vector3());
    var axis = new THREE.Vector3(0, 0, 1);
    if (size.x >= size.y && size.x >= size.z) axis.set(1, 0, 0);
    else if (size.z >= size.y && size.z >= size.x) axis.set(0, 0, 1);
    else axis.set(0, 1, 0);
    var parentScale = obj.parent ? obj.parent.getWorldScale(new THREE.Vector3()) : new THREE.Vector3(1, 1, 1);
    var amplitude = Math.max(0.04, Math.min(0.55, (size.y * 0.10) / (parentScale.y || 1)));
    list.push({
      obj: obj,
      basePos: obj.position.clone(),
      baseQuat: obj.quaternion.clone(),
      axis: axis,
      amplitude: amplitude,
      phase: list.length * 1.6
    });
    engineMatchCount += 1;
    if (window.console && console.log) {
      console.log('[engine] 识别到联动节点：' + kind + ' · ' + (obj.name || '(未命名)') + ' · 旋转轴 ' + axis.toArray().join(','));
    }
  }

  function detectEngineAnimation() {
    engineAnimNodes = { pistons: [], cranks: [], shafts: [] };
    engineMatchCount = 0;
    if (!model) {
      engineAnimMode = 'none';
      return;
    }
    model.traverse(function (obj) {
      if (!obj || !obj.name) return;
      var name = String(obj.name || '');
      if (!name) return;
      if (/piston/i.test(name)) addAnimNode('pistons', obj);
      else if (/crank/i.test(name)) addAnimNode('cranks', obj);
      else if (/(drive\s*shaft|driveshaft|propeller\s*shaft|prop\s*shaft|output\s*shaft|transmission\s*shaft)/i.test(name)) addAnimNode('shafts', obj);
    });
    if (engineMatchCount > 0) {
      engineAnimMode = 'parts';
      if (engineAnimNote) engineAnimNote.style.display = 'none';
      if (window.console && console.log) console.log('[engine] 联动动画：已绑定 ' + engineMatchCount + ' 个内部零件节点');
    } else {
      engineAnimMode = 'float';
      if (engineAnimNote) engineAnimNote.style.display = 'block';
      if (window.console && console.log) console.log('[engine] 未找到 piston / crank / driveshaft 可动节点，已退化为整体悬浮动画：该模型不支持内部零件拆解联动');
    }
  }

  function logEngineNodes() {
    engineNodeLog = [];
    if (!model) return;
    model.traverse(function (obj) {
      if (!obj || !obj.name) return;
      var path = [];
      var p = obj;
      while (p && p !== model) {
        path.unshift(p.name || '(未命名)');
        p = p.parent;
      }
      engineNodeLog.push({
        name: obj.name || '(未命名)',
        type: obj.type,
        path: path.join(' / ')
      });
    });
    if (!window.console || !console.log) return;
    if (console.groupCollapsed) console.groupCollapsed('[engine] GLB 节点清单 · ' + engineNodeLog.length + ' 个命名节点');
    for (var i = 0; i < engineNodeLog.length; i++) {
      var e = engineNodeLog[i];
      console.log('#' + (i + 1) + ' [' + e.type + '] ' + e.name + '　←　' + e.path);
    }
    if (console.groupEnd) console.groupEnd();
    var names = [];
    for (var j = 0; j < engineNodeLog.length; j++) names.push(engineNodeLog[j].name);
    console.log('[engine] 命名节点名称：' + names.join(' | '));
  }

  function updateEngineAnimation(dt) {
    if (!isEngineRunning || isEnginePaused || loadState !== 'ready' || !model) return;
    var now = performance.now();
    if (!engineLastTick) engineLastTick = now;
    var animDelta = (now - engineLastTick) / 1000;
    engineLastTick = now;
    if (!isFinite(animDelta) || animDelta < 0) animDelta = 0;
    if (animDelta > 1) animDelta = 1;
    engineAnimTime += animDelta;
    var t = engineAnimTime;
    if (engineAnimMode === 'float') {
      engineFloatOffset = Math.sin(t * 1.65) * 0.16;
      model.position.y = engineModelBaseY + engineFloatOffset;
      syncHitMeshesHome(engineFloatOffset);
      return;
    }
    var i;
    for (i = 0; i < engineAnimNodes.pistons.length; i++) {
      var piston = engineAnimNodes.pistons[i];
      piston.obj.position.copy(piston.basePos);
      piston.obj.position.y += Math.sin(t * 4.2 + piston.phase) * piston.amplitude;
      piston.obj.quaternion.copy(piston.baseQuat);
    }
    for (i = 0; i < engineAnimNodes.cranks.length; i++) {
      var crank = engineAnimNodes.cranks[i];
      tempQuat.setFromAxisAngle(crank.axis, t * 3.4);
      crank.obj.quaternion.copy(crank.baseQuat).multiply(tempQuat);
    }
    for (i = 0; i < engineAnimNodes.shafts.length; i++) {
      var shaft = engineAnimNodes.shafts[i];
      tempQuat.setFromAxisAngle(shaft.axis, t * 2.1);
      shaft.obj.quaternion.copy(shaft.baseQuat).multiply(tempQuat);
    }
  }

  function engineHasMovingParts() {
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].state !== 'home') return true;
    }
    return false;
  }
  function prepareModel(gltf) {
    model = gltf.scene || (gltf.scenes && gltf.scenes[0]);
    if (!model) throw new Error('GLB 中没有可渲染的场景');

    model.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(model);
    var size = box.getSize(new THREE.Vector3());
    var maxDim = Math.max(size.x, size.y, size.z) || 1;
    var scale = 5.35 / maxDim;
    model.scale.multiplyScalar(scale);
    model.updateMatrixWorld(true);

    box.setFromObject(model);
    var center = box.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.updateMatrixWorld(true);

    box.setFromObject(model);
    model.position.y += 0.18 - box.min.y;
    model.updateMatrixWorld(true);

    box.setFromObject(model);
    engineCenterWorld.copy(box.getCenter(new THREE.Vector3()));
    var finalSize = box.getSize(new THREE.Vector3());

    engineRoot.add(model);
    engineRoot.updateMatrixWorld(true);
    box.setFromObject(model);
    engineCenterWorld.copy(box.getCenter(new THREE.Vector3()));
    engineModelBaseY = model.position.y;
    engineFloatOffset = 0;
    isEngineRunning = false;
    isEnginePaused = false;
    engineResetPending = false;
    engineAnimTime = 0;
    logEngineNodes();

    cam.target.copy(engineCenterWorld);
    cam.target.y += 0.15;
    cam.radius = Math.max(7.6, finalSize.length() * 1.16);
    cam.theta = 0.68;
    cam.phi = 1.10;
    updateCamera();

    hitGroup = new THREE.Group();
    scene.add(hitGroup);
    buildParts();
    detectEngineAnimation();

    var triangles = 0;
    for (var i = 0; i < visualMeshes.length; i++) {
      var geom = visualMeshes[i].geometry;
      if (!geom) continue;
      if (geom.index) triangles += geom.index.count / 3;
      else if (geom.attributes && geom.attributes.position) triangles += geom.attributes.position.count / 3;
    }
    setStatus('V8 ENGINE ONLINE · ' + parts.length + ' MODULES · ' + (triangles / 1000000).toFixed(2) + 'M TRIS', true);
    loadState = 'ready';
    updateEngineButton();
    fallbackShown = false;
    container.setAttribute('data-engine-state', 'ready');
    if (loadingEl) loadingEl.style.display = 'none';
    if (errorEl) errorEl.style.display = 'none';
    if (loadBarEl) loadBarEl.style.width = '100%';
    if (loadTextEl) loadTextEl.textContent = '模型加载完成';
  }

  function onModelLoaded(gltf) {
    try {
      engineGltfCache = gltf;
      prepareModel(gltf);
      resize();
      if (renderer) renderer.render(scene, camera);
    } catch (err) {
      showError('模型解析失败：' + (err && err.message ? err.message : String(err)));
    }
  }

  /* 模型加载失败时放置占位方块：3D 场景不空白、页面不卡死、错误提示仍保留 */
  function showEnginePlaceholder() {
    try {
      if (!THREE || !scene || !renderer || model) return;
      var geo = new THREE.BoxGeometry(2.3, 2.3, 2.3);
      var mat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.35, roughness: 0.55 });
      var box = new THREE.Mesh(geo, mat);
      box.position.y = 1.15;
      box.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x38bdf8 })));
      var group = new THREE.Group();
      group.name = 'engine-placeholder';
      group.add(box);
      scene.add(group);
      model = group;
      if (baseRing) baseRing.visible = false;
      if (cam && cam.target) {
        cam.target.set(0, 1.15, 0);
        cam.radius = 8.4;
        cam.theta = 0.68;
        cam.phi = 1.10;
        updateCamera();
      }
      container.setAttribute('data-engine-state', 'placeholder');
      renderer.render(scene, camera);
    } catch (e) { /* 占位失败时仍保留错误提示，不影响页面其它功能 */ }
  }

  function onLoadError(err) {
    if (loadState === 'ready') return;
    var message = '⚠️ 无法加载 3D 模型。由于浏览器安全限制，请勿直接双击打开此文件。请双击项目文件夹中的 start.bat 启动本地服务器后预览。';
    if (window.location.protocol !== 'file:') {
      message = '无法加载 engine.glb。请确认模型文件与 index.html 位于同一目录，并检查当前服务器是否允许访问 .glb 文件。';
    }
    if (err && err.message) message += '\n\n技术信息：' + err.message;
    showError(message);
    showEnginePlaceholder();
  }

  function loadModel() {
    if (loadState === 'loading' || loadState === 'ready') return;
    if (!THREE) {
      showError('Three.js 未加载，无法启动 3D 引擎。请检查网络后刷新页面。');
      return;
    }
    if (!THREE.GLTFLoader) {
      showError('GLTFLoader 未加载，无法读取 engine.glb。请检查 CDN 脚本是否成功加载。');
      return;
    }
    loadState = 'loading';
    updateEngineButton();
    clearError();
    showLoading();
    modelLoadStarted = true;
    var loader;
    try {
      loader = new THREE.GLTFLoader();
    } catch (err) {
      showError('GLTFLoader 初始化失败：' + (err && err.message ? err.message : String(err)));
      return;
    }
    try {
      if (engineGltfCache) {
        /* 已加载过：直接复用缓存的模型，避免重复下载解析 */
        onModelLoaded(engineGltfCache);
        return;
      }
      loader.load('./engine.glb', onModelLoaded, updateProgress, onLoadError);
    } catch (err) {
      onLoadError(err);
    }
  }

  function updatePointer(clientX, clientY) {
    if (!renderer || !pointer) return;
    var rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pickPart(clientX, clientY, precise) {
    if (!camera || !raycaster || !renderer || !model) return null;
    updatePointer(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    if (precise && visualMeshes.length) {
      var meshHits = raycaster.intersectObjects(visualMeshes, false);
      for (var m = 0; m < meshHits.length; m++) {
        var hitId = meshHits[m].object.userData.partId;
        if (hitId && partById[hitId]) return partById[hitId];
      }
    }
    var hits = raycaster.intersectObjects(hitMeshes, false);
    if (!hits.length) return null;
    hits.sort(function (a, b) {
      return (a.object.userData.volume || 0) - (b.object.userData.volume || 0);
    });
    var id = hits[0].object.userData.partId;
    return id && partById[id] ? partById[id] : null;
  }

  function clearHover() {
    if (hoveredPart && hoveredPart !== selectedPart) clearPartGlow(hoveredPart);
    hoveredPart = null;
  }

  function setHover(part) {
    if (part === hoveredPart) return;
    if (hoveredPart && hoveredPart !== selectedPart) clearPartGlow(hoveredPart);
    hoveredPart = part;
    if (hoveredPart && hoveredPart !== selectedPart) setPartGlow(hoveredPart, 0x00d4ff, 0.88, 0.18);
    if (renderer && renderer.domElement) {
      renderer.domElement.style.cursor = hoveredPart ? 'pointer' : 'grab';
    }
  }

  var activePointers = {}; // pointerId -> {x,y}；用于移动端双指捏合缩放
  var pinchDist = 0;

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (!renderer) return;
    activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(activePointers);
    if (ids.length >= 2) {
      // 第二根手指落下：进入双指捏合缩放（中止单指旋转，避免误触发拾取）
      pinchDist = Math.hypot(activePointers[ids[0]].x - activePointers[ids[1]].x, activePointers[ids[0]].y - activePointers[ids[1]].y);
      pointerMoved = true;
      dragging = false;
      container.classList.remove('is-dragging');
      if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    pinchDist = 0;
    dragging = true;
    pointerMoved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    container.classList.add('is-dragging');
    renderer.domElement.style.cursor = 'grabbing';
    if (renderer.domElement.setPointerCapture) {
      try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!renderer) return;
    if (activePointers[e.pointerId]) activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(activePointers);
    if (ids.length >= 2) {
      // 双指捏合：两指距离变大→镜头拉远；变小→镜头拉近
      var d = Math.hypot(activePointers[ids[0]].x - activePointers[ids[1]].x, activePointers[ids[0]].y - activePointers[ids[1]].y);
      if (pinchDist > 0 && d > 0) {
        cam.radius = Math.max(5.4, Math.min(16, cam.radius * (pinchDist / d)));
        updateCamera();
      }
      pinchDist = d;
      pointerMoved = true;
      return;
    }
    if (dragging) {
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) pointerMoved = true;
      cam.theta -= dx * 0.0072;
      cam.phi = Math.max(0.18, Math.min(Math.PI - 0.18, cam.phi - dy * 0.0072));
      lastX = e.clientX;
      lastY = e.clientY;
      updateCamera();
    } else {
      var part = pickPart(e.clientX, e.clientY, false);
      setHover(part);
    }
  }

  function onPointerUp(e) {
    delete activePointers[e.pointerId];
    if (Object.keys(activePointers).length < 2) pinchDist = 0;
    if (!dragging) return;
    if (Object.keys(activePointers).length > 0) return; // 仍有手指按住：继续旋转，不触发拾取
    dragging = false;
    container.classList.remove('is-dragging');
    if (renderer && renderer.domElement) {
      if (renderer.domElement.releasePointerCapture) {
        try { renderer.domElement.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      renderer.domElement.style.cursor = hoveredPart ? 'pointer' : 'grab';
    }
    if (!pointerMoved) {
      var part = pickPart(e.clientX, e.clientY, true);
      if (part) selectPart(part);
      else if (selectedPart) resetAll();
    }
  }

  function onPointerCancel(e) {
    delete activePointers[e.pointerId];
    if (Object.keys(activePointers).length < 2) pinchDist = 0;
    if (dragging) {
      dragging = false;
      container.classList.remove('is-dragging');
      if (renderer && renderer.domElement) renderer.domElement.style.cursor = hoveredPart ? 'pointer' : 'grab';
    }
  }

  function onPointerLeave() {
    if (!dragging) setHover(null);
  }

  function onWheel(e) {
    if (!renderer) return;
    e.preventDefault();
    cam.radius = Math.max(5.4, Math.min(16, cam.radius + e.deltaY * 0.006));
    updateCamera();
  }

  function resize() {
    if (!renderer || !camera) return;
    var width = container.clientWidth;
    var height = container.clientHeight;
    if (width < 2 || height < 2) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function bindEvents() {
    var canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    if (resetBtn) {
      resetBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        resetAll();
      });
    }
    if (retryBtn) {
      retryBtn.addEventListener('click', function (e) {
        e.preventDefault();
        fallbackShown = false;
        loadState = 'idle';
        if (model) {
          engineRoot.remove(model);
          model = null;
        }
        loadModel();
      });
    }

    var menuItems = container.querySelectorAll('.engine-menu-item');
    for (var i = 0; i < menuItems.length; i++) {
      menuItems[i].addEventListener('click', function () {
        for (var j = 0; j < menuItems.length; j++) menuItems[j].classList.remove('active');
        this.classList.add('active');
      });
    }

    window.addEventListener('resize', duobangThrottle(resize, 200));
    if (window.ResizeObserver) {
      try { new ResizeObserver(resize).observe(container); } catch (err) { /* ignore */ }
    }
  }

  function updateParts(dt) {
    var now = performance.now();
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.state === 'home' || !p.node) continue;
      var u = Math.min(1, Math.max(0, (now - (p.animStart || now)) / (p.animDuration || 760)));
      var e = u * u * (3 - 2 * u);
      if (p.state === 'out') {
        var fromPos = p.animFrom || p.basePos;
        p.node.position.lerpVectors(fromPos, p.targetPos, e);
        p.spinAngle = (p.animSpinFrom || 0) + e * 0.62;
        tempQuat.setFromAxisAngle(spinAxis, p.spinAngle);
        p.node.quaternion.copy(p.baseQuat).multiply(tempQuat);
        if (u >= 1) {
          p.node.position.copy(p.targetPos);
          p.spinAngle = (p.animSpinFrom || 0) + 0.62;
        }
      } else if (p.state === 'returning') {
        var fromPos2 = p.animFrom || p.basePos;
        p.node.position.lerpVectors(fromPos2, p.basePos, e);
        var fromQuat = p.animFromQuat || p.baseQuat;
        p.node.quaternion.copy(fromQuat).slerp(p.baseQuat, e);
        p.spinAngle = (p.animSpinFrom || 0) * (1 - e);
        if (u >= 1) {
          p.node.position.copy(p.basePos);
          p.node.quaternion.copy(p.baseQuat);
          p.state = 'home';
        }
      }
      if (p.hitMesh && p.state !== 'home') {
        tempBox.setFromObject(p.node);
        if (!tempBox.isEmpty()) {
          tempBox.getCenter(tempVec2);
          p.hitMesh.position.copy(tempVec2);
        }
      }
    }
    if (engineResetPending && !engineHasMovingParts()) {
      engineResetPending = false;
      isEnginePaused = false;
      engineLastTick = performance.now();
      if (!isEngineRunning) restoreEnginePose();
    }
  }

  function updateBase(time) {
    if (baseRing) baseRing.material.opacity = 0.30 + 0.08 * Math.sin(time * 1.7);
    if (baseRing2) baseRing2.material.opacity = 0.18 + 0.06 * Math.sin(time * 1.35 + 1.2);
    if (baseLight) baseLight.intensity = 0.55 + 0.14 * Math.sin(time * 1.6);
    if (baseCore) baseCore.material.emissiveIntensity = 0.22 + 0.07 * Math.sin(time * 1.4);
  }

  function animate() {
    if (!renderer) return;
    /* 性能：离开学习中心 / 画布不可见时停帧 */
    if (window.DuoBangPerf && !window.DuoBangPerf.allow('engine3d', 'study', container)) {
      window.DuoBangPerf.resume('engine3d', animate);
      return;
    }
    requestAnimationFrame(animate);
    var dt = clock ? clock.getDelta() : 0.016;
    if (dt > 0.05) dt = 0.05;
    if (container.offsetParent === null) return;
    if (loadState === 'ready') {
      updateParts(dt);
      updateEngineAnimation(dt);
      updateLabelPosition();
    }
    updateBase(performance.now() * 0.001);
    updateCamera();
    renderer.render(scene, camera);
  }

  function installDebugHook() {
    if (!/[?&]db_engine_test=1(?:&|$)/.test(window.location.search)) return;
    window.__dbEngineDebug = {
      get modelStatus() { return loadState; },
      get modelError() { return loadErrorText; },
      get partCount() { return parts.length; },
      get selectedPart() { return selectedPart ? selectedPart.id : null; },
      get hoveredPart() { return hoveredPart ? hoveredPart.id : null; },
      get isExploded() { return !!selectedPart; },
      get isEnginePaused() { return isEnginePaused; },
      get isEngineRunning() { return isEngineRunning; },
      get camRadius() { return cam.radius; },
      get camTheta() { return cam.theta; },
      get camPhi() { return cam.phi; },
      get engineAnimation() {
        return {
          running: isEngineRunning,
          paused: isEnginePaused,
          mode: engineAnimMode,
          matched: engineMatchCount,
          time: engineAnimTime,
          baseY: engineModelBaseY,
          floatOffset: engineFloatOffset
        };
      },
      get nodes() {
        var out = [];
        for (var i = 0; i < engineNodeLog.length; i++) {
          out.push({ name: engineNodeLog[i].name, type: engineNodeLog[i].type, path: engineNodeLog[i].path });
        }
        return out;
      },
      get animationNodes() {
        var out = { pistons: [], cranks: [], shafts: [] };
        var keys = ['pistons', 'cranks', 'shafts'];
        for (var k = 0; k < keys.length; k++) {
          var key = keys[k];
          for (var n = 0; n < engineAnimNodes[key].length; n++) {
            var rec = engineAnimNodes[key][n];
            out[key].push({
              name: rec.obj.name,
              pos: [rec.obj.position.x, rec.obj.position.y, rec.obj.position.z],
              base: [rec.basePos.x, rec.basePos.y, rec.basePos.z]
            });
          }
        }
        return out;
      },
      get powerButton() {
        return enginePowerBtn ? { text: enginePowerBtn.textContent, disabled: !!enginePowerBtn.disabled } : null;
      },
      get fallbackNotice() {
        return engineAnimNote ? { display: engineAnimNote.style.display, text: engineAnimNote.textContent } : null;
      },
      get parts() {
        var out = {};
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          out[p.id] = {
            id: p.id,
            name: p.displayName,
            desc: p.desc,
            spec: p.spec,
            state: p.state,
            pos: [p.node.position.x, p.node.position.y, p.node.position.z],
            base: [p.basePos.x, p.basePos.y, p.basePos.z],
            target: [p.targetPos.x, p.targetPos.y, p.targetPos.z],
            volume: p.volume,
            screen: screenOfPart(p)
          };
        }
        return out;
      },
      get labels() {
        var out = {};
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          out[p.id] = p.labelEl ? {
            display: p.labelEl.style.display,
            left: p.labelEl.style.left,
            top: p.labelEl.style.top,
            text: p.labelEl.textContent
          } : null;
        }
        return out;
      },
      screenOf: function (id) {
        var p = findPart(id);
        return p ? screenOfPart(p) : null;
      },
      selectPart: function (id) {
        var p = findPart(id);
        if (p) selectPart(p);
        return p ? p.id : null;
      },
      peekAt: function (x, y) {
        /* 测试专用：只做拾取，不改变选中/拆解状态 */
        var p = pickPart(x, y, true);
        return p ? p.id : null;
      },
      pickAt: function (x, y) {
        var p = pickPart(x, y, true);
        if (p) selectPart(p);
        else if (selectedPart) resetAll();
        return p ? p.id : null;
      },
      reset: resetAll,
      toggleEngine: function () {
        toggleEngineAnimation();
        return isEngineRunning;
      },
      startEngine: function () {
        startEngineAnimation();
        return isEngineRunning;
      },
      stopEngine: function () {
        stopEngineAnimation();
        return isEngineRunning;
      },
      retryLoad: function () {
        fallbackShown = false;
        loadState = 'idle';
        loadModel();
      },
      get camera() { return camera; },
      get scene() { return scene; },
      get renderer() { return renderer; },
      get container() { return container; },
      get model() { return model; }
    };
  }

  function init() {
    if (initialized) {
      resize();
      return;
    }
    if (!THREE) {
      showError('Three.js 未加载，无法启动 3D 引擎。请检查网络后刷新页面。');
      return;
    }
    if (container.offsetParent === null) return;
    var width = container.clientWidth;
    var height = container.clientHeight;
    if (width < 2 || height < 2) return;

    cam.target = new THREE.Vector3(0, 2.6, 0);
    engineCenterWorld = new THREE.Vector3(0, 2.4, 0);
    tempVec = new THREE.Vector3();
    tempVec2 = new THREE.Vector3();
    tempBox = new THREE.Box3();
    tempQuat = new THREE.Quaternion();
    spinAxis = new THREE.Vector3(0, 1, 0);

    try {
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
      updateCamera();

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.setAttribute('aria-label', 'Perodua Axia V8 引擎数字孪生模型');
      container.appendChild(renderer.domElement);
    } catch (err) {
      showError('当前设备不支持 WebGL，无法显示 3D 引擎。');
      return;
    }

    engineRoot = new THREE.Group();
    scene.add(engineRoot);

    setupEnvironment();
    setupLights();
    setupBase();
    createEngineControls();
    bindEvents();

    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    initialized = true;
    installDebugHook();
    loadModel();
    if (window.DuoBangPerf) window.DuoBangPerf.observe('engine3d', container);
    animate();
  }

  function ensureInit() {
    if (!initialized) init();
    else resize();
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

  if (studyTab && studyTab.classList.contains('active')) setTimeout(ensureInit, 100);
  setTimeout(ensureInit, 250);
  window.addEventListener('load', function () { setTimeout(ensureInit, 150); });
})();
