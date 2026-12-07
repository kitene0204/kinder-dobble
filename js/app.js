/**
 * js/app.js
 * 「찾았다 톡! 도블 놀이」의 전체 화면 전환, 도블 라운드 진행,
 * 협동/팀 대결 규칙, 힌트·음성·다크모드 제어를 담당하는 메인 파일입니다.
 */

import { THEMES, getThemeById, pickSymbolsForTheme } from './themes.js';
import {
  shuffleArray,
  generateDobbleDeck,
  findSharedSymbolId,
  getSlotLayout
} from './dobble.js';
import { soundManager } from './sound.js';
import { confettiManager } from './confetti.js';

/**
 * 난이도별 도블 수학 차수(order)와 라운드 수 설정표입니다.
 * - easy(order 3): 카드당 4개, 총 13장 -> 10판 진행
 * - normal(order 5): 카드당 6개, 총 31장 -> 10판 진행
 * - hard(order 7): 카드당 8개, 총 57장 -> 12판 진행
 */
const DIFFICULTIES = {
  easy: { id: 'easy', label: '🌱 쉬워요', order: 3, perCard: 4, totalSymbols: 13, rounds: 10 },
  normal: { id: 'normal', label: '🌼 재밌어요', order: 5, perCard: 6, totalSymbols: 31, rounds: 10 },
  hard: { id: 'hard', label: '🌟 도전해요', order: 7, perCard: 8, totalSymbols: 57, rounds: 12 }
};

/** 게임의 현재 상태를 모두 담아두는 객체입니다. */
const state = {
  themeId: 'animals',    // 선택한 아이콘 주제
  difficulty: 'normal',  // 선택한 난이도 ('easy' | 'normal' | 'hard')
  mode: 'coop',          // 놀이 방식 ('coop' | 'versus')
  showLabels: true,      // 그림 아래 한글 이름 보이기 여부
  darkMode: false,       // 다크 모드 여부 (기본: 환한 귤밭 라이트 모드)

  deckCards: [],         // 이번 판에 사용할 셔플된 도블 카드 목록
  roundIndex: 0,         // 현재 진행 중인 라운드 인덱스 (0부터 시작)
  totalRounds: 10,       // 총 라운드 수
  leftCard: [],          // 왼쪽 카드의 심볼 목록
  rightCard: [],         // 오른쪽 카드의 심볼 목록
  sharedSymbolId: null,  // 두 카드가 공유하는 단 1개의 정답 심볼 ID

  isLocked: false,       // 정답 연출 중 터치 잠금
  cooldown: { left: false, right: false }, // 대결 모드 오답 쿨다운
  combo: 0,              // 협동 모드 연속 성공 횟수
  mistakes: 0,           // 협동 모드 오답 횟수
  scores: { left: 0, right: 0 }, // 대결 모드 점수 (☀️ 해님팀 vs 🍀 새싹팀)

  nextRoundTimerId: null,
  hintTimerId: null
};

