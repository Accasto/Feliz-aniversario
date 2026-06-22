const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let W = window.innerWidth;
let H = window.innerHeight;
let baseX = W / 2;
let baseY = H - H * 0.12;

// ---- Deterministic random for a stable tree shape ----
function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function collectTips(x, y, len, angle, depth, width, list = []) {
  if (depth === 0 || len < 4) {
    list.push({ x, y, gen: 0 });
    return list;
  }
  const endX = x + Math.cos(angle) * len;
  const endY = y + Math.sin(angle) * len;

  const dx = endX - x,
    dy = endY - y;
  const segLen = Math.hypot(dx, dy) || 1;
  const perpX = -dy / segLen;
  const perpY = dx / segLen;
  const curve = (Math.random() - 0.5) * segLen * 0.22;

  list.push({
    seg: [x, y, endX, endY, width, depth, perpX * curve, perpY * curve],
  });

  const numBranches = depth > 2 ? 2 : Math.random() > 0.5 ? 2 : 1;
  for (let i = 0; i < numBranches; i++) {
    const spread = 0.42 + Math.random() * 0.28;
    const newAngle =
      angle + (i === 0 ? -spread : spread) * (0.6 + Math.random() * 0.5);
    const newLen = len * (0.68 + Math.random() * 0.15);
    const newWidth = Math.max(1, width * 0.7);
    collectTips(endX, endY, newLen, newAngle, depth - 1, newWidth, list);
  }
  if (depth <= 2) {
    list.push({ x: endX, y: endY, leaf: true, gen: 7 - depth });
  }
  return list;
}

let segments = [];
let leafPoints = [];
let maxOrder = 1;
let hearts = [];
let fireflies = [];
let hills = [];

const heartColors = [
  "#ffb703",
  "#fb8500",
  "#ffd60a",
  "#ffaa00",
  "#f77f00",
  "#ffc300",
  "#ff9500",
  "#ffea00",
];

function buildTree() {
  Math.random = mulberry32(42);
  baseX = W / 2;
  baseY = H - H * 0.12;
  const trunkLen = H * 0.24;

  const treeData = collectTips(
    baseX,
    baseY,
    trunkLen,
    -Math.PI / 2,
    7,
    Math.max(10, W * 0.016),
  );

  segments = treeData
    .filter((d) => d.seg)
    .map((d) => ({
      x1: d.seg[0],
      y1: d.seg[1],
      x2: d.seg[2],
      y2: d.seg[3],
      width: d.seg[4],
      depth: d.seg[5],
      cx: (d.seg[0] + d.seg[2]) / 2 + d.seg[6],
      cy: (d.seg[1] + d.seg[3]) / 2 + d.seg[7],
    }));
  leafPoints = treeData.filter((d) => d.leaf);

  segments.forEach((s) => {
    s.order = 7 - s.depth;
  });
  maxOrder = Math.max(...segments.map((s) => s.order));

  hearts = leafPoints.map((p, i) => ({
    x: p.x,
    y: p.y,
    size: (14 + Math.random() * 13) * Math.min(1.3, W / 1300),
    color: heartColors[i % heartColors.length],
    rotation: (Math.random() - 0.5) * 1.2,
    delay: 0.55 + Math.random() * 0.4,
  }));

  fireflies = Array.from({ length: 26 }, () => ({
    x: Math.random() * W,
    y: baseY - Math.random() * H * 0.55,
    r: 1.2 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
    speed: 0.3 + Math.random() * 0.5,
    driftX: (Math.random() - 0.5) * 0.4,
  }));

  // rolling hill silhouettes behind the tree for depth
  hills = [
    {
      y: baseY - H * 0.02,
      amp: H * 0.025,
      color: "rgba(58,34,90,0.55)",
      speed: 0.00012,
      offset: 0,
    },
    {
      y: baseY + H * 0.01,
      amp: H * 0.02,
      color: "rgba(40,20,66,0.7)",
      speed: 0.00008,
      offset: 100,
    },
  ];
}

function branchGradient(x1, y1, x2, y2) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, "#5c3a22");
  g.addColorStop(0.5, "#8a5a3b");
  g.addColorStop(1, "#d8a877");
  return g;
}

function drawHeart(x, y, size, color, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size / 20, size / 20);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(0, -2, -8, -2, -8, 4);
  ctx.bezierCurveTo(-8, 9, 0, 13, 0, 18);
  ctx.bezierCurveTo(0, 13, 8, 9, 8, 4);
  ctx.bezierCurveTo(8, -2, 0, -2, 0, 4);
  ctx.fill();
  ctx.restore();
}

