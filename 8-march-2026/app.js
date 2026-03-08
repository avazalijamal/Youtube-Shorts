// Custom cursor
const cursor = document.getElementById('cursor');
document.addEventListener('mousemove', e => {
  cursor.style.left = e.clientX + 'px';
  cursor.style.top = e.clientY + 'px';
});

// Falling petals
const petalColors = ['#e8698a', '#f0a0b8', '#c4507a', '#f2a7c3', '#d4a843'];
function createPetal() {
  const container = document.getElementById('petals-container');
  const petal = document.createElement('div');
  petal.className = 'petal';
  const size = Math.random() * 14 + 8;
  const color = petalColors[Math.floor(Math.random() * petalColors.length)];
  const duration = Math.random() * 8 + 6;
  const delay = Math.random() * 5;
  const left = Math.random() * 100;
  petal.style.left = left + 'vw';
  petal.style.animationDuration = duration + 's';
  petal.style.animationDelay = delay + 's';
  petal.innerHTML = `<svg width="${size}" height="${size * 1.3}" viewBox="0 0 20 26" fill="${color}">
      <ellipse cx="10" cy="13" rx="8" ry="12" opacity="0.85"/>
    </svg>`;
  petal.querySelector('svg').style.animationDuration = (duration * 0.7) + 's';
  container.appendChild(petal);
  setTimeout(() => petal.remove(), (duration + delay) * 1000 + 500);
}

setInterval(createPetal, 400);
for (let i = 0; i < 8; i++) setTimeout(createPetal, i * 200);

// Sparkles
function createSparkles() {
  const container = document.getElementById('sparkles');
  for (let i = 0; i < 40; i++) {
    const s = document.createElement('div');
    s.className = 'sparkle';
    s.style.left = Math.random() * 100 + 'vw';
    s.style.top = Math.random() * 100 + 'vh';
    s.style.animationDelay = Math.random() * 3 + 's';
    s.style.animationDuration = (Math.random() * 2 + 2) + 's';
    container.appendChild(s);
  }
}
createSparkles();

// Confetti burst on click
function celebrate() {
  const colors = ['#c0396b', '#f2a7c3', '#d4a843', '#e8698a', '#fff5ee', '#6b8f5e'];
  const btn = document.getElementById('celebrateBtn');
  const rect = btn.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const angle = (Math.random() * 360) * Math.PI / 180;
    const distance = Math.random() * 250 + 80;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 80;
    piece.style.left = cx + 'px';
    piece.style.top = cy + 'px';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.setProperty('--dx', dx + 'px');
    piece.style.setProperty('--dy', dy + 'px');
    piece.style.width = (Math.random() * 8 + 4) + 'px';
    piece.style.height = (Math.random() * 8 + 4) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    piece.style.animationDuration = (Math.random() * 1 + 1.2) + 's';
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2500);
  }

  // Change button text briefly
  btn.textContent = '🌹 Xoşbəxt 8 Mart! 🌹';
  setTimeout(() => btn.textContent = 'Təbriklər! 🎉', 3000);
}