/** 자주 쓰는 HTML 요소들을 미리 찾아둡니다. */
const el = {
  homeScreen: document.getElementById('homeScreen'),
  gameScreen: document.getElementById('gameScreen'),
  themeGrid: document.getElementById('themeGrid'),
  difficultyGroup: document.getElementById('difficultyGroup'),
  modeGroup: document.getElementById('modeGroup'),
  startGameBtn: document.getElementById('startGameBtn'),
  homeThemeToggleBtn: document.getElementById('homeThemeToggleBtn'),

  homeBtn: document.getElementById('homeBtn'),
  hudThemeBadge: document.getElementById('hudThemeBadge'),
  hudCoopStats: document.getElementById('hudCoopStats'),
  hudRoundCount: document.getElementById('hudRoundCount'),
  hudComboCount: document.getElementById('hudComboCount'),
  hudVersusStats: document.getElementById('hudVersusStats'),
  leftScoreBox: document.getElementById('leftScoreBox'),
  rightScoreBox: document.getElementById('rightScoreBox'),
  leftScoreVal: document.getElementById('leftScoreVal'),
  rightScoreVal: document.getElementById('rightScoreVal'),
  hudVersusRound: document.getElementById('hudVersusRound'),

  hintBtn: document.getElementById('hintBtn'),
  labelToggleBtn: document.getElementById('labelToggleBtn'),
  ttsToggleBtn: document.getElementById('ttsToggleBtn'),
  soundToggleBtn: document.getElementById('soundToggleBtn'),
  gameThemeToggleBtn: document.getElementById('gameThemeToggleBtn'),
  restartBtn: document.getElementById('restartBtn'),

  leftCardBadge: document.getElementById('leftCardBadge'),
  rightCardBadge: document.getElementById('rightCardBadge'),
  leftCardDisk: document.getElementById('leftCardDisk'),
  rightCardDisk: document.getElementById('rightCardDisk'),
  cheerToast: document.getElementById('cheerToast'),

  winModal: document.getElementById('winModal'),
  winEmoji: document.getElementById('winEmoji'),
  winTitle: document.getElementById('winTitle'),
  winDesc: document.getElementById('winDesc'),
  winSummary: document.getElementById('winSummary'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  chooseThemeBtn: document.getElementById('chooseThemeBtn'),
  confettiCanvas: document.getElementById('confettiCanvas')
};

/** 선택한 주제와 라이트/다크 모드에 맞춰 화면 배경색을 바꿉니다. */
function applyAppearance() {
  const theme = getThemeById(state.themeId);
  document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
  document.body.style.setProperty('--theme-bg', state.darkMode ? theme.bgDark : theme.bgLight);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', state.darkMode ? '#24140B' : '#FFF3E2');
  }

  el.homeThemeToggleBtn.textContent = state.darkMode ? '☀️ 밝게' : '🌙 어둡게';
  el.gameThemeToggleBtn.textContent = state.darkMode ? '☀️' : '🌙';
}

