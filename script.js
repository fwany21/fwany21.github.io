const header = document.querySelector('.site-header');
const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('#primary-nav');
const year = document.querySelector('#year');
const gamesSection = document.querySelector('#games');
const focusLinks = document.querySelectorAll('[data-open-focus="true"]');

if (year) {
  year.textContent = String(new Date().getFullYear());
}

function setMenuOpen(isOpen) {
  if (!toggle || !header) return;
  header.classList.toggle('is-open', isOpen);
  toggle.setAttribute('aria-expanded', String(isOpen));
}

window.toggleNavMenu = () => {
  setMenuOpen(!header?.classList.contains('is-open'));
};

window.closeNavMenu = () => {
  setMenuOpen(false);
};

document.addEventListener('click', (event) => {
  const button = event.target instanceof Element ? event.target.closest('.menu-toggle') : null;
  if (!button) return;
  setMenuOpen(!header?.classList.contains('is-open'));
});

if (nav && toggle && header) {
  nav.addEventListener('click', (event) => {
    if (event.target instanceof HTMLAnchorElement && window.innerWidth <= 720) {
      setMenuOpen(false);
    }
  });
}

const canvas = document.querySelector('#game-canvas');
const statusText = document.querySelector('#status-text');
const scoreText = document.querySelector('#score-text');
const highScoreText = document.querySelector('#high-score-text');
const messageText = document.querySelector('#game-message');
const gameButtons = document.querySelectorAll('[data-action]');
const directionButtons = document.querySelectorAll('[data-direction]');
const focusButtons = document.querySelectorAll('[data-action="focus"]');

const GRID_SIZE = 20;
const STORAGE_KEY = 'fwany-snake-high-score';
const TICK_MS = 120;
const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
const directionVectors = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const game = {
  timerId: null,
  running: false,
  paused: false,
  over: false,
  score: 0,
  highScore: 0,
  direction: 'right',
  nextDirection: 'right',
  snake: [],
  food: { x: 0, y: 0 },
  lastTouch: null,
};

const context = canvas ? canvas.getContext('2d') : null;

function readHighScore() {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) ? stored : 0;
  } catch {
    return 0;
  }
}

function writeHighScore(value) {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // ignore storage failures
  }
}

function updateText() {
  if (scoreText) scoreText.textContent = String(game.score);
  if (highScoreText) highScoreText.textContent = String(game.highScore);
}

function setStatus(text) {
  if (statusText) statusText.textContent = text;
}

function setMessage(text) {
  if (messageText) messageText.textContent = text;
}

function isGameFocusMode() {
  return document.body.classList.contains('game-focus');
}

function syncFocusButtons() {
  focusButtons.forEach((button) => {
    button.setAttribute('aria-pressed', String(isGameFocusMode()));
    button.textContent = isGameFocusMode() ? 'Exit focus' : 'Focus mode';
  });
}

function setGameFocusMode(isActive) {
  document.body.classList.toggle('game-focus', isActive);
  syncFocusButtons();
  if (isActive) {
    gamesSection?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    setMessage('Immersive view on. Press Escape to exit focus mode.');
  } else {
    setMessage('Use Focus mode for a page-level game view.');
  }
  requestAnimationFrame(() => resizeCanvas());
}

function toggleGameFocusMode() {
  setGameFocusMode(!isGameFocusMode());
}

syncFocusButtons();

function resizeCanvas() {
  if (!canvas || !context) return;
  const size = Math.min(canvas.clientWidth, 480);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(240, Math.floor(size * dpr));
  canvas.height = Math.max(240, Math.floor(size * dpr));
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.scale(dpr, dpr);
  draw();
}

function boardPixels() {
  return Math.min(canvas?.clientWidth || 480, 480);
}

function cellSize() {
  return boardPixels() / GRID_SIZE;
}

function clearTimer() {
  if (game.timerId) {
    clearInterval(game.timerId);
    game.timerId = null;
  }
}

function startTimer() {
  clearTimer();
  game.timerId = setInterval(step, TICK_MS);
}