// ---- Sky / ground / atmosphere ----
function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#1b0e3d");
  sky.addColorStop(0.45, "#4a3a86");
  sky.addColorStop(0.75, "#b8729e");
  sky.addColorStop(1, "#ffb56b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // glowing moon
  const moonX = W * 0.85,
    moonY = H * 0.16,
    moonR = Math.min(W, H) * 0.05;
  const glow = ctx.createRadialGradient(
    moonX,
    moonY,
    0,
    moonX,
    moonY,
    moonR * 4,
  );
  glow.addColorStop(0, "rgba(255,244,214,0.55)");
  glow.addColorStop(1, "rgba(255,244,214,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff8e8";
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
}

function drawHills(t) {
  hills.forEach((h) => {
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step = 40;
    for (let x = 0; x <= W; x += step) {
      const y =
        h.y + Math.sin((x + h.offset + t * h.speed * 1000) * 0.004) * h.amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  });
}

function drawGroundShadow() {
  const grad = ctx.createRadialGradient(
    baseX,
    baseY + 10,
    10,
    baseX,
    baseY + 10,
    W * 0.22,
  );
  grad.addColorStop(0, "rgba(0,0,0,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(baseX, baseY + 10, W * 0.22, H * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFireflies(t) {
  fireflies.forEach((f) => {
    const flicker = 0.4 + Math.sin(t * f.speed * 2 + f.phase) * 0.4 + 0.4;
    const fx = f.x + Math.sin(t * 0.3 + f.phase) * 20;
    const fy = f.y + Math.cos(t * 0.25 + f.phase) * 14;
    ctx.beginPath();
    ctx.fillStyle = `rgba(255, 230, 150, ${Math.max(0, flicker)})`;
    ctx.shadowColor = "#ffe696";
    ctx.shadowBlur = 8;
    ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

function drawBranches(progress) {
  segments.forEach((s) => {
    let local = 1;
    if (progress !== null) {
      const segStart = s.order / (maxOrder + 1);
      const segSpan = 1 / (maxOrder + 1);
      local = (progress - segStart) / segSpan;
      local = Math.min(1, Math.max(0, local));
      if (local <= 0) return;
    }

    const ex = s.x1 + (s.x2 - s.x1) * local;
    const ey = s.y1 + (s.y2 - s.y1) * local;
    const cx = s.x1 + (s.cx - s.x1) * local;
    const cy = s.y1 + (s.cy - s.y1) * local;

    ctx.strokeStyle = branchGradient(s.x1, s.y1, s.x2, s.y2);
    ctx.lineWidth = s.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();

    // soft highlight sheen on top of the branch
    ctx.strokeStyle = "rgba(255,224,178,0.25)";
    ctx.lineWidth = Math.max(1, s.width * 0.3);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
  });
}

function drawScene(t, treeProgress, heartProgressFn, sway) {
  ctx.clearRect(0, 0, W, H);
  drawSky();
  drawHills(t);
  drawGroundShadow();
  drawFireflies(t);
  drawBranches(treeProgress);

  if (heartProgressFn) {
    hearts.forEach((h, i) => {
      const eased = heartProgressFn(h, i);
      if (eased > 0) {
        const wobble = sway ? Math.sin(t + i) * 0.08 : 0;
        const yOff = sway ? Math.sin(t * 1.2 + i) * 2 : 0;
        drawHeart(
          h.x,
          h.y + yOff,
          h.size * eased,
          h.color,
          h.rotation + wobble,
        );
      }
    });
  }

  if (sway) drawConfetti(t);
}

// ---- Confetti ----
const confettiColors = [
  "#ff4d6d",
  "#ffd166",
  "#06d6a0",
  "#118ab2",
  "#c9184a",
  "#f4a261",
];
let confetti = [];
function buildConfetti() {
  confetti = Array.from({ length: 60 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H - H,
    size: 4 + Math.random() * 5,
    speed: 0.4 + Math.random() * 0.8,
    drift: (Math.random() - 0.5) * 0.6,
    color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
    rotation: Math.random() * Math.PI,
    rotSpeed: (Math.random() - 0.5) * 0.05,
  }));
}

function drawConfetti(t) {
  confetti.forEach((c) => {
    c.y += c.speed;
    c.x += Math.sin(t + c.y * 0.01) * c.drift;
    c.rotation += c.rotSpeed;
    if (c.y > H) {
      c.y = -10;
      c.x = Math.random() * W;
    }
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.5);
    ctx.restore();
  });
}

// ---- Letter messages for the dedicated cards screen ----
const letterMessages = [
  "Que esse novo ano de vida traga muitas risadas, conquistas e momentos inesquecíveis. 💌",
  "Você é uma pessoa incrível e merece toda felicidade do mundo hoje e sempre. 🎂",
  "Cada ano ao seu lado é um presente. Feliz aniversário! 🌸",
  "Que seus sonhos floresçam como essa árvore, um por um. ✨",
  "Hoje o dia é seu! Aproveite cada segundo dessa data especial. 🎈",
  "Obrigado por existir e por iluminar a vida de quem está perto de você. 💖",
  "Que a alegria de hoje se estenda por todos os dias do seu novo ciclo. 🌟",
  "Parabéns! Que venham muitas histórias boas para contar no próximo ano. 🥳",
];

const starsContainer = document.getElementById("stars");
for (let i = 0; i < 60; i++) {
  const star = document.createElement("div");
  star.className = "star";
  const size = 1 + Math.random() * 2.5;
  star.style.width = `${size}px`;
  star.style.height = `${size}px`;
  star.style.left = `${Math.random() * 100}%`;
  star.style.top = `${Math.random() * 100}%`;
  star.style.animationDelay = `${Math.random() * 2.4}s`;
  starsContainer.appendChild(star);
}

const cardsGrid = document.getElementById("cardsGrid");
letterMessages.forEach((msg, i) => {
  const card = document.createElement("div");
  card.className = "flip-card";
  card.style.animationDelay = `${i * 0.08}s`;
  card.innerHTML = `
    <div class="flip-card-inner">
      <div class="envelope-front">
        <div class="seal">💛</div>
        <div class="envelope-label">CARTA Nº ${i + 1}</div>
      </div>
      <div class="letter-back">
        <p>${msg}</p>
      </div>
    </div>
  `;
  card.addEventListener("click", () => card.classList.toggle("flipped"));
  cardsGrid.appendChild(card);
});

// ---- Animation control ----
const growthDuration = 3800;
const heartDuration = 2500;
let startTime = null;
let animationId = null;
let swayId = null;
let running = false;
let treeGrown = false;
let idleId = null;

function heartProgressGrow(elapsed) {
  const heartStart = growthDuration * 0.6;
  const heartElapsed = elapsed - heartStart;
  return (h) => {
    const tStart = h.delay * heartDuration;
    let local = (heartElapsed - tStart) / 400;
    local = Math.min(1, Math.max(0, local));
    return local > 0 ? 1 - Math.pow(1 - local, 3) : 0;
  };
}

function animate(ts) {
  if (!startTime) startTime = ts;
  const elapsed = ts - startTime;
  const t = ts / 1000;
  const treeProgress = Math.min(1, elapsed / growthDuration);

  drawScene(t, treeProgress, heartProgressGrow(elapsed), false);

  if (elapsed < growthDuration + heartDuration + 500) {
    animationId = requestAnimationFrame(animate);
  } else {
    treeGrown = true;
    document.getElementById("greeting").classList.add("show");
    startSway();
  }
}

function startSway() {
  let swayStart = null;
  function sway(ts) {
    if (!swayStart) swayStart = ts;
    const t = (ts - swayStart) / 1000;
    drawScene(t, null, () => 1, true);
    swayId = requestAnimationFrame(sway);
  }
  swayId = requestAnimationFrame(sway);
}

function startAnimation() {
  if (running) return;
  running = true;
  startTime = null;
  cancelAnimationFrame(idleId);
  buildConfetti();
  document.getElementById("startBtn").classList.add("hidden");
  document.getElementById("bottomControls").classList.remove("hidden");
  animationId = requestAnimationFrame(animate);
}

function resetAnimation() {
  cancelAnimationFrame(animationId);
  cancelAnimationFrame(swayId);
  document.getElementById("greeting").classList.remove("show");
  document.getElementById("cardsView").classList.add("hidden");
  document.getElementById("bottomControls").classList.add("hidden");
  document.getElementById("startBtn").classList.remove("hidden");
  document
    .querySelectorAll(".flip-card.flipped")
    .forEach((c) => c.classList.remove("flipped"));
  running = false;
  treeGrown = false;
  startIdle();
}

function openCardsView() {
  cancelAnimationFrame(animationId);
  cancelAnimationFrame(swayId);
  document.getElementById("cardsView").classList.remove("hidden");
}

function closeCardsView() {
  document.getElementById("cardsView").classList.add("hidden");
  if (treeGrown) {
    startSway();
  } else if (running) {
    animationId = requestAnimationFrame(animate);
  }
}

document.getElementById("startBtn").addEventListener("click", startAnimation);
document.getElementById("resetBtn").addEventListener("click", resetAnimation);
document
  .getElementById("viewCardsBtn")
  .addEventListener("click", openCardsView);
document
  .getElementById("backToTreeBtn")
  .addEventListener("click", closeCardsView);

// ---- Idle scene (before the surprise is opened): bare tree at dusk with fireflies ----
function startIdle() {
  let idleStart = null;
  function idle(ts) {
    if (!idleStart) idleStart = ts;
    const t = (ts - idleStart) / 1000;
    drawScene(t, 0, () => 0, false);
    idleId = requestAnimationFrame(idle);
  }
  idleId = requestAnimationFrame(idle);
}

// ---- Responsive resize ----
function resizeCanvas() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W;
  canvas.height = H;
  buildTree();
}

window.addEventListener("resize", () => {
  resizeCanvas();
});

resizeCanvas();
startIdle();
