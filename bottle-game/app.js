/* 2D bottle shooter (canvas)
   Update:
   - Result modal appears ONLY after the LAST bottle breaks
   - ...and ONLY after the break effect finishes (delay)
   - During the final break effect, shooting is locked
*/

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");
const accEl   = document.getElementById("acc");
const ammoEl  = document.getElementById("ammo");
const hitEl   = document.getElementById("hit");
const totalEl = document.getElementById("total");

const startModal = document.getElementById("startModal");
const endModal   = document.getElementById("endModal");
const bottleInput= document.getElementById("bottleCount");
const startBtn   = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");
const backToStartBtn = document.getElementById("backToStartBtn");

const endTitle   = document.getElementById("endTitle");
const resultBadge= document.getElementById("resultBadge");
const starRow    = document.getElementById("starRow");
const resScore   = document.getElementById("resScore");
const resAcc     = document.getElementById("resAcc");
const resHit     = document.getElementById("resHit");
const resShots   = document.getElementById("resShots");
const resultTip  = document.getElementById("resultTip");

function fitCanvas() {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width  = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width  = window.innerWidth + "px";
  canvas.style.height = window.innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// -------- assets from HTML --------
function getImg(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error("Asset tapılmadı: " + id);
  return el;
}
function waitForImages(imgEls) {
  return new Promise((resolve, reject) => {
    const pending = imgEls.filter(img => !img.complete);
    if (pending.length === 0) return resolve();

    let done = 0;
    const onDone = () => {
      done++;
      if (done === pending.length) resolve();
    };

    pending.forEach(img => {
      img.addEventListener("load", onDone, { once: true });
      img.addEventListener("error", () => reject(new Error("Asset yüklənmədi: " + img.src)), { once: true });
    });
  });
}

let imgs = null;

// -------- game state ----------
let bottles = [];
let particles = [];

let running = false;
let bottleCount = 3;
let ammo = 0;

let score = 0;
let combo = 0;
let shots = 0;
let hits = 0;

let lastTime = 0;

let crosshair = { x: window.innerWidth/2, y: window.innerHeight/2 };
let firingFlashT = 0;

let shakeT = 0;
let shakeMag = 0;

// FINAL BREAK CONTROL
let endPending = false;
let endDelayT = 0;           // countdown
let shootingLocked = false;  // lock after last bottle breaks
const FINAL_DELAY_SECONDS = 0.90; // >= particle max life (0.8) so effect finishes

// -------- helpers ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a,b) => a + Math.random()*(b-a);

function resetHUD() {
  scoreEl.textContent = score;
  comboEl.textContent = combo;
  ammoEl.textContent = ammo;
  hitEl.textContent = hits;
  totalEl.textContent = bottleCount;
  const acc = shots ? Math.round((hits/shots)*100) : 0;
  accEl.textContent = acc + "%";
}

function spawnBottles(n) {
  bottles = [];
  const w = window.innerWidth;
  const topY = 110;
  const spacing = w / (n + 1);

  for (let i = 0; i < n; i++) {
    const anchorX = spacing * (i + 1);
    const ropeLen = rand(115, 190);
    const angle0 = rand(-0.45, 0.45);

    const scale = 0.55;
    const bw = imgs.bottleFull.naturalWidth * scale;
    const bh = imgs.bottleFull.naturalHeight * scale;
    const hitR = Math.max(28, Math.min(85, Math.sqrt((bw*bw + bh*bh)) * 0.30));

    bottles.push({
      anchorX,
      anchorY: topY,
      ropeLen,
      angle: angle0,
      angVel: rand(-0.9, 0.9),
      angAcc: 0,
      hit: false,
      hitR,
      scale,
    });
  }
}

function addParticles(x, y, count=14) {
  for (let i=0;i<count;i++){
    particles.push({
      x, y,
      vx: rand(-180, 180),
      vy: rand(-260, 90),
      life: rand(0.35, 0.8),
      size: rand(2, 4),
    });
  }
}

function doShake(mag=6, dur=0.12){
  shakeMag = Math.max(shakeMag, mag);
  shakeT = Math.max(shakeT, dur);
}

function worldToBottlePos(b) {
  const x = b.anchorX + Math.sin(b.angle) * b.ropeLen;
  const y = b.anchorY + Math.cos(b.angle) * b.ropeLen;
  return {x, y};
}

function drawRopeImage(ax, ay, bx, by) {
  const rope = imgs.rope;
  if (!rope) return;

  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);

  const thickness = 10;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.drawImage(rope, 0, -thickness/2, len, thickness);
  ctx.restore();
}

// -------- pointer controls --------
function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX ?? e.touches?.[0]?.clientX ?? 0) - rect.left;
  const y = (e.clientY ?? e.touches?.[0]?.clientY ?? 0) - rect.top;
  return {x, y};
}

