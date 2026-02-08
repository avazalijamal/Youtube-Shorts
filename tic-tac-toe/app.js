const boardEl = document.getElementById("board");
const turnText = document.getElementById("turnText");
const turnDot = document.getElementById("turnDot");

const toast = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const playAgainBtn = document.getElementById("playAgainBtn");

const resetBtn = document.getElementById("resetBtn");
const aiToggle = document.getElementById("aiToggle");

const scoreXEl = document.getElementById("scoreX");
const scoreOEl = document.getElementById("scoreO");
const scoreDEl = document.getElementById("scoreD");

let board = Array(9).fill(null);
let current = "X";
let locked = false;

let scores = { X: 0, O: 0, D: 0 };
let aiOn = false;

const wins = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function buildBoard() {
  boardEl.innerHTML = "";
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.setAttribute("aria-label", `Xananın nömrəsi ${i + 1}`);
    cell.dataset.i = i;

    const span = document.createElement("span");
    span.className = "mark";
    span.textContent = "";
    cell.appendChild(span);

    cell.addEventListener("click", () => onMove(i));
    boardEl.appendChild(cell);
  }
}

function setTurnUI() {
  turnText.textContent = current;
  turnDot.className = "dot " + (current === "X" ? "x" : "o");
}

function showToast(html) {
  toastText.innerHTML = html;
  toast.classList.remove("hidden");
}

function hideToast() {
  toast.classList.add("hidden");
}

function updateScores() {
  scoreXEl.textContent = scores.X;
  scoreOEl.textContent = scores.O;
  scoreDEl.textContent = scores.D;
}

function clearWinStyles() {
  document.querySelectorAll(".cell").forEach(c => c.classList.remove("win"));
}

function render() {
  const cells = document.querySelectorAll(".cell");
  board.forEach((v, i) => {
    const cell = cells[i];
    const mark = cell.querySelector(".mark");
    if (v) {
      cell.classList.add("filled");
      mark.textContent = v;
      mark.classList.toggle("x", v === "X");
      mark.classList.toggle("o", v === "O");
    } else {
      cell.classList.remove("filled");
      mark.textContent = "";
      mark.classList.remove("x", "o");
    }
  });
  setTurnUI();
}

function winnerInfo(b) {
  for (const line of wins) {
    const [a, c, d] = line;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) {
      return { winner: b[a], line };
    }
  }
  if (b.every(Boolean)) return { winner: "D", line: null }; // Draw
  return null;
}

function highlightWin(line) {
  if (!line) return;
  const cells = document.querySelectorAll(".cell");
  line.forEach(i => cells[i].classList.add("win"));
}

function onMove(i) {
  if (locked) return;
  if (board[i]) return;

  // AI açıqdırsa, insan yalnız X oynasın
  if (aiOn && current === "O") return;

  place(i, current);

  const info = winnerInfo(board);
  if (info) {
    endGame(info);
    return;
  }

  switchTurn();

  // AI hərəkəti
  if (aiOn && current === "O") {
    locked = true;
    setTimeout(() => {
      const aiIndex = bestMove(board, "O");
      place(aiIndex, "O");

      const info2 = winnerInfo(board);
      if (info2) {
        endGame(info2);
      } else {
        switchTurn();
      }

      locked = false;
    }, 280);
  }
}

function place(i, player) {
  board[i] = player;
  render();
}

function switchTurn() {
  current = (current === "X") ? "O" : "X";
  setTurnUI();
}

function endGame(info) {
  locked = true;

  clearWinStyles();
  if (info.winner === "D") {
    scores.D++;
    updateScores();
    showToast(`<strong>Heç-heçə!</strong> Yenidən cəhd et 🙂`);
  } else {
    scores[info.winner]++;
    updateScores();
    highlightWin(info.line);
    const color = info.winner === "X" ? "var(--x)" : "var(--o)";
    showToast(`<strong>Qalib: <span style="color:${color}">${info.winner}</span></strong> 🎉`);
  }
}

function resetRound() {
  board = Array(9).fill(null);
  current = "X";
  locked = false;
  clearWinStyles();
  hideToast();
  render();
}

function fullReset() {
  scores = { X: 0, O: 0, D: 0 };
  updateScores();
  resetRound();
}

// Sadə, amma güclü AI: minimax (X: insan, O: AI)
function bestMove(b, aiPlayer) {
  let bestScore = -Infinity;
  let move = -1;

  for (let i = 0; i < 9; i++) {
    if (b[i] === null) {
      b[i] = aiPlayer;
      const score = minimax(b, 0, false, aiPlayer);
      b[i] = null;
      if (score > bestScore) {
        bestScore = score;
        move = i;
      }
    }
  }
  // fallback
  if (move === -1) {
    const empty = b.map((v, i) => v === null ? i : null).filter(v => v !== null);
    return empty[Math.floor(Math.random() * empty.length)];
  }
  return move;
}

function minimax(b, depth, isMax, aiPlayer) {
  const human = (aiPlayer === "X") ? "O" : "X";
  const info = winnerInfo(b);
  if (info) {
    if (info.winner === aiPlayer) return 10 - depth;
    if (info.winner === human) return depth - 10;
    return 0;
  }

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i] === null) {
        b[i] = aiPlayer;
        best = Math.max(best, minimax(b, depth + 1, false, aiPlayer));
        b[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i] === null) {
        b[i] = human;
        best = Math.min(best, minimax(b, depth + 1, true, aiPlayer));
        b[i] = null;
      }
    }
    return best;
  }
}

// Events
playAgainBtn.addEventListener("click", resetRound);
resetBtn.addEventListener("click", fullReset);

aiToggle.addEventListener("click", () => {
  aiOn = !aiOn;
  aiToggle.classList.toggle("on", aiOn);
  // AI açılınca yeni raund başlayaq ki qarışıqlıq olmasın
  resetRound();
  showToast(aiOn
    ? `<strong>AI aktivdir.</strong> Sən X, kompüter O oynayır.`
    : `<strong>2 nəfərlik rejim.</strong> X və O növbə ilə oynayır.`);

  setTimeout(hideToast, 1200);
});

// Init
buildBoard();
updateScores();
render();
