/* ============================================================
   DuoBang 多帮 · 汽车底盘与悬挂 3D
   源: index.html 第 21154-21764 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== 汽车底盘与悬挂 3D（学习中心） ==================== */
(function () {
  'use strict';

  var container = document.getElementById('chassis-container');
  if (!container) return;

  var THREE = window.THREE;
  var stateButtons = Array.prototype.slice.call(document.querySelectorAll('.chassis-btn[data-state]'));
  var statusEl = document.getElementById('chassis-status');
  var studyTab = document.getElementById('studyTab');

  var STATUS_TEXT = {
    normal: '正常行驶 · 四轮抓地，悬挂轻微压缩回弹',
    'flat-tire': '左前轮爆胎 · 左前轮塌陷，车身向左侧严重倾斜',
    'bad-shock': '减震器损坏 · 弹簧失去阻尼，车身持续上下弹跳',
    'steer-broken': '转向拉杆断裂 · 前轮失去约束，剧烈左右摆动'
  };

  var scene = null;
  var camera = null;
  var renderer = null;
  var clock = null;
  var carGroup = null;
  var bodyGroup = null;
  var tieRodGroup = null;
  var tieRodHalves = [];
  var gridGroup = null;
  var wheels = [];
  var steerPivots = [];
  var springGroups = [];
  var roadMarkers = [];
  var fallbackEl = null;
  var initialized = false;

  var currentState = 'normal';
  var travel = 0;
  var spin = 0;
  var elapsed = 0;
  var dragging = false;
  var lastX = 0;
  var lastY = 0;

  var cam = { theta: -0.3, phi: 1.02, radius: 7.4, target: null };

  var WHEEL_BASE_Y = 0.5;
  var WHEEL_RADIUS = 0.5;
  var RAIL_Y = 0.98;

  container.setAttribute('data-chassis-state', currentState);

  /* ==================== 工具 ==================== */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function showFallback(message) {
    if (fallbackEl) return;
    fallbackEl = document.createElement('div');
    fallbackEl.style.cssText = 'position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding:24px; text-align:center; color:#bbb; font-size:14px; line-height:1.7;';
    fallbackEl.textContent = message;
    container.appendChild(fallbackEl);
  }

  function tubeBetween(from, to, radius, material) {
    var dir = new THREE.Vector3().subVectors(to, from);
    var length = dir.length();
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), material);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  function createSpring(material) {
    var turns = 6;
    var radius = 0.16;
    var segments = turns * 18;
    var points = [];
    var i;
    for (i = 0; i <= segments; i++) {
      var t = i / segments;
      var angle = t * Math.PI * 2 * turns;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, t, Math.sin(angle) * radius));
    }
    var curve = new THREE.CatmullRomCurve3(points);
    var geometry = new THREE.TubeGeometry(curve, segments, 0.021, 6, false);
    return new THREE.Mesh(geometry, material);
  }

  /* ==================== 场景搭建 ==================== */
  function buildChassis() {
    var bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2f3a46, metalness: 0.05, roughness: 0.92,
      transparent: true, opacity: 0.55, side: THREE.DoubleSide
    });
    var cabinMat = new THREE.MeshStandardMaterial({
      color: 0x46505b, metalness: 0.05, roughness: 0.9,
      transparent: true, opacity: 0.3, side: THREE.DoubleSide
    });
    var frameMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b4, metalness: 0.85, roughness: 0.32 });
    var darkFrameMat = new THREE.MeshStandardMaterial({ color: 0x5d6673, metalness: 0.8, roughness: 0.45 });
    var edgeMat = new THREE.LineBasicMaterial({ color: 0x93a9bf, transparent: true, opacity: 0.6 });

    carGroup = new THREE.Group();
    scene.add(carGroup);

    bodyGroup = new THREE.Group();
    carGroup.add(bodyGroup);

    /* 半透明车身 */
    var body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 4.6), bodyMat);
    body.position.y = 1.3;
    bodyGroup.add(body);
    body.add(new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), edgeMat));

    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 2.1), cabinMat);
    cabin.position.set(0, 1.78, -0.25);
    bodyGroup.add(cabin);
    cabin.add(new THREE.LineSegments(new THREE.EdgesGeometry(cabin.geometry), edgeMat));

    /* 车架纵梁 */
    [-0.82, 0.82].forEach(function (x) {
      var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 4.3, 10), frameMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(x, RAIL_Y, 0);
      bodyGroup.add(rail);
    });

    /* 车架横梁 */
    [-1.55, 0, 1.55].forEach(function (z) {
      var cross = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.9, 10), frameMat);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, RAIL_Y, z);
      bodyGroup.add(cross);
    });

    /* 连接左右纵梁的斜撑 */
    [-1.55, 1.55].forEach(function (z) {
      var brace = tubeBetween(
        new THREE.Vector3(-0.82, RAIL_Y, z),
        new THREE.Vector3(0.82, RAIL_Y, z < 0 ? z - 0.45 : z + 0.45),
        0.035,
        darkFrameMat
      );
      bodyGroup.add(brace);
    });

    /* 前后轮轴 */
    [-1.55, 1.55].forEach(function (z) {
      var axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 8), darkFrameMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, WHEEL_BASE_Y, z);
      carGroup.add(axle);
    });

    buildSteering();
  }

  function buildSteering() {
    var rodMat = new THREE.MeshStandardMaterial({ color: 0xc0cad6, metalness: 0.85, roughness: 0.3 });
    tieRodGroup = new THREE.Group();
    tieRodGroup.position.set(0, 0.42, 1.82);
    carGroup.add(tieRodGroup);

    /* 左右两段拉杆，断裂时从中间错开下垂 */
    [-1, 1].forEach(function (side) {
      var half = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.02, 8), rodMat);
      half.rotation.z = Math.PI / 2;
      half.position.x = side * 0.53;
      tieRodGroup.add(half);
      tieRodHalves.push(half);
    });

    [-1, 1].forEach(function (side) {
      var link = tubeBetween(
        new THREE.Vector3(side * 1.02, 0, 0),
        new THREE.Vector3(side * 1.5, 0.08, -0.27),
        0.034,
        rodMat
      );
      tieRodGroup.add(link);
    });
  }

  function buildWheels() {
    var tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.95, metalness: 0.05 });
    var rimMat = new THREE.MeshStandardMaterial({ color: 0xc3ccd6, metalness: 0.9, roughness: 0.25 });
    var treadMat = new THREE.MeshStandardMaterial({ color: 0x8d97a2, metalness: 0.6, roughness: 0.45 });
    var springMat = new THREE.MeshStandardMaterial({ color: 0xd6dee7, metalness: 0.85, roughness: 0.28 });
    var damperMat = new THREE.MeshStandardMaterial({ color: 0x77828f, metalness: 0.8, roughness: 0.4 });
    var armMat = new THREE.MeshStandardMaterial({ color: 0x6c7784, metalness: 0.75, roughness: 0.45 });

    var wheelDefs = [
      { x: -1.5, z: 1.55, front: true },
      { x: 1.5, z: 1.55, front: true },
      { x: -1.5, z: -1.55, front: false },
      { x: 1.5, z: -1.55, front: false }
    ];

    wheelDefs.forEach(function (def, index) {
      var steerGroup = new THREE.Group();
      steerGroup.position.set(def.x, WHEEL_BASE_Y, def.z);
      carGroup.add(steerGroup);

      var spinGroup = new THREE.Group();
      steerGroup.add(spinGroup);

      /* 轮胎（圆柱轴线沿 X） */
      var tire = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.34, 28), tireMat);
      tire.rotation.z = Math.PI / 2;
      spinGroup.add(tire);

      /* 轮辋圆环与辐条，用来体现旋转 */
      [-0.18, 0.18].forEach(function (offset) {
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 8, 26), rimMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = offset;
        spinGroup.add(ring);
      });

      for (var s = 0; s < 4; s++) {
        var spoke = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.92), rimMat);
        spoke.rotation.x = s * Math.PI / 4;
        spinGroup.add(spoke);
      }

      /* 胎面浅色标记，转速更容易看出来 */
      for (var m = 0; m < 8; m++) {
        var angle = m * Math.PI / 4;
        var mark = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.12), treadMat);
        mark.position.set(0, Math.cos(angle) * 0.48, Math.sin(angle) * 0.48);
        mark.rotation.x = angle;
        spinGroup.add(mark);
      }

      /* 悬挂：螺旋弹簧 + 中央减震筒 */
      var springGroup = new THREE.Group();
      springGroup.position.set(def.x, WHEEL_BASE_Y, def.z);
      carGroup.add(springGroup);

      var spring = createSpring(springMat);
      springGroup.add(spring);

      var damper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 10), damperMat);
      damper.position.y = 0.5;
      springGroup.add(damper);

      /* 悬挂下摆臂 */
      var arm = tubeBetween(
        new THREE.Vector3(def.x * 0.55, 0.78, def.z),
        new THREE.Vector3(def.x, WHEEL_BASE_Y, def.z),
        0.042,
        armMat
      );
      carGroup.add(arm);

      var wheel = {
        steer: steerGroup,
        spin: spinGroup,
        x: def.x,
        z: def.z,
        front: def.front,
        index: index
      };
      wheels.push(wheel);
      springGroups.push({ group: springGroup, wheel: wheel });
      if (def.front) steerPivots.push(steerGroup);
    });
  }

  function buildGround() {
    var groundMat = new THREE.MeshStandardMaterial({ color: 0x101317, roughness: 1, metalness: 0 });
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    scene.add(ground);

    gridGroup = new THREE.Group();
    var grid = new THREE.GridHelper(40, 40, 0x3e5f80, 0x202b36);
    grid.position.y = 0.012;
    if (grid.material) {
      grid.material.transparent = true;
      grid.material.opacity = 0.8;
    }
    gridGroup.add(grid);
    scene.add(gridGroup);

    var laneMat = new THREE.MeshBasicMaterial({ color: 0x5a7fa6, transparent: true, opacity: 0.78 });
    var streakMat = new THREE.MeshBasicMaterial({ color: 0x2d3a47, transparent: true, opacity: 0.6 });
    var laneGeometry = new THREE.BoxGeometry(0.1, 0.012, 0.95);
    var streakGeometry = new THREE.BoxGeometry(0.16, 0.01, 1.25);

    [-3.3, 3.3].forEach(function (x, laneIndex) {
      for (var i = 0; i < 14; i++) {
        var dash = new THREE.Mesh(laneGeometry, laneMat);
        dash.position.set(x, 0.02, -16.8 + i * 2.6);
        scene.add(dash);
        roadMarkers.push({ mesh: dash, speed: 0.95 + laneIndex * 0.05 });
      }
    });

    for (var j = 0; j < 30; j++) {
      var streak = new THREE.Mesh(streakGeometry, streakMat);
      streak.position.set(-5.6 + Math.random() * 11.2, 0.015, -17 + Math.random() * 34);
      scene.add(streak);
      roadMarkers.push({ mesh: streak, speed: 0.8 + Math.random() * 0.6 });
    }
  }

  function buildLights() {
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));

    var keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(6, 12, 8);
    scene.add(keyLight);

    var fillLight = new THREE.DirectionalLight(0x9ecbff, 0.35);
    fillLight.position.set(-8, 5, -7);
    scene.add(fillLight);

    var rimLight = new THREE.DirectionalLight(0xffd9a8, 0.25);
    rimLight.position.set(0, 3, -9);
    scene.add(rimLight);
  }

  /* ==================== 相机与交互 ==================== */
  function updateCamera() {
    var sinPhi = Math.sin(cam.phi);
    camera.position.set(
      cam.target.x + cam.radius * sinPhi * Math.sin(cam.theta),
      cam.target.y + cam.radius * Math.cos(cam.phi),
      cam.target.z + cam.radius * sinPhi * Math.cos(cam.theta)
    );
    camera.lookAt(cam.target);
  }

  function resize() {
    if (!renderer || !camera) return;
    if (container.offsetParent === null) return;
    var width = container.clientWidth;
    var height = container.clientHeight;
    if (width < 2 || height < 2) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function bindEvents() {
    var canvas = renderer.domElement;

    canvas.addEventListener('mousedown', function (event) {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.style.cursor = 'grabbing';
      event.preventDefault();
    });

    window.addEventListener('mousemove', function (event) {
      if (!dragging) return;
      var dx = event.clientX - lastX;
      var dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      cam.theta -= dx * 0.007;
      cam.phi = clamp(cam.phi - dy * 0.006, 0.28, 1.4);
      updateCamera();
    });

    window.addEventListener('mouseup', function () {
      if (!dragging) return;
      dragging = false;
      canvas.style.cursor = 'grab';
    });

    canvas.addEventListener('touchstart', function (event) {
      if (event.touches.length !== 1) return;
      dragging = true;
      lastX = event.touches[0].clientX;
      lastY = event.touches[0].clientY;
    }, { passive: true });

    canvas.addEventListener('touchmove', function (event) {
      if (!dragging || event.touches.length !== 1) return;
      var touch = event.touches[0];
      var dx = touch.clientX - lastX;
      var dy = touch.clientY - lastY;
      lastX = touch.clientX;
      lastY = touch.clientY;
      cam.theta -= dx * 0.007;
      cam.phi = clamp(cam.phi - dy * 0.006, 0.28, 1.4);
      updateCamera();
      event.preventDefault();
    }, { passive: false });

    canvas.addEventListener('touchend', function () {
      dragging = false;
    });

    canvas.addEventListener('wheel', function (event) {
      event.preventDefault();
      cam.radius = clamp(cam.radius + (event.deltaY > 0 ? 0.55 : -0.55), 5.2, 14);
      updateCamera();
    }, { passive: false });

    window.addEventListener('resize', duobangThrottle(resize, 200));

    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); }).observe(container);
    }

    stateButtons.forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        applyState(button.getAttribute('data-state'));
      });
    });
  }

  /* ==================== 状态机 ==================== */
  function applyState(state) {
    if (!STATUS_TEXT[state]) state = 'normal';
    currentState = state;
    container.setAttribute('data-chassis-state', state);
    stateButtons.forEach(function (button) {
      var isActive = button.getAttribute('data-state') === state;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    if (statusEl) statusEl.textContent = STATUS_TEXT[state];
  }

  function updateChassis(dt) {
    elapsed += dt;
    travel += dt * 3.8;
    spin += dt * 7.0;

    /* 地面网格向后滚动，制造行驶错觉 */
    gridGroup.position.z = -(travel % 1);
    for (var r = 0; r < roadMarkers.length; r++) {
      var marker = roadMarkers[r];
      marker.mesh.position.z -= dt * 3.8 * marker.speed;
      if (marker.mesh.position.z < -18) marker.mesh.position.z += 36;
    }

    var bodyY = Math.sin(elapsed * 2.3) * 0.012 + Math.sin(elapsed * 6.1) * 0.004;
    var roll = Math.sin(elapsed * 1.7) * 0.006;
    var pitch = Math.sin(elapsed * 2.1) * 0.005;
    var tieWobble = 0;

    for (var w = 0; w < wheels.length; w++) {
      wheels[w].steer.position.y = WHEEL_BASE_Y;
      wheels[w].steer.scale.set(1, 1, 1);
      wheels[w].spin.rotation.x = spin;
    }
    if (steerPivots.length >= 2) {
      steerPivots[0].rotation.y = 0;
      steerPivots[1].rotation.y = 0;
    }

    if (currentState === 'flat-tire') {
      /* 左前轮塌陷并压扁 */
      var flatWheel = wheels[0];
      flatWheel.steer.position.y = 0.4 + Math.sin(elapsed * 26) * 0.018;
      flatWheel.steer.scale.set(1.08, 0.68, 1.08);
      bodyY = -0.055 + Math.sin(elapsed * 14) * 0.014;
      roll = 0.31 + Math.sin(elapsed * 10.5) * 0.05;
      pitch = Math.sin(elapsed * 8.7) * 0.012;
      tieWobble = Math.sin(elapsed * 12) * 0.03;
    } else if (currentState === 'bad-shock') {
      /* 减震失效：车身大幅上下波浪弹跳 */
      bodyY = Math.sin(elapsed * 13.5) * 0.26 + Math.sin(elapsed * 7.2 + 1.2) * 0.08 + 0.04;
      roll = Math.sin(elapsed * 5.6) * 0.05;
      pitch = Math.sin(elapsed * 8.4) * 0.04;
      tieWobble = Math.sin(elapsed * 18) * 0.02;
    } else if (currentState === 'steer-broken') {
      /* 转向拉杆断裂：两个前轮独立剧烈摆动 */
      if (steerPivots.length >= 2) {
        steerPivots[0].rotation.y = Math.sin(elapsed * 18.5) * 0.62 + Math.sin(elapsed * 33) * 0.18;
        steerPivots[1].rotation.y = Math.sin(elapsed * 17.2 + 1.7) * 0.62 + Math.sin(elapsed * 29 + 0.6) * 0.18;
      }
      roll = Math.sin(elapsed * 12) * 0.014;
      tieWobble = Math.sin(elapsed * 23) * 0.12;
    } else {
      /* 正常行驶：轻微颠簸，悬挂压缩回弹 */
      tieWobble = Math.sin(elapsed * 2.4) * 0.004;
    }

    bodyGroup.position.y = bodyY;
    bodyGroup.rotation.z = roll;
    bodyGroup.rotation.x = pitch;

    /* 弹簧随车身高度拉伸 / 压缩 */
    for (var g = 0; g < springGroups.length; g++) {
      var entry = springGroups[g];
      var wheelInfo = entry.wheel;
      var frameY = RAIL_Y + bodyY + wheelInfo.x * Math.sin(roll) - wheelInfo.z * Math.sin(pitch);
      var wheelY = wheelInfo.steer.position.y;
      var length = clamp(frameY - wheelY, 0.2, 1.0);
      entry.group.position.y = wheelY;
      entry.group.scale.y = length;
    }

    if (tieRodGroup) {
      var rodBroken = currentState === 'steer-broken';
      tieRodGroup.rotation.y = tieWobble;
      tieRodGroup.position.x = Math.sin(elapsed * 24) * tieWobble * 0.25;
      for (var h = 0; h < tieRodHalves.length; h++) {
        var half = tieRodHalves[h];
        half.position.y = rodBroken ? (h === 0 ? -0.035 : -0.065) : 0;
        half.rotation.z = Math.PI / 2 + (rodBroken ? (h === 0 ? 0.13 : -0.16) : 0);
        half.rotation.y = rodBroken ? Math.sin(elapsed * 21 + h * 2.1) * 0.22 : 0;
      }
    }
  }

  /* ==================== 渲染循环 ==================== */
  function animate() {
    if (!renderer) return;
    /* 性能：离开学习中心 / 画布不可见时停帧 */
    if (window.DuoBangPerf && !window.DuoBangPerf.allow('chassis3d', 'study', container)) {
      window.DuoBangPerf.resume('chassis3d', animate);
      return;
    }
    requestAnimationFrame(animate);

    var dt = clock.getDelta();
    if (dt > 0.05) dt = 0.05;
    if (container.offsetParent === null) return;

    updateChassis(dt);
    renderer.render(scene, camera);
  }

  /* ==================== 初始化 ==================== */
  function init() {
    if (initialized) {
      resize();
      return;
    }
    if (!THREE) {
      showFallback('3D 组件加载失败（Three.js 未就绪），请检查网络后刷新页面。');
      return;
    }
    if (container.offsetParent === null) return;

    var width = container.clientWidth;
    var height = container.clientHeight;
    if (width < 2 || height < 2) return;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      showFallback('当前设备不支持 WebGL，无法显示 3D 底盘。');
      return;
    }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x15181c);
    scene.fog = new THREE.Fog(0x15181c, 16, 34);
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 200);
    cam.target = new THREE.Vector3(0, 0.95, 0);
    updateCamera();

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('aria-label', '汽车底盘与悬挂系统 3D 模型');
    container.appendChild(renderer.domElement);

    buildLights();
    buildChassis();
    buildWheels();
    buildGround();
    bindEvents();

    clock = new THREE.Clock();
    initialized = true;

    applyState(currentState);
    updateChassis(0.016);
    renderer.render(scene, camera);
    if (window.DuoBangPerf) window.DuoBangPerf.observe('chassis3d', container);
    animate();
  }

  function ensureInit() {
    if (!initialized) init();
    else resize();
  }

  /* 学习中心 Tab 切换后再初始化（隐藏时容器尺寸为 0） */
  if (studyTab && window.MutationObserver) {
    var chassisTabObserver = new MutationObserver(function () {
      if (studyTab.classList.contains('active')) {
        setTimeout(ensureInit, 60);
        setTimeout(ensureInit, 350);
      }
    });
    chassisTabObserver.observe(studyTab, { attributes: true, attributeFilter: ['class'] });
  }

  if (studyTab && studyTab.classList.contains('active')) setTimeout(ensureInit, 120);
  setTimeout(ensureInit, 300);
  window.addEventListener('load', function () { setTimeout(ensureInit, 200); });
})();