function isOpposite(a, b) {
  return opposite[a] === b;
}

function setDirection(next) {
  if (game.over) return;
  if (isOpposite(game.direction, next)) return;
  game.nextDirection = next;
}

function randomFood() {
  const occupied = new Set(game.snake.map((segment) => `${segment.x},${segment.y}`));
  let food;
  do {
    food = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
  } while (occupied.has(`${food.x},${food.y}`));
  return food;
}

function resetGameState() {
  game.score = 0;
  game.direction = 'right';
  game.nextDirection = 'right';
  game.paused = false;
  game.over = false;
  game.running = true;
  game.snake = [
    { x: 6, y: 10 },
    { x: 5, y: 10 },
    { x: 4, y: 10 },
  ];
  game.food = randomFood();
  updateText();
  setStatus('Running');
  setMessage('게임이 시작되었습니다. 음식으로 이동하세요.');
}

function startGame() {
  resetGameState();
  startTimer();
  draw();
}

function pauseGame() {
  if (!game.running || game.over) return;
  if (!game.paused) {
    game.paused = true;
    clearTimer();
    setStatus('Paused');
    setMessage('일시정지되었습니다. Resume 또는 Space로 재개할 수 있습니다.');
    return;
  }
  game.paused = false;
  setStatus('Running');
  setMessage('재개되었습니다.');
  startTimer();
}

function restartGame() {
  startGame();
}

function endGame() {
  game.over = true;
  game.running = false;
  clearTimer();
  setStatus('Game Over');
  setMessage('벽이나 몸에 닿았습니다. Restart로 다시 시작하세요.');
}

function checkHighScore() {
  if (game.score > game.highScore) {
    game.highScore = game.score;
    writeHighScore(game.highScore);
    updateText();
  }
}

function step() {
  if (game.paused || game.over) return;

  if (!isOpposite(game.direction, game.nextDirection)) {
    game.direction = game.nextDirection;
  }

  const head = game.snake[0];
  const move = directionVectors[game.direction];
  const nextHead = { x: head.x + move.x, y: head.y + move.y };

  const hitWall =
    nextHead.x < 0 ||
    nextHead.y < 0 ||
    nextHead.x >= GRID_SIZE ||
    nextHead.y >= GRID_SIZE;

  const tailWillMove = nextHead.x === game.food.x && nextHead.y === game.food.y ? false : true;
  const body = tailWillMove ? game.snake : game.snake.slice(0, -1);
  const hitSelf = body.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y);

  if (hitWall || hitSelf) {
    draw();
    endGame();
    return;
  }

  game.snake.unshift(nextHead);

  if (nextHead.x === game.food.x && nextHead.y === game.food.y) {
    game.score += 1;
    checkHighScore();
    game.food = randomFood();
    setMessage('음식을 먹었습니다. 계속 진행하세요.');
  } else {
    game.snake.pop();
  }

  updateText();
  draw();
}

function drawGrid(cell) {
  if (!context || !canvas) return;
  context.strokeStyle = 'rgba(17, 17, 17, 0.06)';
  context.lineWidth = 1;

  for (let i = 0; i <= GRID_SIZE; i += 1) {
    const pos = Math.round(i * cell) + 0.5;
    context.beginPath();
    context.moveTo(pos, 0);
    context.lineTo(pos, cell * GRID_SIZE);
    context.stroke();

    context.beginPath();
    context.moveTo(0, pos);
    context.lineTo(cell * GRID_SIZE, pos);
    context.stroke();
  }
}