/** 시작 화면의 6가지 아이콘 주제 카드를 화면에 그려줍니다. */
function renderThemeCards() {
  el.themeGrid.innerHTML = '';
  THEMES.forEach((theme) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-card ${state.themeId === theme.id ? 'is-selected' : ''}`;
    btn.dataset.themeId = theme.id;

    const previewEmojis =
      theme.id === 'rainbow'
        ? ['🐶', '🍊', '🚀']
        : theme.items.slice(0, 3).map((item) => item.emoji);

    btn.innerHTML = `
      <div class="theme-card-top">
        <span class="theme-main-emoji">${theme.emoji}</span>
        <div class="theme-preview-dots">
          ${previewEmojis.map((em) => `<span>${em}</span>`).join('')}
        </div>
      </div>
      <div class="theme-card-name">${theme.name}</div>
      <div class="theme-card-desc">${theme.description}</div>
      <div class="theme-selected-mark">선택됨 ✓</div>
    `;

    btn.addEventListener('click', () => {
      soundManager.playClick();
      state.themeId = theme.id;
      applyAppearance();
      renderThemeCards();
    });

    el.themeGrid.appendChild(btn);
  });
}

/** 난이도 및 놀이 방식 버튼의 선택 표시를 맞춥니다. */
function syncHomeOptionButtons() {
  el.difficultyGroup.querySelectorAll('.option-pill').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.difficulty === state.difficulty);
  });
  el.modeGroup.querySelectorAll('.option-pill').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mode === state.mode);
  });
}

/** 화면 상단(HUD) 점수와 버튼 상태를 최신화합니다. */
function updateHud() {
  const theme = getThemeById(state.themeId);
  el.hudThemeBadge.textContent = `${theme.emoji} ${theme.name}`;

  const currentDisplayRound = Math.min(state.roundIndex + 1, state.totalRounds);

  if (state.mode === 'coop') {
    el.hudCoopStats.classList.remove('hidden');
    el.hudVersusStats.classList.add('hidden');
    el.hudRoundCount.textContent = `${currentDisplayRound} / ${state.totalRounds}판`;
    el.hudComboCount.textContent = `🔥 ${state.combo}`;
    el.leftCardBadge.textContent = '☀️ 왼쪽 카드';
    el.rightCardBadge.textContent = '🍀 오른쪽 카드';
  } else {
    el.hudCoopStats.classList.add('hidden');
    el.hudVersusStats.classList.remove('hidden');
    el.leftScoreVal.textContent = `${state.scores.left}점`;
    el.rightScoreVal.textContent = `${state.scores.right}점`;
    el.hudVersusRound.textContent = `${currentDisplayRound} / ${state.totalRounds}판`;
    el.leftCardBadge.textContent = '☀️ 해님팀 카드';
    el.rightCardBadge.textContent = '🍀 새싹팀 카드';
  }

  el.rightCardDisk.classList.toggle('is-right-team', state.mode === 'versus');

  el.labelToggleBtn.classList.toggle('is-on', state.showLabels);
  el.labelToggleBtn.textContent = state.showLabels ? '가 한글 ON' : '가 한글 OFF';

  el.ttsToggleBtn.classList.toggle('is-on', soundManager.ttsEnabled);
  el.ttsToggleBtn.textContent = soundManager.ttsEnabled ? '🗣️ 음성 ON' : '🗣️ 음성 OFF';

  el.soundToggleBtn.classList.toggle('is-on', soundManager.soundEnabled);
  el.soundToggleBtn.textContent = soundManager.soundEnabled ? '🔊 소리 ON' : '🔇 소리 OFF';
}

/** 화면 아래에 잠깐 나타났다 사라지는 응원 배너를 띄웁니다. */
let toastTimerId = null;
function showCheerToast(message, variant = 'good') {
  clearTimeout(toastTimerId);
  el.cheerToast.textContent = message;
  el.cheerToast.className = `cheer-toast is-visible is-${variant}`;
  toastTimerId = setTimeout(() => {
    el.cheerToast.classList.remove('is-visible');
  }, 1350);
}

/** 대기 중인 타이머들을 안전하게 비웁니다. */
function clearPendingTimers() {
  if (state.nextRoundTimerId) {
    clearTimeout(state.nextRoundTimerId);
    state.nextRoundTimerId = null;
  }
  if (state.hintTimerId) {
    clearTimeout(state.hintTimerId);
    state.hintTimerId = null;
  }
}

/**
 * 선택한 주제와 난이도로 새 도블 게임을 시작합니다.
 */
function startNewGame() {
  clearPendingTimers();
  soundManager.stopSpeech();
  confettiManager.stop();
  el.winModal.classList.add('hidden');

  const diff = DIFFICULTIES[state.difficulty];
  const theme = getThemeById(state.themeId);

  // 1) 주제에서 필요한 개수(13, 31, 57개)만큼 고유 심볼을 뽑습니다.
  const symbols = pickSymbolsForTheme(state.themeId, diff.totalSymbols);
  // 2) 사영평면 도블 덱을 만들고 카드 순서를 섞습니다.
  const rawDeck = shuffleArray(generateDobbleDeck(diff.order));
  // 3) 각 카드의 숫자 인덱스를 실제 심볼 객체로 바꾸고, 심볼 순서도 섞어 둡니다.
  state.deckCards = rawDeck.map((indices) => shuffleArray(indices.map((idx) => symbols[idx])));

  state.roundIndex = 0;
  state.totalRounds = diff.rounds;
  state.combo = 0;
  state.mistakes = 0;
  state.scores = { left: 0, right: 0 };
  state.isLocked = false;
  state.cooldown = { left: false, right: false };

  el.homeScreen.classList.add('hidden');
  el.gameScreen.classList.remove('hidden');

  applyAppearance();
  loadRound();
  showCheerToast(`${theme.emoji} ${theme.name} 도블 시작!`, 'info');
}

/**
 * 현재 라운드의 두 원형 카드를 화면에 배치합니다.
 * N번 라운드는 deckCards[N]과 deckCards[N + 1]을 사용하며,
 * 도블 수학 원리 덕분에 두 카드의 공통 그림은 항상 정확히 1개입니다.
 */
function loadRound() {
  clearPendingTimers();
  state.isLocked = false;
  state.cooldown = { left: false, right: false };

  const cardA = shuffleArray(state.deckCards[state.roundIndex]);
  const cardB = shuffleArray(state.deckCards[state.roundIndex + 1]);

  state.leftCard = cardA;
  state.rightCard = cardB;
  state.sharedSymbolId = findSharedSymbolId(cardA, cardB);

  el.leftCardDisk.classList.remove('is-won', 'is-cooldown');
  el.rightCardDisk.classList.remove('is-won', 'is-cooldown');

  renderDisk(el.leftCardDisk, cardA, 'left');
  renderDisk(el.rightCardDisk, cardB, 'right');
  updateHud();
}

/**
 * 하나의 원형 도블 카드 안에 심볼 버튼들을 겹치지 않게 그려줍니다.
 */
function renderDisk(diskEl, cardSymbols, side) {
  diskEl.innerHTML = '';
  const layout = getSlotLayout(cardSymbols.length);
  const shuffledSlots = shuffleArray(layout.slots);

  cardSymbols.forEach((symbol, idx) => {
    const pos = shuffledSlots[idx];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dobble-symbol';
    btn.dataset.symbolId = symbol.id;
    btn.dataset.side = side;
    btn.setAttribute('aria-label', `${symbol.name} 그림`);

    // 도블 특유의 재미를 위해 크기(0.86~1.12)와 각도에 변화를 주되 겹치지 않게 제한합니다.
    const scale = (0.88 + Math.random() * 0.22).toFixed(2);
    const maxAngle = state.showLabels ? 14 : 55;
    const rot = Math.round((Math.random() * 2 - 1) * maxAngle);

    btn.style.setProperty('--x', `${pos.x}%`);
    btn.style.setProperty('--y', `${pos.y}%`);
    btn.style.setProperty('--scale', scale);
    btn.style.setProperty('--rot', `${rot}deg`);
    btn.style.setProperty('--btn-size', layout.btnSize);
    btn.style.setProperty('--emoji-size', layout.emojiSize);
    btn.style.setProperty('--label-size', layout.labelSize);

    btn.innerHTML = `
      <span class="symbol-emoji">${symbol.emoji}</span>
      <span class="symbol-label ${state.showLabels ? '' : 'hidden'}">${symbol.name}</span>
    `;

    btn.addEventListener('click', () => handleSymbolTap(side, symbol, btn));
    diskEl.appendChild(btn);
  });
}

/**
 * 아이가 원형 카드 안의 그림을 터치했을 때 실행되는 핵심 함수입니다.
 */
function handleSymbolTap(side, symbol, buttonEl) {
  if (state.isLocked) return;
  if (state.mode === 'versus' && state.cooldown[side]) return;

  // 1) 정답을 맞췄을 때!
  if (symbol.id === state.sharedSymbolId) {
    state.isLocked = true;
    clearPendingTimers();

    // 양쪽 카드에서 정답 그림을 모두 찾아 황금빛으로 반짝이게 합니다.
    highlightMatchedSymbol(state.sharedSymbolId);

    if (state.mode === 'coop') {
      state.combo += 1;
      el.leftCardDisk.classList.add('is-won');
      el.rightCardDisk.classList.add('is-won');
      showCheerToast(`딩동댕! ${symbol.emoji} ${symbol.name} 찾았어요!`, 'good');
    } else {
      state.scores[side] += 1;
      const winningDisk = side === 'left' ? el.leftCardDisk : el.rightCardDisk;
      winningDisk.classList.add('is-won');
      const teamName = side === 'left' ? '☀️ 해님팀' : '🍀 새싹팀';
      showCheerToast(`${teamName} 찾았다! ${symbol.emoji} ${symbol.name}!`, 'good');
    }

    updateHud();

    // 터치한 위치에서 귤밭 색종이 폭죽을 터뜨립니다.
    const rect = buttonEl.getBoundingClientRect();
    confettiManager.burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 26);
    soundManager.playMatch(state.mode === 'coop' ? state.combo : 1);
    soundManager.speakMatch(symbol.id, symbol.name);

    state.nextRoundTimerId = setTimeout(() => {
      state.roundIndex += 1;
      if (state.roundIndex >= state.totalRounds) {
        finishGame();
      } else {
        loadRound();
      }
    }, 1050);
    return;
  }

  // 2) 다른 그림을 눌렀을 때: 아이가 당황하지 않게 부드럽게 알려줍니다.
  soundManager.playWrong();
  buttonEl.classList.remove('is-wrong');
  void buttonEl.offsetWidth; // 흔들림 애니메이션 재시작
  buttonEl.classList.add('is-wrong');

  if (state.mode === 'coop') {
    state.combo = 0;
    state.mistakes += 1;
    updateHud();
    showCheerToast(`앗, ${symbol.name}는(은) 한쪽에만 있어요! 다시 찾아볼까요?`, 'info');
    soundManager.speakWord(symbol.id, symbol.name);
  } else {
    // 팀 대결일 때는 틀린 쪽 카드만 잠깐(0.65초) 쉬게 하고 상대 팀은 계속 찾을 수 있습니다.
    state.cooldown[side] = true;
    const diskEl = side === 'left' ? el.leftCardDisk : el.rightCardDisk;
    diskEl.classList.add('is-cooldown');
    const teamName = side === 'left' ? '☀️ 해님팀' : '🍀 새싹팀';
    showCheerToast(`${teamName} 아쉽다! 잠깐 쉬고 다시 찾아봐요!`, 'info');
    setTimeout(() => {
      state.cooldown[side] = false;
      diskEl.classList.remove('is-cooldown');
    }, 650);
  }
}

/** 양쪽 원형 카드에서 정답 심볼을 동시에 강조합니다. */
function highlightMatchedSymbol(symbolId) {
  document.querySelectorAll(`.dobble-symbol[data-symbol-id="${symbolId}"]`).forEach((elBtn) => {
    elBtn.classList.remove('is-hint');
    elBtn.classList.add('is-matched');
  });
}

/**
 * 💡 힌트 기능: 양쪽 카드에서 정답 심볼을 1.6초 동안 반짝반짝 보여줍니다.
 */
function handleHint() {
  if (state.isLocked || !state.sharedSymbolId) return;
  soundManager.playHint();
  showCheerToast('💡 반짝이는 그림을 찾아보세요!', 'info');

  const targets = document.querySelectorAll(`.dobble-symbol[data-symbol-id="${state.sharedSymbolId}"]`);
  targets.forEach((btn) => btn.classList.add('is-hint'));

  clearTimeout(state.hintTimerId);
  state.hintTimerId = setTimeout(() => {
    targets.forEach((btn) => btn.classList.remove('is-hint'));
  }, 1600);
}

/** 모든 판을 마쳤을 때 축하 모달을 띄웁니다. */
function finishGame() {
  soundManager.playWin();
  confettiManager.celebrateAll();

  if (state.mode === 'coop') {
    el.winEmoji.textContent = '🎉';
    el.winTitle.textContent = '와! 모든 도블을 다 찾았어요!';
    el.winDesc.textContent = `${state.totalRounds}판의 똑같은 그림을 모두 찾아냈어요. 정말 최고예요!`;
    el.winSummary.innerHTML = `
      <div class="win-stat-chip">🔍 찾은 도블 <strong>${state.totalRounds}판</strong></div>
      <div class="win-stat-chip">🔥 최고 연속 <strong>${state.combo}연속</strong></div>
    `;
    soundManager.speakPhrase('win_coop', '와! 모든 도블을 다 찾았어요! 정말 최고예요!');
  } else {
    const { left, right } = state.scores;
    if (left > right) {
      el.winEmoji.textContent = '🏆';
      el.winTitle.textContent = '☀️ 해님팀 승리!';
      el.winDesc.textContent = '해님팀도 새싹팀도 눈이 정말 빠르고 멋졌어요!';
      soundManager.speakPhrase('win_left', '와! 해님팀이 이겼어요! 모두 정말 잘했어요!');
    } else if (right > left) {
      el.winEmoji.textContent = '🏆';
      el.winTitle.textContent = '🍀 새싹팀 승리!';
      el.winDesc.textContent = '새싹팀도 해님팀도 끝까지 정말 잘했어요!';
      soundManager.speakPhrase('win_right', '와! 새싹팀이 이겼어요! 모두 정말 잘했어요!');
    } else {
      el.winEmoji.textContent = '🤝';
      el.winTitle.textContent = '사이좋은 무승부!';
      el.winDesc.textContent = '해님팀과 새싹팀 모두 똑같이 빠르게 잘 찾았어요!';
      soundManager.speakPhrase('win_draw', '사이좋은 무승부예요! 모두 최고예요!');
    }
    el.winSummary.innerHTML = `
      <div class="win-stat-chip team-left">☀️ 해님팀 <strong>${left}점</strong></div>
      <div class="win-stat-chip team-right">🍀 새싹팀 <strong>${right}점</strong></div>
    `;
  }

  el.winModal.classList.remove('hidden');
}

/** 홈 화면(주제 고르기 화면)으로 돌아갑니다. */
function goToHome() {
  clearPendingTimers();
  soundManager.stopSpeech();
  confettiManager.stop();
  el.winModal.classList.add('hidden');
  el.gameScreen.classList.add('hidden');
  el.homeScreen.classList.remove('hidden');
  applyAppearance();
}

/** 모든 카드의 한글 이름 보이기/숨기기를 즉시 반영합니다. */
function syncAllSymbolLabels() {
  document.querySelectorAll('.symbol-label').forEach((labelEl) => {
    labelEl.classList.toggle('hidden', !state.showLabels);
  });
}

/** 라이트/다크 모드를 전환합니다. */
function toggleDarkMode() {
  soundManager.playClick();
  state.darkMode = !state.darkMode;
  applyAppearance();
}

/** 버튼 이벤트를 연결합니다. */
function bindEvents() {
  el.difficultyGroup.querySelectorAll('.option-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      state.difficulty = btn.dataset.difficulty;
      syncHomeOptionButtons();
    });
  });

  el.modeGroup.querySelectorAll('.option-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      state.mode = btn.dataset.mode;
      syncHomeOptionButtons();
    });
  });

  el.startGameBtn.addEventListener('click', () => {
    soundManager.playClick();
    startNewGame();
  });

  el.homeThemeToggleBtn.addEventListener('click', toggleDarkMode);
  el.gameThemeToggleBtn.addEventListener('click', toggleDarkMode);

  el.homeBtn.addEventListener('click', () => {
    soundManager.playClick();
    goToHome();
  });

  el.hintBtn.addEventListener('click', handleHint);

  el.labelToggleBtn.addEventListener('click', () => {
    soundManager.playClick();
    state.showLabels = !state.showLabels;
    syncAllSymbolLabels();
    updateHud();
  });

  el.ttsToggleBtn.addEventListener('click', () => {
    soundManager.ttsEnabled = !soundManager.ttsEnabled;
    if (!soundManager.ttsEnabled) {
      soundManager.stopSpeech();
    } else {
      soundManager.playClick();
      soundManager.speakPhrase('tts_on', '귀여운 목소리가 켜졌어요!');
    }
    updateHud();
  });

  el.soundToggleBtn.addEventListener('click', () => {
    soundManager.soundEnabled = !soundManager.soundEnabled;
    if (soundManager.soundEnabled) {
      soundManager.playClick();
    }
    updateHud();
  });

  el.restartBtn.addEventListener('click', () => {
    soundManager.playClick();
    startNewGame();
  });

  el.playAgainBtn.addEventListener('click', () => {
    soundManager.playClick();
    startNewGame();
  });

  el.chooseThemeBtn.addEventListener('click', () => {
    soundManager.playClick();
    goToHome();
  });
}

/** 웹페이지가 열리면 가장 먼저 실행되는 초기화 함수입니다. */
function init() {
  confettiManager.init(el.confettiCanvas);
  applyAppearance();
  renderThemeCards();
  syncHomeOptionButtons();
  bindEvents();

  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
  }
}

init();
