(() => {
  "use strict";

  const STORAGE_KEY = "star_drift_high_score_v1";

  const canvas = document.getElementById("game-canvas");
  const stage = document.getElementById("stage");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("high-score");
  const comboEl = document.getElementById("combo");
  const livesEl = document.getElementById("lives");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySubtitle = document.getElementById("overlay-subtitle");
  const finalStats = document.getElementById("final-stats");
  const finalScoreEl = document.getElementById("final-score");
  const finalWaveEl = document.getElementById("final-wave");
  const startBtn = document.getElementById("start-btn");
  const pauseBanner = document.getElementById("pause-banner");

  // Logical arena size in CSS pixels (updated dynamically on resize)
  let width = 800;
  let height = 520;
  let dpr = 1;

  // Game state
  let mode = "menu"; // "menu" | "playing" | "paused" | "gameover"
  let score = 0;
  let highScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let lives = 3;
  let wave = 1;
  let combo = 1;
  let comboTimer = 0;
  let shakeTime = 0;
  let lastTime = 0;

  const keys = new Set();
  const pointer = { active: false, x: 0, y: 0 };

  const player = {
    x: 400,
    y: 260,
    radius: 15,
    speed: 320,
    vx: 0,
    vy: 0,
    invuln: 0,
    angle: -Math.PI / 2,
  };

  let star = null;
  let enemies = [];
  let particles = [];
  let bgStars = [];

  // Optional lightweight Web Audio SFX
  let audioCtx = null;
  function playTone(freq, endFreq, duration, type = "sine", gainValue = 0.08) {
    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    width = Math.max(240, Math.floor(rect.width));
    height = Math.max(240, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep entities inside new bounds
    player.x = clamp(player.x, player.radius, width - player.radius);
    player.y = clamp(player.y, player.radius, height - player.radius);
    if (star) {
      star.x = clamp(star.x, 28, width - 28);
      star.y = clamp(star.y, 28, height - 28);
    }
    initBackgroundStars();
  }

  function initBackgroundStars() {
    const count = Math.min(90, Math.floor((width * height) / 7000));
    bgStars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.4,
      alpha: 0.25 + Math.random() * 0.65,
      twinkle: Math.random() * Math.PI * 2,
    }));
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function spawnParticles(x, y, color, count = 14, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        r: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnStar() {
    const margin = 36;
    let x = width * 0.5;
    let y = height * 0.5;
    for (let i = 0; i < 20; i++) {
      const cx = margin + Math.random() * Math.max(10, width - margin * 2);
      const cy = margin + Math.random() * Math.max(10, height - margin * 2);
      if (dist(cx, cy, player.x, player.y) > 95) {
        x = cx;
        y = cy;
        break;
      }
    }
    star = { x, y, r: 11, pulse: 0 };
  }

  function spawnEnemy() {
    const edge = Math.floor(Math.random() * 4);
    const pad = 20;
    let x = pad;
    let y = pad;
    if (edge === 0) {
      x = Math.random() * width;
      y = pad;
    } else if (edge === 1) {
      x = width - pad;
      y = Math.random() * height;
    } else if (edge === 2) {
      x = Math.random() * width;
      y = height - pad;
    } else {
      x = pad;
      y = Math.random() * height;
    }

    // Ensure safe spawn distance from player
    if (dist(x, y, player.x, player.y) < 120) {
      x = width - x;
      y = height - y;
    }

    const baseSpeed = 105 + wave * 18 + Math.random() * 35;
    const angle = Math.atan2(player.y - y, player.x - x) + (Math.random() - 0.5) * 0.8;
    enemies.push({
      x,
      y,
      r: 12 + Math.random() * 4,
      vx: Math.cos(angle) * baseSpeed,
      vy: Math.sin(angle) * baseSpeed,
      spin: Math.random() * Math.PI * 2,
    });
  }

  function updateHUD() {
    scoreEl.textContent = String(score);
    highScoreEl.textContent = String(highScore);
    comboEl.textContent = `x${combo}`;
    livesEl.textContent = "♥".repeat(Math.max(0, lives)) + "♡".repeat(Math.max(0, 3 - lives));
  }

  function resetGame() {
    score = 0;
    lives = 3;
    wave = 1;
    combo = 1;
    comboTimer = 0;
    shakeTime = 0;

    player.x = width / 2;
    player.y = height / 2;
    player.vx = 0;
    player.vy = 0;
    player.invuln = 1.2;
    player.angle = -Math.PI / 2;

    enemies = [];
    particles = [];
    spawnStar();
    spawnEnemy();
    spawnEnemy();
    updateHUD();
  }

  function startGame() {
    resetGame();
    mode = "playing";
    overlay.classList.add("hidden");
    pauseBanner.classList.add("hidden");
    playTone(440, 660, 0.14, "triangle", 0.08);
  }

  function togglePause() {
    if (mode === "playing") {
      mode = "paused";
      pauseBanner.classList.remove("hidden");
    } else if (mode === "paused") {
      mode = "playing";
      pauseBanner.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  function endGame() {
    mode = "gameover";
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(STORAGE_KEY, String(highScore));
    }
    updateHUD();
    overlayTitle.textContent = "GAME OVER";
    overlaySubtitle.textContent = "Ready for another run?";
    finalScoreEl.textContent = String(score);
    finalWaveEl.textContent = String(wave);
    finalStats.classList.remove("hidden");
    startBtn.textContent = "PLAY AGAIN";
    overlay.classList.remove("hidden");
    pauseBanner.classList.add("hidden");
  }

  function update(dt) {
    // Background twinkle
    for (const s of bgStars) {
      s.twinkle += dt * 1.8;
    }

    if (mode !== "playing") return;

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        updateHUD();
      }
    }

    // Player movement (keyboard or pointer)
    let dx = 0;
    let dy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      player.vx = (dx / len) * player.speed;
      player.vy = (dy / len) * player.speed;
    } else if (pointer.active) {
      const px = pointer.x - player.x;
      const py = pointer.y - player.y;
      const d = Math.hypot(px, py);
      if (d > 6) {
        const sp = Math.min(player.speed, d * 8);
        player.vx = (px / d) * sp;
        player.vy = (py / d) * sp;
      } else {
        player.vx *= 0.8;
        player.vy *= 0.8;
      }
    } else {
      player.vx *= Math.pow(0.001, dt);
      player.vy *= Math.pow(0.001, dt);
    }

    player.x = clamp(player.x + player.vx * dt, player.radius, width - player.radius);
    player.y = clamp(player.y + player.vy * dt, player.radius, height - player.radius);

    if (Math.hypot(player.vx, player.vy) > 20) {
      player.angle = Math.atan2(player.vy, player.vx);
    }

    // Star pickup
    if (star) {
      star.pulse += dt * 4.5;
      if (dist(player.x, player.y, star.x, star.y) < player.radius + star.r + 4) {
        score += 10 * combo;
        combo = Math.min(10, combo + 1);
        comboTimer = 3.2;

        if (score > highScore) {
          highScore = score;
          localStorage.setItem(STORAGE_KEY, String(highScore));
        }

        const nextWave = Math.floor(score / 120) + 1;
        if (nextWave > wave) {
          wave = nextWave;
          spawnEnemy();
          playTone(520, 880, 0.22, "square", 0.05);
        } else {
          playTone(620, 980, 0.12, "triangle", 0.08);
        }

        spawnParticles(star.x, star.y, "#fbbf24", 16, 170);
        spawnStar();
        updateHUD();
      }
    }

    // Enemies
    for (const e of enemies) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.spin += dt * 3;

      if (e.x < e.r) {
        e.x = e.r;
        e.vx = Math.abs(e.vx);
      } else if (e.x > width - e.r) {
        e.x = width - e.r;
        e.vx = -Math.abs(e.vx);
      }
      if (e.y < e.r) {
        e.y = e.r;
        e.vy = Math.abs(e.vy);
      } else if (e.y > height - e.r) {
        e.y = height - e.r;
        e.vy = -Math.abs(e.vy);
      }

      if (player.invuln <= 0 && dist(player.x, player.y, e.x, e.y) < player.radius + e.r - 2) {
        lives -= 1;
        combo = 1;
        comboTimer = 0;
        player.invuln = 1.6;
        shakeTime = 0.28;
        spawnParticles(player.x, player.y, "#fb7185", 24, 220);
        playTone(220, 75, 0.28, "sawtooth", 0.1);
        updateHUD();

        if (lives <= 0) {
          endGame();
          return;
        }
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.15, dt);
      p.vy *= Math.pow(0.15, dt);
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function drawBackground() {
    ctx.fillStyle = "#060a12";
    ctx.fillRect(0, 0, width, height);

    // Subtle grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Twinkling stars
    for (const s of bgStars) {
      const a = s.alpha * (0.65 + 0.35 * Math.sin(s.twinkle));
      ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStar() {
    if (!star) return;
    const pulse = 1 + Math.sin(star.pulse) * 0.16;
    const outer = star.r * pulse;
    const inner = outer * 0.48;

    ctx.save();
    ctx.translate(star.x, star.y);
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawEnemies() {
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.spin);
      ctx.shadowColor = "#fb7185";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#f43f5e";
      ctx.strokeStyle = "#fecdd3";
      ctx.lineWidth = 2;

      const s = e.r;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer() {
    if (player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 18;

    // Thruster glow
    ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
    ctx.beginPath();
    ctx.moveTo(-player.radius + 2, -6);
    ctx.lineTo(-player.radius - 10 - Math.random() * 5, 0);
    ctx.lineTo(-player.radius + 2, 6);
    ctx.closePath();
    ctx.fill();

    // Ship body
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.radius + 4, 0);
    ctx.lineTo(-player.radius, -player.radius * 0.78);
    ctx.lineTo(-player.radius * 0.55, 0);
    ctx.lineTo(-player.radius, player.radius * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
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
    ctx.save();
    if (shakeTime > 0) {
      const mag = shakeTime * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawBackground();
    drawStar();
    drawEnemies();
    drawPlayer();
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

  // Events
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
      return;
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  function setPointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
  }

  canvas.addEventListener("pointerdown", (e) => {
    pointer.active = true;
    setPointer(e);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (pointer.active) setPointer(e);
  });

  window.addEventListener("pointerup", () => {
    pointer.active = false;
  });

  startBtn.addEventListener("click", startGame);

  // Initial setup
  highScoreEl.textContent = String(highScore);
  resizeCanvas();
  resetGame();
  mode = "menu";
  lastTime = performance.now();
  requestAnimationFrame(loop);
})();
