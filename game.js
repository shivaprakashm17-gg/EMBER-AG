(() => {
  "use strict";

  // Virtual coordinate system (1000 x 560) scaled cleanly onto any responsive canvas
  const VW = 1000;
  const VH = 560;

  const canvas = document.getElementById("game-canvas");
  const stage = document.getElementById("stage");
  const ctx = canvas.getContext("2d");

  const hudLevel = document.getElementById("hud-level");
  const hudCalib = document.getElementById("hud-calib");
  const hudProgress = document.getElementById("hud-progress");
  const releaseBtn = document.getElementById("release-btn");
  const restartBtn = document.getElementById("restart-btn");
  const muteBtn = document.getElementById("mute-btn");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySubtitle = document.getElementById("overlay-subtitle");
  const overlayBtn = document.getElementById("overlay-btn");
  const overlaySecondaryBtn = document.getElementById("overlay-secondary-btn");
  const pauseBanner = document.getElementById("pause-banner");

  // Audio state
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playClick(pitch = 520) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.48, now + 0.045);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  function playChime(freqs, dur = 0.22, type = "sine") {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      g.gain.setValueAtTime(0.001, now + idx * 0.09);
      g.gain.linearRampToValueAtTime(0.09, now + idx * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + dur + 0.02);
    });
  }

  // Level definitions
  const LEVELS = [
    {
      name: "Level 1 — Apprentice Hearth",
      start: { x: 96, y: 120 },
      goal: { x: 892, y: 416, r: 34 },
      platforms: [
        // Start chute
        { x1: 52, y1: 162, x2: 215, y2: 192 },
        // Mid landing
        { x1: 455, y1: 274, x2: 545, y2: 288 },
        // Goal crucible deck
        { x1: 810, y1: 438, x2: 948, y2: 438 },
      ],
      nodes: [
        {
          id: 0,
          label: "M1",
          x: 225,
          y: 412,
          r: 44,
          value: -0.65, // -1 .. 1
          target: 0.25,
          tol: 0.14,
          coupledTo: 1,
          coupleRatio: 0.22,
          bridge: { cx: 336, cy: 238, len: 256, baseAngle: 0.14, maxTilt: 0.42 },
        },
        {
          id: 1,
          label: "M2",
          x: 685,
          y: 128,
          r: 44,
          value: 0.7,
          target: 0.18,
          tol: 0.14,
          coupledTo: 0,
          coupleRatio: -0.18,
          bridge: { cx: 678, cy: 356, len: 286, baseAngle: 0.34, maxTilt: 0.45 },
        },
      ],
      hazards: [],
      drafts: [],
    },
    {
      name: "Level 2 — Coupled Bellows",
      start: { x: 86, y: 102 },
      goal: { x: 902, y: 434, r: 34 },
      platforms: [
        { x1: 46, y1: 146, x2: 175, y2: 170 },
        { x1: 375, y1: 248, x2: 435, y2: 258 },
        { x1: 635, y1: 336, x2: 685, y2: 344 },
        { x1: 830, y1: 454, x2: 952, y2: 454 },
      ],
      nodes: [
        {
          id: 0,
          label: "M1",
          x: 165,
          y: 422,
          r: 40,
          value: -0.75,
          target: 0.22,
          tol: 0.14,
          coupledTo: 1,
          coupleRatio: 0.32,
          bridge: { cx: 276, cy: 210, len: 222, baseAngle: 0.24, maxTilt: 0.42 },
        },
        {
          id: 1,
          label: "M2",
          x: 506,
          y: 112,
          r: 40,
          value: 0.65,
          target: 0.16,
          tol: 0.14,
          coupledTo: 2,
          coupleRatio: -0.28,
          bridge: { cx: 536, cy: 296, len: 214, baseAngle: 0.28, maxTilt: 0.42 },
        },
        {
          id: 2,
          label: "M3",
          x: 806,
          y: 148,
          r: 40,
          value: -0.58,
          target: 0.28,
          tol: 0.14,
          coupledTo: 0,
          coupleRatio: 0.2,
          bridge: { cx: 760, cy: 396, len: 186, baseAngle: 0.38, maxTilt: 0.45 },
        },
      ],
      hazards: [
        { x: 350, y: 396, r: 22 },
      ],
      drafts: [
        { x: 468, y: 180, w: 96, h: 250, fx: -35, fy: -185, period: 4.4, phase: 0 },
        { x: 706, y: 210, w: 86, h: 225, fx: 28, fy: -165, period: 3.8, phase: 1.7 },
      ],
    },
  ];

  // Runtime state
  let levelIndex = 0;
  let unlockedLevel = 0;
  let mode = "menu"; // "menu" | "playing" | "paused" | "win" | "lose" | "complete"
  let selectedNode = 0;
  let nodes = [];
  let platforms = [];
  let hazards = [];
  let drafts = [];
  let startPos = { x: 96, y: 120 };
  let goalPos = { x: 892, y: 416, r: 34 };
  let marble = null;
  let particles = [];
  let embers = [];
  let roomTime = 0;
  let lastTime = 0;
  let clickTickAccum = 0;

  // Input state
  const keys = new Set();
  let draggingNode = -1;
  let dragLastAngle = 0;

  // Responsive transform cache
  let viewScale = 1;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const cw = Math.max(240, Math.floor(rect.width));
    const ch = Math.max(180, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);

    viewScale = Math.min(cw / VW, ch / VH);
    viewOffsetX = (cw - VW * viewScale) * 0.5;
    viewOffsetY = (ch - VH * viewScale) * 0.5;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function screenToVirtual(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - viewOffsetX) / viewScale,
      y: (sy - viewOffsetY) / viewScale,
    };
  }

  function initEmbers() {
    embers = Array.from({ length: 46 }, () => ({
      x: Math.random() * VW,
      y: Math.random() * VH,
      r: 1 + Math.random() * 2.2,
      vy: 16 + Math.random() * 32,
      vx: -10 + Math.random() * 20,
      alpha: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function spawnBurst(x, y, color, count = 18, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        r: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function resetMarble() {
    marble = {
      x: startPos.x,
      y: startPos.y,
      vx: 0,
      vy: 0,
      r: 12,
      released: false,
    };
    releaseBtn.textContent = "DROP";
  }

  function loadLevel(idx) {
    levelIndex = clamp(idx, 0, LEVELS.length - 1);
    const def = LEVELS[levelIndex];
    startPos = { ...def.start };
    goalPos = { ...def.goal };
    platforms = def.platforms.map((p) => ({ ...p }));
    hazards = def.hazards.map((h) => ({ ...h }));
    drafts = def.drafts.map((d) => ({ ...d, strength: 0 }));
    nodes = def.nodes.map((n) => ({
      ...n,
      bridge: { ...n.bridge },
      aligned: false,
      gearAngle: n.value * Math.PI * 1.4,
    }));
    selectedNode = 0;
    particles = [];
    resetMarble();
    updateAlignmentFlags();
    updateHUD();
  }

  function getBridgeEndpoints(node) {
    const b = node.bridge;
    const angle = b.baseAngle + node.value * b.maxTilt;
    const hx = Math.cos(angle) * (b.len * 0.5);
    const hy = Math.sin(angle) * (b.len * 0.5);
    return {
      x1: b.cx - hx,
      y1: b.cy - hy,
      x2: b.cx + hx,
      y2: b.cy + hy,
      angle,
    };
  }

  function updateAlignmentFlags() {
    for (const n of nodes) {
      n.aligned = Math.abs(n.value - n.target) <= n.tol;
    }
  }

  function adjustNode(index, delta, allowCoupling = true) {
    const n = nodes[index];
    if (!n) return;
    const prev = n.value;
    n.value = clamp(n.value + delta, -1, 1);
    const applied = n.value - prev;
    if (Math.abs(applied) < 0.0001) return;

    n.gearAngle += applied * Math.PI * 1.6;
    if (allowCoupling && n.coupledTo !== undefined && nodes[n.coupledTo]) {
      const target = nodes[n.coupledTo];
      const coupledDelta = applied * n.coupleRatio;
      target.value = clamp(target.value + coupledDelta, -1, 1);
      target.gearAngle += coupledDelta * Math.PI * 1.6;
    }

    updateAlignmentFlags();
    updateHUD();

    clickTickAccum += Math.abs(applied);
    if (clickTickAccum > 0.06) {
      clickTickAccum = 0;
      playClick(n.aligned ? 720 : 480);
    }
  }

  function releaseMarble() {
    if (mode !== "playing") return;
    if (!marble.released) {
      marble.released = true;
      marble.vx = 52;
      releaseBtn.textContent = "RESET";
      playChime([330, 440], 0.14, "triangle");
    } else {
      resetMarble();
      playClick(340);
    }
  }

  function updateHUD() {
    hudLevel.textContent = `${levelIndex + 1} / ${LEVELS.length}`;
    const alignedCount = nodes.filter((n) => n.aligned).length;
    hudCalib.textContent = `${alignedCount} / ${nodes.length}`;
    hudCalib.classList.toggle("ok", alignedCount === nodes.length);
    hudCalib.classList.toggle("accent", alignedCount !== nodes.length);

    if (marble) {
      const p = clamp((marble.x - startPos.x) / Math.max(1, goalPos.x - startPos.x), 0, 1);
      hudProgress.style.width = `${Math.round(p * 100)}%`;
    }
  }

  function showOverlay(title, subtitle, primaryText, secondaryText = null) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    overlayBtn.textContent = primaryText;
    if (secondaryText) {
      overlaySecondaryBtn.textContent = secondaryText;
      overlaySecondaryBtn.classList.remove("hidden");
    } else {
      overlaySecondaryBtn.classList.add("hidden");
    }
    overlay.classList.remove("hidden");
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function resolveSegmentCollision(x1, y1, x2, y2, thickness = 6) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 1e-4) return;

    const t = clamp(((marble.x - x1) * vx + (marble.y - y1) * vy) / lenSq, 0, 1);
    const cx = x1 + vx * t;
    const cy = y1 + vy * t;

    const dx = marble.x - cx;
    const dy = marble.y - cy;
    const dist = Math.hypot(dx, dy);
    const minDist = marble.r + thickness;

    if (dist < minDist && dist > 1e-4) {
      const nx = dx / dist;
      const ny = dy / dist;
      marble.x += nx * (minDist - dist);
      marble.y += ny * (minDist - dist);

      const vn = marble.vx * nx + marble.vy * ny;
      if (vn < 0) {
        const restitution = 0.24;
        marble.vx -= (1 + restitution) * vn * nx;
        marble.vy -= (1 + restitution) * vn * ny;

        // Tangential rolling friction
        const tx = -ny;
        const ty = nx;
        const vt = marble.vx * tx + marble.vy * ty;
        marble.vx -= tx * vt * 0.015;
        marble.vy -= ty * vt * 0.015;
      }
    }
  }

  function update(dt) {
    roomTime += dt;

    // Drifting embers
    for (const e of embers) {
      e.phase += dt * 2.4;
      e.y -= e.vy * dt;
      e.x += (e.vx + Math.sin(e.phase) * 9) * dt;
      if (e.y < -10) {
        e.y = VH + 10;
        e.x = Math.random() * VW;
      }
      if (e.x < -10) e.x = VW + 10;
      if (e.x > VW + 10) e.x = -10;
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.25, dt);
      p.vy *= Math.pow(0.25, dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (mode !== "playing") return;

    // Keyboard dial adjustment
    let dir = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA") || keys.has("KeyQ")) dir -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD") || keys.has("KeyE")) dir += 1;
    if (dir !== 0) {
      adjustNode(selectedNode, dir * dt * 1.15);
    }

    // Intermittent charcoal drafts
    for (const d of drafts) {
      const wave = Math.sin((roomTime * Math.PI * 2) / d.period + d.phase);
      d.strength = wave > 0.15 ? (wave - 0.15) / 0.85 : 0;
    }

    // Marble physics
    if (marble.released) {
      const gravity = 470;
      marble.vy += gravity * dt;

      // Apply charcoal draft forces
      for (const d of drafts) {
        if (
          d.strength > 0.05 &&
          marble.x > d.x &&
          marble.x < d.x + d.w &&
          marble.y > d.y &&
          marble.y < d.y + d.h
        ) {
          marble.vx += d.fx * d.strength * dt;
          marble.vy += d.fy * d.strength * dt;
        }
      }

      marble.x += marble.vx * dt;
      marble.y += marble.vy * dt;

      // Side walls
      if (marble.x < 34 + marble.r) {
        marble.x = 34 + marble.r;
        marble.vx = Math.abs(marble.vx) * 0.45;
      } else if (marble.x > VW - 34 - marble.r) {
        marble.x = VW - 34 - marble.r;
        marble.vx = -Math.abs(marble.vx) * 0.45;
      }

      // Platform & bridge collisions
      for (const p of platforms) {
        resolveSegmentCollision(p.x1, p.y1, p.x2, p.y2, 7);
      }
      for (const n of nodes) {
        const seg = getBridgeEndpoints(n);
        resolveSegmentCollision(seg.x1, seg.y1, seg.x2, seg.y2, 6);
      }

      // Hazard collisions
      for (const h of hazards) {
        if (Math.hypot(marble.x - h.x, marble.y - h.y) < marble.r + h.r) {
          spawnBurst(marble.x, marble.y, "#e2583e", 26, 180);
          playChime([220, 140], 0.25, "sawtooth");
          mode = "lose";
          showOverlay(
            "FORGE FAILURE",
            "The marble struck a spinning iron slag gear. Re-align the bridges and try again.",
            "RETRY LEVEL"
          );
          return;
        }
      }

      // Hearth pit fall check
      if (marble.y > VH - 14) {
        spawnBurst(marble.x, VH - 22, "#ff8c2b", 26, 175);
        playChime([200, 120], 0.28, "sawtooth");
        mode = "lose";
        showOverlay(
          "LOST TO THE HEARTH",
          "The glowing marble dropped into the dying embers. Tune the micrometer dials and drop again.",
          "RETRY LEVEL"
        );
        return;
      }

      // Goal crucible check
      if (Math.hypot(marble.x - goalPos.x, marble.y - goalPos.y) < goalPos.r) {
        spawnBurst(goalPos.x, goalPos.y, "#ffd166", 34, 220);
        playChime([523, 659, 784], 0.28, "triangle");
        if (levelIndex + 1 < LEVELS.length) {
          unlockedLevel = Math.max(unlockedLevel, levelIndex + 1);
          mode = "win";
          showOverlay(
            "LEVEL 1 COMPLETE",
            "The crucible is lit! Level 2 — Coupled Bellows is now unlocked.",
            "PLAY LEVEL 2",
            "REPLAY LEVEL 1"
          );
        } else {
          mode = "complete";
          showOverlay(
            "MASTER CALIBRATOR",
            "You conquered both bellows rooms and aligned every brass micrometer!",
            "PLAY AGAIN",
            "REPLAY LEVEL 2"
          );
        }
        return;
      }

      updateHUD();
    }
  }

  function drawGear(cx, cy, outerR, teeth, rot, fill, stroke, hubFill) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    const innerR = outerR * 0.8;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hubFill;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawRoomBackground() {
    // Base dark stone wall
    ctx.fillStyle = "#191512";
    ctx.fillRect(0, 0, VW, VH);

    // Masonry courses
    const bh = 40;
    const bw = 92;
    for (let row = 0; row * bh < VH + bh; row++) {
      const y = row * bh;
      const ox = (row % 2) * (bw / 2);
      for (let col = -1; col * bw < VW + bw; col++) {
        const x = col * bw + ox;
        const hash = Math.abs(Math.sin(row * 12.9898 + col * 78.233)) % 1;
        const shade = Math.floor(24 + hash * 16);
        ctx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 1})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }

    // Hearth ember radial glow
    const pulse = 0.88 + 0.12 * Math.sin(roomTime * 4);
    const g = ctx.createRadialGradient(VW * 0.5, VH * 1.02, 30, VW * 0.5, VH * 0.9, VW * 0.62);
    g.addColorStop(0, `rgba(255, 118, 28, ${(0.34 * pulse).toFixed(3)})`);
    g.addColorStop(0.42, `rgba(170, 56, 16, ${(0.15 * pulse).toFixed(3)})`);
    g.addColorStop(1, "rgba(10, 7, 5, 0.58)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);

    // Animated bellows on left wall
    const pump = 0.5 + 0.5 * Math.sin(roomTime * 2.5);
    const bx = 42 + pump * 30;
    ctx.fillStyle = "#3a2316";
    ctx.strokeStyle = "#c99642";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(20, 250);
    ctx.lineTo(bx, 272 - pump * 10);
    ctx.lineTo(bx + 26, 294);
    ctx.lineTo(bx, 316 + pump * 10);
    ctx.lineTo(20, 338);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass perimeter pipes
    ctx.strokeStyle = "#8a622d";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(24, VH);
    ctx.moveTo(VW - 24, 0);
    ctx.lineTo(VW - 24, VH);
    ctx.moveTo(0, 24);
    ctx.lineTo(VW, 24);
    ctx.stroke();

    ctx.strokeStyle = "#d9a85a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(20, VH);
    ctx.moveTo(VW - 28, 0);
    ctx.lineTo(VW - 28, VH);
    ctx.moveTo(0, 20);
    ctx.lineTo(VW, 20);
    ctx.stroke();

    // Hearth grate along bottom
    ctx.fillStyle = "#181210";
    ctx.fillRect(30, VH - 24, VW - 60, 24);
    ctx.fillStyle = `rgba(255, 110, 24, ${(0.52 * pulse).toFixed(3)})`;
    ctx.fillRect(42, VH - 18, VW - 84, 14);
    ctx.fillStyle = "#26211e";
    for (let x = 52; x < VW - 42; x += 30) {
      ctx.fillRect(x, VH - 24, 8, 24);
    }

    // Drifting ambient embers
    for (const e of embers) {
      const a = e.alpha * (0.65 + 0.35 * Math.sin(e.phase));
      ctx.fillStyle = `rgba(255, 166, 62, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCouplingChains() {
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 2.5;
    for (const n of nodes) {
      if (n.coupledTo !== undefined && nodes[n.coupledTo]) {
        const t = nodes[n.coupledTo];
        ctx.strokeStyle = "rgba(217, 168, 90, 0.35)";
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawDrafts() {
    for (const d of drafts) {
      if (d.strength <= 0.04) {
        ctx.strokeStyle = "rgba(255, 120, 40, 0.14)";
        ctx.setLineDash([4, 8]);
        ctx.strokeRect(d.x, d.y, d.w, d.h);
        ctx.setLineDash([]);
        continue;
      }
      const grad = ctx.createLinearGradient(d.x, d.y + d.h, d.x, d.y);
      grad.addColorStop(0, `rgba(255, 118, 28, ${(0.28 * d.strength).toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 118, 28, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(d.x, d.y, d.w, d.h);

      // Rising draft streaks
      ctx.strokeStyle = `rgba(255, 190, 96, ${(0.55 * d.strength).toFixed(3)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const lx = d.x + 16 + i * ((d.w - 32) / 3);
        const offset = (roomTime * 150 + i * 48) % d.h;
        const ly = d.y + d.h - offset;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 6, Math.max(d.y, ly - 32));
        ctx.stroke();
      }
    }
  }

  function drawPlatformsAndBridges() {
    // Fixed iron platforms
    for (const p of platforms) {
      ctx.save();
      ctx.strokeStyle = "#2b2522";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(p.x2, p.y2);
      ctx.stroke();

      ctx.strokeStyle = "#6e5c4d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1 - 3);
      ctx.lineTo(p.x2, p.y2 - 3);
      ctx.stroke();
      ctx.restore();
    }

    // Adjustable micrometer bridges
    for (const n of nodes) {
      const seg = getBridgeEndpoints(n);
      ctx.save();
      if (n.aligned) {
        ctx.shadowColor = "#8be07b";
        ctx.shadowBlur = 16;
      }
      ctx.strokeStyle = n.aligned ? "#4f9a44" : "#6c3f26";
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      ctx.strokeStyle = n.aligned ? "#c2ffb4" : "#e0a64b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1 - 2);
      ctx.lineTo(seg.x2, seg.y2 - 2);
      ctx.stroke();

      // Pivot bolt
      ctx.fillStyle = "#c99642";
      ctx.beginPath();
      ctx.arc(n.bridge.cx, n.bridge.cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawMicrometerNodes() {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const isSelected = i === selectedNode;

      // Outer brass coupling gear
      drawGear(
        n.x,
        n.y,
        n.r + 10,
        12,
        n.gearAngle,
        isSelected ? "#9b6f2d" : "#5e4320",
        isSelected ? "#f5cf7a" : "#c99642",
        "#221a14"
      );

      // Calibration ring & ticks
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.strokeStyle = n.aligned ? "#8be07b" : isSelected ? "#f8d486" : "#a8834d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, n.r - 4, 0, Math.PI * 2);
      ctx.stroke();

      for (let t = -8; t <= 8; t++) {
        const a = (t / 8) * Math.PI * 0.72 - Math.PI / 2;
        ctx.strokeStyle = "rgba(248, 224, 178, 0.55)";
        ctx.lineWidth = t % 4 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (n.r - 12), Math.sin(a) * (n.r - 12));
        ctx.lineTo(Math.cos(a) * (n.r - 5), Math.sin(a) * (n.r - 5));
        ctx.stroke();
      }

      // Target calibration notch
      const targetAngle = n.target * Math.PI * 0.72 - Math.PI / 2;
      ctx.fillStyle = "#8be07b";
      ctx.beginPath();
      ctx.arc(Math.cos(targetAngle) * (n.r - 8), Math.sin(targetAngle) * (n.r - 8), 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Current thimble needle
      const needleAngle = n.value * Math.PI * 0.72 - Math.PI / 2;
      ctx.strokeStyle = n.aligned ? "#8be07b" : "#ff9b3d";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(needleAngle) * (n.r - 11), Math.sin(needleAngle) * (n.r - 11));
      ctx.stroke();

      // Center label
      ctx.fillStyle = "#f7ead7";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.label, 0, 14);
      ctx.restore();
    }
  }

  function drawHazards() {
    for (const h of hazards) {
      ctx.save();
      ctx.shadowColor = "#e2583e";
      ctx.shadowBlur = 12;
      drawGear(h.x, h.y, h.r, 8, roomTime * 1.9, "#2d2320", "#e2583e", "#6e2c1b");
      ctx.restore();
    }
  }

  function drawGoalAndMarble() {
    // Goal crucible
    ctx.save();
    ctx.translate(goalPos.x, goalPos.y);
    ctx.shadowColor = "#ff9d2e";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#2b1d12";
    ctx.strokeStyle = "#f3c46b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, goalPos.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff8c2b";
    ctx.beginPath();
    ctx.arc(0, 0, goalPos.r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1f1308";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GOAL", 0, 0);
    ctx.restore();

    // Marble
    if (marble) {
      ctx.save();
      ctx.translate(marble.x, marble.y);
      ctx.shadowColor = "#ffb347";
      ctx.shadowBlur = 16;
      const mg = ctx.createRadialGradient(-4, -4, 2, 0, 0, marble.r);
      mg.addColorStop(0, "#fff5d6");
      mg.addColorStop(0.55, "#ffae36");
      mg.addColorStop(1, "#c44b12");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, 0, marble.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function render() {
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    ctx.fillStyle = "#120d0a";
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(viewOffsetX, viewOffsetY);
    ctx.scale(viewScale, viewScale);

    drawRoomBackground();
    drawCouplingChains();
    drawDrafts();
    drawPlatformsAndBridges();
    drawHazards();
    drawMicrometerNodes();
    drawGoalAndMarble();
    drawParticles();

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Tab"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyM") {
      muted = !muted;
      muteBtn.textContent = muted ? "🔇" : "🔊";
      muteBtn.setAttribute("aria-pressed", String(muted));
      return;
    }
    if (e.code === "KeyP") {
      if (mode === "playing") {
        mode = "paused";
        pauseBanner.classList.remove("hidden");
      } else if (mode === "paused") {
        mode = "playing";
        pauseBanner.classList.add("hidden");
        lastTime = performance.now();
      }
      return;
    }
    if (e.code === "KeyR") {
      loadLevel(levelIndex);
      mode = "playing";
      hideOverlay();
      pauseBanner.classList.add("hidden");
      return;
    }
    if (e.code === "Tab" && mode === "playing") {
      selectedNode = (selectedNode + 1) % nodes.length;
      playClick(420);
      return;
    }
    if (e.code === "Digit1" && nodes[0]) {
      selectedNode = 0;
      playClick(420);
    } else if (e.code === "Digit2" && nodes[1]) {
      selectedNode = 1;
      playClick(460);
    } else if (e.code === "Digit3" && nodes[2]) {
      selectedNode = 2;
      playClick(500);
    }
    if (e.code === "Space" && mode === "playing") {
      releaseMarble();
      return;
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "playing") return;
    const pt = screenToVirtual(e.clientX, e.clientY);
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (Math.hypot(pt.x - n.x, pt.y - n.y) <= n.r + 16) {
        selectedNode = i;
        draggingNode = i;
        dragLastAngle = Math.atan2(pt.y - n.y, pt.x - n.x);
        playClick(440);
        return;
      }
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (draggingNode < 0 || mode !== "playing") return;
    const pt = screenToVirtual(e.clientX, e.clientY);
    const n = nodes[draggingNode];
    const angle = Math.atan2(pt.y - n.y, pt.x - n.x);
    let delta = angle - dragLastAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    dragLastAngle = angle;
    adjustNode(draggingNode, delta * 0.65);
  });

  window.addEventListener("pointerup", () => {
    draggingNode = -1;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (mode !== "playing") return;
      e.preventDefault();
      const pt = screenToVirtual(e.clientX, e.clientY);
      for (let i = 0; i < nodes.length; i++) {
        if (Math.hypot(pt.x - nodes[i].x, pt.y - nodes[i].y) <= nodes[i].r + 22) {
          selectedNode = i;
          break;
        }
      }
      adjustNode(selectedNode, e.deltaY > 0 ? 0.08 : -0.08);
    },
    { passive: false }
  );

  releaseBtn.addEventListener("click", releaseMarble);
  restartBtn.addEventListener("click", () => {
    loadLevel(levelIndex);
    mode = "playing";
    hideOverlay();
    pauseBanner.classList.add("hidden");
  });
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
    muteBtn.setAttribute("aria-pressed", String(muted));
  });

  overlayBtn.addEventListener("click", () => {
    if (mode === "menu") {
      loadLevel(0);
    } else if (mode === "win") {
      loadLevel(Math.min(unlockedLevel, levelIndex + 1));
    } else if (mode === "lose") {
      loadLevel(levelIndex);
    } else if (mode === "complete") {
      loadLevel(0);
    }
    mode = "playing";
    hideOverlay();
    pauseBanner.classList.add("hidden");
    playChime([392, 523], 0.16, "triangle");
  });

  overlaySecondaryBtn.addEventListener("click", () => {
    if (mode === "win") loadLevel(0);
    else if (mode === "complete") loadLevel(1);
    mode = "playing";
    hideOverlay();
    pauseBanner.classList.add("hidden");
  });

  // Boot
  initEmbers();
  resizeCanvas();
  loadLevel(0);
  lastTime = performance.now();
  requestAnimationFrame(loop);
})();