function setAimFromEvent(e){
  const p = pointerPos(e);
  crosshair.x = p.x;
  crosshair.y = p.y;
}

function beginFinalSequence() {
  // start countdown AFTER last break effect has been spawned
  endPending = true;
  endDelayT = FINAL_DELAY_SECONDS;
  shootingLocked = true;
}

function tryShoot(e){
  if (!running) return;
  e.preventDefault();

  if (shootingLocked) return; // lock during final break effect

  if (ammo <= 0) return;

  ammo--;
  shots++;
  firingFlashT = 0.08;
  doShake(5, 0.10);

  setAimFromEvent(e);
  const p = { x: crosshair.x, y: crosshair.y };

  let hitSomething = false;
  let justBrokeNewBottle = false;

  for (const b of bottles) {
    const bp = worldToBottlePos(b);
    const dx = p.x - bp.x;
    const dy = p.y - bp.y;

    if ((dx*dx + dy*dy) <= (b.hitR*b.hitR)) {
      hitSomething = true;

      if (!b.hit) {
        b.hit = true;
        hits++;
        combo++;
        score += 100 + combo*15;
        justBrokeNewBottle = true;
      } else {
        score += 15;
        combo++;
      }

      // spawn break effect
      addParticles(bp.x, bp.y, 18);
      doShake(8, 0.14);
      b.angVel += rand(-0.9, 0.9);

      break;
    }
  }

  if (!hitSomething) {
    combo = 0;
    score = Math.max(0, score - 10);
  }

  resetHUD();

  // If we just broke a bottle, check if it's the last one.
  if (justBrokeNewBottle) {
    const allHit = bottles.every(b => b.hit);
    if (allHit) {
      // IMPORTANT: do NOT show modal immediately
      // wait until break effect is finished
      beginFinalSequence();
    }
  }
}

canvas.addEventListener("pointerdown", (e) => {
  setAimFromEvent(e);
  tryShoot(e);
}, { passive:false });

canvas.addEventListener("pointermove", (e) => {
  if (!running) return;
  setAimFromEvent(e);
}, { passive:false });

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// -------- game loop ----------
function step(dt){
  // bottles swing forever even when endPending
  for (const b of bottles) {
    const g = 3.2;
    b.angAcc = -g * Math.sin(b.angle);
    b.angVel += b.angAcc * dt;

    b.angVel *= 0.999;
    b.angVel += rand(-0.06, 0.06) * dt;
    b.angVel = clamp(b.angVel, -2.2, 2.2);

    b.angle  += b.angVel * dt;
  }

  // particles update
  particles = particles.filter(p => {
    p.life -= dt;
    p.vy += 520 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.life > 0;
  });

  // shake
  if (shakeT > 0) {
    shakeT -= dt;
    if (shakeT <= 0) {
      shakeMag = 0;
      shakeT = 0;
    }
  }

  firingFlashT = Math.max(0, firingFlashT - dt);

  // FINAL: count down then end
  if (endPending) {
    endDelayT -= dt;

    // We wait for BOTH:
    // - countdown finished (>= particle lifespan)
    // - and particles are already gone (safety)
    if (endDelayT <= 0 && particles.length === 0) {
      endPending = false;
      endGame(true);
    }
  }
}

