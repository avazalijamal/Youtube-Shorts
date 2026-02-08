(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const distEl = document.getElementById("dist");
  const spdEl = document.getElementById("spd");
  const restartBtn = document.getElementById("restart");

  // Şəkilləri DOM-dan götürürük (HTML-də gizli <img> kimi yüklənib)
  const bgImg = document.getElementById("bgImg");
  const sheet = document.getElementById("penguinSheet");

  // Sprite sheet config (2 sıra x 4 sütun = 8 frame)
  const SHEET_COLS = 4;
  const SHEET_ROWS = 2;
  const TOTAL_FRAMES = SHEET_COLS * SHEET_ROWS;

  let frameW = 256;
  let frameH = 256;

  function computeFrameSizeIfReady() {
    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
      frameW = Math.floor(sheet.naturalWidth / SHEET_COLS);
      frameH = Math.floor(sheet.naturalHeight / SHEET_ROWS);
    }
  }

  // sheet artıq cache-dən yüklənibsə:
  computeFrameSizeIfReady();
  // yoxsa load olanda:
  sheet?.addEventListener("load", computeFrameSizeIfReady);

  // --- Input ---
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
    ) {
      e.preventDefault();
    }
    keys.add(e.key);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key));

  // --- Helpers ---
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // --- World / camera ---
  let cameraX = 0;
  let distance = 0;

  // --- Player ---
  const player = {
    screenX: 220,
    y: 360,
    w: 82,
    h: 92,
    vx: 0,
    vy: 0,
    speed: 260,
    dashSpeed: 480,
    dashTime: 0,
    animFrame: 0,
    animTimer: 0,
    animFPS: 12,
  };

  const GROUND_Y = 390;

  // Background scroll settings
  const BG_PARALLAX = 0.7;

  function reset() {
    cameraX = 0;
    distance = 0;

    player.y = GROUND_Y;
    player.vx = 0;
    player.vy = 0;
    player.dashTime = 0;
    player.animFrame = 0;
    player.animTimer = 0;

    distEl.textContent = "0";
    spdEl.textContent = "0";
  }

  restartBtn.addEventListener("click", reset);

  function drawScrollingBackground() {
    if (!(bgImg && bgImg.complete && bgImg.naturalWidth > 0)) {
      ctx.fillStyle = "#1b2150";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }

    // Fon şəkli canvas hündürlüyünə uyğun (sonsuz horizontal tile)
    const scale = canvas.height / bgImg.naturalHeight;
    const dw = bgImg.naturalWidth * scale;
    const dh = canvas.height;

    let offset = -(cameraX * BG_PARALLAX) % dw;
    if (offset > 0) offset -= dw;

    for (let x = offset; x < canvas.width; x += dw) {
      ctx.drawImage(bgImg, x, 0, dw, dh);
    }

    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawPenguin(frameIndex) {
    // kölgə
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(
      player.screenX + player.w / 2,
      player.y + player.h + 10,
      player.w * 0.55,
      12,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    if (!(sheet && sheet.complete && sheet.naturalWidth > 0)) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(player.screenX, player.y, player.w, player.h);
      return;
    }

    const col = frameIndex % SHEET_COLS;
    const row = Math.floor(frameIndex / SHEET_COLS);
    const sx = col * frameW;
    const sy = row * frameH;

    ctx.drawImage(
      sheet,
      sx,
      sy,
      frameW,
      frameH,
      player.screenX,
      player.y,
      player.w,
      player.h,
    );
  }

  // --- Main loop ---
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  function update(dt) {
    let ix = 0,
      iy = 0;
    if (keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("ArrowRight")) ix += 1;
    if (keys.has("ArrowUp")) iy -= 1;
    if (keys.has("ArrowDown")) iy += 1;

    const wantsDash = keys.has(" ") || keys.has("Spacebar");
    if (player.dashTime <= 0 && wantsDash && (ix !== 0 || iy !== 0)) {
      player.dashTime = 0.18;
    }

    const speed = player.dashTime > 0 ? player.dashSpeed : player.speed;
    if (player.dashTime > 0) player.dashTime -= dt;

    const len = Math.hypot(ix, iy) || 1;
    const tx = (ix / len) * speed;
    const ty = (iy / len) * speed;

    player.vx = lerp(player.vx, tx, 0.22);
    player.vy = lerp(player.vy, ty, 0.22);

    // dünya hərəkəti
    cameraX += player.vx * dt;

    // y hərəkəti
    player.y += player.vy * dt;
    player.y = clamp(player.y, 120, GROUND_Y);

    distance = Math.max(0, cameraX);
    distEl.textContent = String(Math.floor(distance / 10));
    spdEl.textContent = String(Math.floor(Math.abs(player.vx)));

    const moving = Math.abs(player.vx) > 10 || Math.abs(player.vy) > 10;
    if (moving) {
      player.animTimer += dt;
      const frameDur = 1 / player.animFPS;
      while (player.animTimer >= frameDur) {
        player.animTimer -= frameDur;
        player.animFrame = (player.animFrame + 1) % TOTAL_FRAMES;
      }
    } else {
      player.animFrame = 0;
      player.animTimer = 0;
    }
  }

  function draw() {
    drawScrollingBackground();

    // yüngül qar dumanı effekti (istəsən sil)
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    drawPenguin(player.animFrame);

    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "14px system-ui";
    ctx.fillText("Ox düymələri: hərəkət | Space: dash", 14, 26);
    ctx.restore();
  }

  reset();
  requestAnimationFrame(loop);
})();