function roundedRect(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function draw() {
  if (!canvas || !context) return;
  const size = boardPixels();
  const cell = size / GRID_SIZE;

  context.clearRect(0, 0, size, size);

  const background = context.createLinearGradient(0, 0, 0, size);
  background.addColorStop(0, '#eff6ff');
  background.addColorStop(1, '#e8f0ff');
  context.fillStyle = background;
  context.fillRect(0, 0, size, size);

  drawGrid(cell);

  game.snake.forEach((segment, index) => {
    const pad = index === 0 ? 2 : 3;
    const x = segment.x * cell + pad;
    const y = segment.y * cell + pad;
    const w = cell - pad * 2;
    const h = cell - pad * 2;
    roundedRect(x, y, w, h, 8);
    context.fillStyle = index === 0 ? '#0a66ff' : 'rgba(10, 102, 255, 0.82)';
    context.fill();
  });

  roundedRect(game.food.x * cell + 4, game.food.y * cell + 4, cell - 8, cell - 8, 999);
  context.fillStyle = '#ff5d5d';
  context.fill();

  if (game.paused) {
    context.fillStyle = 'rgba(17, 17, 17, 0.35)';
    context.fillRect(0, 0, size, size);
    context.fillStyle = '#fff';
    context.font = '700 24px "Segoe UI", sans-serif';
    context.textAlign = 'center';
    context.fillText('Paused', size / 2, size / 2);
  }

  if (game.over) {
    context.fillStyle = 'rgba(17, 17, 17, 0.4)';
    context.fillRect(0, 0, size, size);
    context.fillStyle = '#fff';
    context.font = '700 24px "Segoe UI", sans-serif';
    context.textAlign = 'center';
    context.fillText('Game Over', size / 2, size / 2 - 8);
    context.font = '500 14px "Segoe UI", sans-serif';
    context.fillText('Restart to play again', size / 2, size / 2 + 18);
  }
}

function handleAction(action) {
  if (action === 'start') startGame();
  if (action === 'pause') pauseGame();
  if (action === 'restart') restartGame();
}

function handleKeydown(event) {
  const key = event.key.toLowerCase();

  if (key === 'arrowup' || key === 'w') {
    event.preventDefault();
    setDirection('up');
  } else if (key === 'arrowdown' || key === 's') {
    event.preventDefault();
    setDirection('down');
  } else if (key === 'arrowleft' || key === 'a') {
    event.preventDefault();
    setDirection('left');
  } else if (key === 'arrowright' || key === 'd') {
    event.preventDefault();
    setDirection('right');
  } else if (key === ' ' || key === 'spacebar') {
    event.preventDefault();
    if (!game.running) {
      startGame();
    } else {
      pauseGame();
    }
  } else if (key === 'enter') {
    event.preventDefault();
    if (game.over || !game.running) {
      restartGame();
    }
  } else if (key === 'escape' && isGameFocusMode()) {
    event.preventDefault();
    setGameFocusMode(false);
  }
}

function handleTouchStart(event) {
  const touch = event.changedTouches[0];
  game.lastTouch = { x: touch.clientX, y: touch.clientY };
}

function handleTouchEnd(event) {
  if (!game.lastTouch) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - game.lastTouch.x;
  const dy = touch.clientY - game.lastTouch.y;
  const threshold = 18;

  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > threshold) {
    setDirection(dx > 0 ? 'right' : 'left');
  } else if (Math.abs(dy) > threshold) {
    setDirection(dy > 0 ? 'down' : 'up');
  }

  game.lastTouch = null;
}

if (year) {
  year.textContent = String(new Date().getFullYear());
}

if (toggle && header && nav) {
  toggle.addEventListener('click', () => {
    const isOpen = header.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  nav.addEventListener('click', (event) => {
    if (event.target instanceof HTMLAnchorElement && window.innerWidth <= 720) {
      header.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
}

focusLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (window.innerWidth <= 720) {
      setMenuOpen(false);
    }
    setGameFocusMode(true);
  });
});

if (canvas && context) {
  game.highScore = readHighScore();
  updateText();
  resizeCanvas();
  draw();

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', handleKeydown);
  canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
  canvas.addEventListener('touchend', handleTouchEnd, { passive: true });
}

gameButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.action === 'focus') {
      toggleGameFocusMode();
      return;
    }
    handleAction(button.dataset.action);
  });
});

directionButtons.forEach((button) => {
  button.addEventListener('click', () => {
    setDirection(button.dataset.direction);
  });
});