function draw(){
  const w = window.innerWidth;
  const h = window.innerHeight;

  let ox = 0, oy = 0;
  if (shakeT > 0) {
    ox = rand(-shakeMag, shakeMag);
    oy = rand(-shakeMag, shakeMag);
  }

  ctx.save();
  ctx.translate(ox, oy);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0b0c10");
  grad.addColorStop(1, "#111827");
  ctx.fillStyle = grad;
  ctx.fillRect(-ox, -oy, w, h);

  for (const b of bottles) {
    const bp = worldToBottlePos(b);

    drawRopeImage(b.anchorX, b.anchorY, bp.x, bp.y);

    const sprite = b.hit ? imgs.bottleBroken : imgs.bottleFull;
    const scale = b.scale;
    const sw = sprite.naturalWidth * scale;
    const sh = sprite.naturalHeight * scale;

    ctx.save();
    ctx.translate(bp.x, bp.y);
    ctx.rotate(b.angle * 0.35);
    ctx.drawImage(sprite, -sw/2, -sh/2, sw, sh);
    ctx.restore();
  }

  for (const p of particles) {
    const a = clamp(p.life / 0.8, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgba(200,255,200,0.9)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const gunScale = 0.55;
  const gunImg = (firingFlashT > 0) ? imgs.gunFire : imgs.gunIdle;
  const gw = gunImg.naturalWidth * gunScale;
  const gh = gunImg.naturalHeight * gunScale;
  ctx.drawImage(gunImg, w - gw - 20, h - gh - 14, gw, gh);

  if (firingFlashT > 0 && imgs.muzzle) {
    const mf = imgs.muzzle;
    const mfs = 0.45;
    const mw = mf.naturalWidth * mfs;
    const mh = mf.naturalHeight * mfs;
    ctx.globalAlpha = clamp(firingFlashT / 0.08, 0, 1);
    ctx.drawImage(mf, w - 200, h - 225, mw, mh);
    ctx.globalAlpha = 1;
  }

  // ammo bottom-left
  if (imgs.bullet) {
    const bimg = imgs.bullet;
    const bs = 0.35;
    const bw = bimg.naturalWidth * bs;
    const bh = bimg.naturalHeight * bs;

    const padding = 14;
    const y = h - bh - padding;
    const x = padding;

    const maxShow = 18;
    const show = Math.min(ammo, maxShow);

    for (let i=0;i<show;i++){
      ctx.drawImage(bimg, x + i*(bw+6), y, bw, bh);
    }

    if (ammo > maxShow) {
      ctx.fillStyle = "rgba(230,237,243,0.9)";
      ctx.font = "14px system-ui";
      ctx.fillText("+" + (ammo - maxShow), x + show*(bw+6) + 6, y + 18);
    }
  }

  // crosshair
  if (imgs.crosshair) {
    const ch = imgs.crosshair;
    const cs = 0.55;
    const cw = ch.naturalWidth * cs;
    const chh = ch.naturalHeight * cs;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(ch, crosshair.x - cw/2, crosshair.y - chh/2, cw, chh);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function loop(t){
  if (!running) return;
  const now = t / 1000;
  const dt = Math.min(0.033, now - lastTime);
  lastTime = now;

  step(dt);
  draw();
  requestAnimationFrame(loop);
}

// -------- result modal rating (3 stars) --------
function calcStars(allHit, accuracy, usedShots, totalBottles){
  if (allHit && (accuracy >= 75 || usedShots === totalBottles)) return 3;
  if (allHit || accuracy >= 55) return 2;
  if (hits > 0) return 1;
  return 0;
}
function setStarRow(stars){
  starRow.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
}
function pickTip(stars, accuracy){
  if (stars === 3) return "Əfsanə! Combo və dəqiqlik çox yaxşıdır 🔥";
  if (stars === 2) return accuracy < 55 ? "Bir az daha sakit nişan al 😉" : "Çox yaxşı! 3 ulduza az qaldı ✨";
  if (stars === 1) return "İpucu: Şişələr sallananda öncədən nişan al 🎯";
  return "Başla: Ekrana toxun və şişələri vur! 💥";
}

// -------- start/end ----------
function startGame(n){
  bottleCount = clamp(Number(n || 3), 1, 50);
  ammo = bottleCount;

  score = 0;
  combo = 0;
  shots = 0;
  hits = 0;
  particles = [];

  endPending = false;
  endDelayT = 0;
  shootingLocked = false;

  spawnBottles(bottleCount);
  resetHUD();

  endModal.classList.add("hidden");
  startModal.classList.add("hidden");

  running = true;
  lastTime = performance.now()/1000;

  crosshair.x = window.innerWidth / 2;
  crosshair.y = window.innerHeight / 2;

  requestAnimationFrame(loop);
}

function endGame(allHit){
  running = false;

  const accuracy = shots ? Math.round((hits/shots)*100) : 0;
  const stars = calcStars(allHit, accuracy, shots, bottleCount);

  endTitle.textContent = "Tebrikler!";
  resultBadge.textContent = "SON ŞİŞƏ DƏ SINdı ✅";

  setStarRow(stars);

  resScore.textContent = score;
  resAcc.textContent = accuracy + "%";
  resHit.textContent = `${hits}/${bottleCount}`;
  resShots.textContent = shots;

  resultTip.textContent = pickTip(stars, accuracy);

  endModal.classList.remove("hidden");
}

startBtn.addEventListener("click", () => startGame(bottleInput.value));
restartBtn.addEventListener("click", () => startGame(bottleInput.value));
backToStartBtn.addEventListener("click", () => {
  endModal.classList.add("hidden");
  startModal.classList.remove("hidden");
});

// boot
(async function init(){
  try {
    imgs = {
      bottleFull:   getImg("asset-bottleFull"),
      bottleBroken: getImg("asset-bottleBroken"),
      bullet:       getImg("asset-bullet"),
      crosshair:    getImg("asset-crosshair"),
      muzzle:       getImg("asset-muzzle"),
      gunIdle:      getImg("asset-gunIdle"),
      gunFire:      getImg("asset-gunFire"),
      rope:         getImg("asset-rope"),
    };

    await waitForImages(Object.values(imgs));
  } catch (e) {
    alert(String(e.message || e));
    return;
  }

  resetHUD();
})();
