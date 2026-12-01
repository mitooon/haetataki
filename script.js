
(() => {
  const field = document.getElementById('playfield');
  const startBtn = document.getElementById('startBtn');
  const roundEl = document.getElementById('round');
  const phaseEl = document.getElementById('phase');
  const countdownEl = document.getElementById('countdown');
  const feedbackEl = document.getElementById('feedback');
  const progressEl = document.getElementById('progress');

  const TOTAL_ROUNDS = 6;
  const TILE_COUNT = 6;
  const MEMORY_SECONDS = 5;
  const TILE_SIZE = 62;

  let tiles = [];
  let round = 1;
  let nextNumber = 1;
  let mode = 'idle';
  let lastTime = 0;
  let animationId = 0;
  let phaseTimer = null;
  let roundStartedAt = 0;
  let roundTimes = [];

  const rand = (min, max) =>
    Math.random() * (max - min) + min;

  function bounds() {
    const rect = field.getBoundingClientRect();
    const half = Math.min(TILE_SIZE, rect.width * .12) / 2;

    return {
      width: rect.width,
      height: rect.height,
      minX: half + 5,
      maxX: rect.width - half - 5,
      minY: half + 5,
      maxY: rect.height - half - 5
    };
  }

  function makeTiles() {
    field.querySelectorAll('.tile').forEach(el => el.remove());
    tiles = [];

    const b = bounds();

    for (let n = 1; n <= TILE_COUNT; n++) {
      const el = document.createElement('div');
      el.className = 'tile';
      el.textContent = n;
      field.appendChild(el);

      const angle = rand(0, Math.PI * 2);
      const speed = rand(48, 86) + round * 5;

      const tile = {
        number: n,
        el,
        x: rand(b.minX, b.maxX),
        y: rand(b.minY, b.maxY),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.min(TILE_SIZE, b.width * .12),
        found: false
      };

      tiles.push(tile);
      paint(tile);
    }
  }

  function paint(tile) {
    tile.el.style.left = tile.x + 'px';
    tile.el.style.top = tile.y + 'px';
    tile.el.classList.toggle('correct', tile.found);
  }

  function animate(time) {
    if (!lastTime) lastTime = time;

    const dt = Math.min((time - lastTime) / 1000, .04);
    lastTime = time;

    if (mode === 'memorise' || mode === 'locate') {
      const b = bounds();

      for (const t of tiles) {
        const r = t.size / 2;

        t.x += t.vx * dt;
        t.y += t.vy * dt;

        if (t.x < r || t.x > b.width - r) {
          t.vx *= -1;
          t.x = Math.max(r, Math.min(b.width - r, t.x));
        }

        if (t.y < r || t.y > b.height - r) {
          t.vy *= -1;
          t.y = Math.max(r, Math.min(b.height - r, t.y));
        }

        paint(t);
      }
    }

    animationId = requestAnimationFrame(animate);
  }

  function setMode(next) {
    mode = next;

    field.querySelectorAll('.tile').forEach(el => {
      el.classList.toggle('hidden', next === 'locate');
    });
  }

  function beginRound() {
    clearInterval(phaseTimer);

    nextNumber = 1;

    roundEl.textContent = `${round}/${TOTAL_ROUNDS}`;

    progressEl.style.width =
      `${((round - 1) / TOTAL_ROUNDS) * 100}%`;

    feedbackEl.className = 'feedback';
    feedbackEl.textContent = '';

    makeTiles();

    setMode('memorise');

    phaseEl.textContent =
      '数字の位置と動きを記憶してください';

    startBtn.disabled = true;
    startBtn.textContent = '記憶中…';

    let remaining = MEMORY_SECONDS;

    countdownEl.textContent = remaining;

    phaseTimer = setInterval(() => {
      remaining--;

      countdownEl.textContent =
        remaining > 0 ? remaining : '';

      if (remaining <= 0) {
        clearInterval(phaseTimer);

        setMode('locate');

        phaseEl.textContent =
          '見えない数字の現在位置を予測して 1 から押してください';

        startBtn.textContent = '中止';
        startBtn.disabled = false;

        roundStartedAt = performance.now();
      }
    }, 1000);
  }

  function showFeedback(text, kind = '') {
    feedbackEl.textContent = text;
    feedbackEl.className = 'feedback show ' + kind;

    setTimeout(() => {
      feedbackEl.classList.remove('show');
    }, 650);
  }

  function finishRound() {
    const elapsed =
      (performance.now() - roundStartedAt) / 1000;

    roundTimes.push(elapsed);

    progressEl.style.width =
      `${(round / TOTAL_ROUNDS) * 100}%`;

    if (round >= TOTAL_ROUNDS) {
      mode = 'done';

      phaseEl.textContent =
        'すべてのステージをクリアしました';

      countdownEl.textContent = '';

      showFeedback('HACKING COMPLETE');

      startBtn.disabled = false;
      startBtn.textContent = 'もう一度プレイ';

      return;
    }

    mode = 'transition';

    phaseEl.textContent = 'ステージクリア';

    showFeedback('STAGE CLEAR');

    startBtn.disabled = false;
    startBtn.textContent = '次へ';

    round += 1;
  }

  field.addEventListener('pointerdown', (event) => {
    if (mode !== 'locate') return;

    const rect = field.getBoundingClientRect();

    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const target = tiles.find(
      t => t.number === nextNumber
    );

    if (!target || target.found) return;

    // 見えない数字も現在位置で判定する
    const radius = Math.max(23, target.size * .48);

    const dx = x - target.x;
    const dy = y - target.y;

    if (dx * dx + dy * dy <= radius * radius) {
      target.found = true;
      nextNumber += 1;

      if (nextNumber > TILE_COUNT) {
        showFeedback('CORRECT');
        finishRound();
      } else {
        phaseEl.textContent =
          `正解！ 次は ${nextNumber} を探してください`;
      }

    } else {
      showFeedback('MISS');

      phaseEl.textContent =
        `位置が違います。${nextNumber} の現在位置を予測してください`;
    }
  });

  startBtn.addEventListener('click', () => {
    if (mode === 'idle' || mode === 'done') {
      round = 1;
      roundTimes = [];

      beginRound();

    } else if (mode === 'transition') {
      beginRound();

    } else if (mode === 'locate' || mode === 'memorise') {
      clearInterval(phaseTimer);

      mode = 'idle';

      tiles.forEach(t => t.el.remove());
      tiles = [];

      countdownEl.textContent = '';

      phaseEl.textContent = '中止しました';

      startBtn.disabled = false;
      startBtn.textContent = 'もう一度';
    }
  });

  window.addEventListener('resize', () => {
    if (!tiles.length) return;

    const b = bounds();

    tiles.forEach(t => {
      t.x = Math.max(
        t.size / 2,
        Math.min(b.width - t.size / 2, t.x)
      );

      t.y = Math.max(
        t.size / 2,
        Math.min(b.height - t.size / 2, t.y)
      );

      paint(t);
    });
  });

  animationId = requestAnimationFrame(animate);
})();
