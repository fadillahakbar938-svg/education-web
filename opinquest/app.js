/* ============================================================
   OPINQUEST — User Application Logic (index.html)
   Website Pembelajaran Pendidikan Pancasila Kelas V SD
   Game-Based Learning: Norma dalam Kehidupanku
   (Requires shared.js)
   ============================================================ */

// ========== SOUND EFFECTS (Web Audio API) ==========

const Sound = {
  enabled: true,
  ctx: null,

  getCtx() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this.ctx;
  },

  toggle() {
    this.enabled = !this.enabled;
    const btn = document.getElementById('sound-toggle');
    if (btn) btn.textContent = this.enabled ? '🔊' : '🔇';
    if (this.enabled) this.play('click');
  },

  play(type) {
    if (!this.enabled) return;
    try {
      const ctx = this.getCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const playTone = (freq, start, duration, vol = 0.08, wave = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(vol, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + duration);
      };

      if (type === 'click') {
        playTone(520, 0, 0.06, 0.05, 'triangle');
      } else if (type === 'good') {
        playTone(523.25, 0, 0.12, 0.08);
        playTone(659.25, 0.1, 0.12, 0.08);
        playTone(783.99, 0.2, 0.25, 0.09);
      } else if (type === 'hint') {
        playTone(392, 0, 0.12, 0.06);
        playTone(440, 0.1, 0.16, 0.06);
      } else if (type === 'levelup') {
        playTone(523.25, 0, 0.1, 0.08);
        playTone(659.25, 0.08, 0.1, 0.08);
        playTone(783.99, 0.16, 0.1, 0.08);
        playTone(1046.5, 0.24, 0.35, 0.1);
      }
    } catch {
      // Ignore audio errors
    }
  }
};

const FEEDBACK_MESSAGES = {
  tooShort: {
    icon: "💭",
    title: "Coba Jelaskan Lebih Lengkap",
    xp: 5,
    messages: [
      "Pendapatmu sudah baik! Bisakah kamu menjelaskan lebih lengkap dengan kalimat yang lebih panjang?",
      "Coba tambahkan penjelasan lagi ya. Apa alasanmu berpendapat seperti itu?",
      "Jawabanmu menarik! Bisakah kamu menambahkan penjelasan agar teman-teman lebih memahami pendapatmu?"
    ]
  },
  needsContext: {
    icon: "🔍",
    title: "Coba Baca Kembali Situasinya",
    xp: 8,
    messages: [
      "Coba baca kembali situasinya. Bagian mana yang ingin kamu tanggapi?",
      "Pendapatmu menarik, tapi coba kaitkan dengan situasi yang diceritakan ya.",
      "Apa hubungan pendapatmu dengan permasalahan yang terjadi? Coba jelaskan."
    ]
  },
  needsReason: {
    icon: "🤔",
    title: "Tambahkan Alasanmu",
    xp: 10,
    messages: [
      "Apa alasan yang membuatmu memilih pendapat itu? Coba jelaskan.",
      "Pendapatmu sudah bagus! Sekarang coba tambahkan alasan yang mendukung pendapatmu.",
      "Mengapa kamu berpikir demikian? Tambahkan alasannya ya."
    ]
  },
  needsClarity: {
    icon: "✏️",
    title: "Perjelas Jawabanmu",
    xp: 10,
    messages: [
      "Bisakah kamu menjelaskan usulanmu dengan kalimat yang lebih lengkap?",
      "Coba sampaikan pendapatmu dengan kalimat yang lebih jelas agar teman-teman bisa memahaminya.",
      "Jawabanmu sudah ada arahnya. Coba rapikan menjadi kalimat yang lebih runtut."
    ]
  },
  needsPoliteness: {
    icon: "💐",
    title: "Gunakan Bahasa yang Santun",
    xp: 5,
    messages: [
      "Coba sampaikan kembali dengan kalimat yang tetap menghargai pendapat teman.",
      "Kita boleh memiliki pendapat berbeda. Dengarkan alasan teman dan jelaskan alasanmu dengan santun.",
      "Pendapatmu boleh berbeda. Coba gunakan kata-kata yang lebih sopan ya."
    ]
  },
  good: {
    icon: "🌟",
    title: "Bagus Sekali!",
    xp: 25,
    messages: [
      "Pendapatmu sangat baik dan jelas! Kamu sudah bisa menjelaskan dengan runtut.",
      "Hebat! Alasanmu mendukung pendapatmu dengan baik. Terus pertahankan ya!",
      "Luar biasa! Kamu sudah bisa menyampaikan gagasan dengan jelas dan santun.",
      "Bagus! Jawabanmu menunjukkan bahwa kamu memahami masalah yang dibahas."
    ]
  }
};

// ========== XP SYSTEM ==========

const XP = {
  getLevel(xp) {
    if (xp < 50) return { level: 1, emoji: '⭐', next: 50, title: 'Pemula' };
    if (xp < 120) return { level: 2, emoji: '🌟', next: 120, title: 'Penjelajah' };
    if (xp < 200) return { level: 3, emoji: '💫', next: 200, title: 'Petualang' };
    if (xp < 300) return { level: 4, emoji: '🏅', next: 300, title: 'Ahli' };
    return { level: 5, emoji: '👑', next: 999, title: 'Legenda' };
  },

  getPrevThreshold(xp) {
    if (xp < 50) return 0;
    if (xp < 120) return 50;
    if (xp < 200) return 120;
    if (xp < 300) return 200;
    return 300;
  }
};

// ========== CONFETTI SYSTEM ==========

const Confetti = {
  canvas: null,
  ctx: null,
  pieces: [],
  animId: null,

  fire() {
    this.canvas = document.getElementById('confetti-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.pieces = [];

    const colors = ['#FFD700', '#FF6B6B', '#5BBD72', '#4A6FA5', '#F5A623', '#9B59B6', '#FF8E53'];
    for (let i = 0; i < 120; i++) {
      this.pieces.push({
        x: Math.random() * this.canvas.width,
        y: -20 - Math.random() * 200,
        size: Math.random() * 8 + 4,
        speedY: Math.random() * 4 + 2,
        speedX: (Math.random() - 0.5) * 4,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 10,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.5 ? 'rect' : 'circle'
      });
    }

    if (this.animId) cancelAnimationFrame(this.animId);
    this.animate();

    setTimeout(() => {
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }, 4000);
  },

  animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    let active = false;
    this.pieces.forEach(p => {
      if (p.y > this.canvas.height + 20) return;
      active = true;

      p.y += p.speedY;
      p.x += p.speedX;
      p.speedY += 0.05;
      p.rotation += p.rotSpeed;

      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate(p.rotation * Math.PI / 180);
      this.ctx.fillStyle = p.color;

      if (p.shape === 'rect') {
        this.ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        this.ctx.beginPath();
        this.ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.restore();
    });

    if (active) {
      this.animId = requestAnimationFrame(() => this.animate());
    } else {
      this.animId = null;
    }
  }
};

// ========== STATE ==========

let state = {
  id: null,
  mode: 'individu',
  players: [],
  avatar: '🦁',
  currentPlayerIndex: 0,
  currentTopicId: null,
  currentQuestionIndex: 0,
  completedTopics: [],
  responses: {},
  discussions: {},
  reflections: {},
  xp: 0,
  streak: 0,
  allPlayersAnsweredCurrentQ: false,
  startTime: null
};

// ========== APP NAMESPACE ==========

const App = {
  // ---------- Screen Management ----------
  showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(screenId);
    if (target) {
      target.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  },

  // ---------- Setup ----------
  goToSetup() {
    this.showScreen('screen-setup');
  },

  selectMode(mode) {
    state.mode = mode;
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    const addBtn = document.getElementById('btn-add-player');
    const title = document.getElementById('player-title');
    if (mode === 'kelompok') {
      addBtn.style.display = 'inline-flex';
      title.textContent = 'Nama Pemain (Kelompok)';
      const inputs = document.querySelectorAll('.player-name');
      if (inputs.length < 2) this.addPlayerInput();
    } else {
      addBtn.style.display = 'none';
      title.textContent = 'Nama Pemain';
      const container = document.getElementById('player-inputs');
      const rows = container.querySelectorAll('.player-input-row');
      rows.forEach((row, i) => { if (i > 0) row.remove(); });
    }
  },

  selectAvatar(emoji) {
    state.avatar = emoji;
    document.querySelectorAll('.avatar-btn').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.avatar === emoji);
    });
  },

  addPlayerInput() {
    const container = document.getElementById('player-inputs');
    const count = container.querySelectorAll('.player-input-row').length;
    if (count >= 6) {
      this.showToast('Maksimal 6 pemain dalam satu kelompok.');
      return;
    }
    const row = document.createElement('div');
    row.className = 'player-input-row';
    row.innerHTML = `
      <label>Pemain ${count + 1}:</label>
      <input type="text" class="input-field player-name" placeholder="Masukkan nama..." maxlength="30">
    `;
    container.appendChild(row);
  },

  startGame() {
    const inputs = document.querySelectorAll('.player-name');
    const names = [];
    inputs.forEach(input => {
      const name = input.value.trim();
      if (name) names.push(name);
    });

    if (names.length === 0) {
      this.showToast('Masukkan nama pemain terlebih dahulu.');
      return;
    }
    if (state.mode === 'kelompok' && names.length < 2) {
      this.showToast('Mode kelompok membutuhkan minimal 2 pemain.');
      return;
    }

    state.id = 'session_' + Date.now();
    state.players = names;
    state.currentPlayerIndex = 0;
    state.completedTopics = [];
    state.responses = {};
    state.discussions = {};
    state.reflections = {};
    state.xp = 0;
    state.streak = 0;
    state.startTime = new Date().toISOString();

    // Save user to DB
    DB.saveUser(state);

    this.saveState();
    this.renderMissionMap();
    this.showScreen('screen-map');
    this.showToast('🎮 Permainan dimulai! Selamat berpetualang!');
  },

  // ---------- XP ----------
  addXP(amount) {
    const prevLevel = XP.getLevel(state.xp).level;
    state.xp += amount;
    const newLevel = XP.getLevel(state.xp).level;

    if (newLevel > prevLevel) {
      this.showToast(`🎉 Level Up! Kamu sekarang Level ${newLevel}!`);
      Sound.play('levelup');
      Confetti.fire();
    }

    this.updateXPBar();
    this.saveState();
  },

  updateXPBar() {
    const info = XP.getLevel(state.xp);
    const prev = XP.getPrevThreshold(state.xp);
    const pct = Math.min(((state.xp - prev) / (info.next - prev)) * 100, 100);

    const fill = document.getElementById('xp-bar-fill');
    const level = document.getElementById('xp-level');
    const points = document.getElementById('xp-points');
    const emoji = document.getElementById('xp-emoji');

    if (fill) fill.style.width = pct + '%';
    if (level) level.textContent = info.level;
    if (points) points.textContent = state.xp;
    if (emoji) emoji.textContent = info.emoji;
  },

  // ---------- Mission Map ----------
  renderMissionMap() {
    const grid = document.getElementById('mission-grid');
    const TOPICS_DATA = getTopicsData();
    grid.innerHTML = '';

    TOPICS_DATA.forEach((topic, index) => {
      const isCompleted = state.completedTopics.includes(topic.id);
      const isAvailable = index === 0 || state.completedTopics.includes(TOPICS_DATA[index - 1].id);
      const isCurrent = isAvailable && !isCompleted;

      let statusClass = 'locked';
      let statusText = '🔒 Terkunci';
      if (isCompleted) {
        statusClass = 'completed';
        statusText = '✅ Selesai';
      } else if (isAvailable) {
        statusClass = 'current';
        statusText = '▶️ Tersedia';
      }

      const card = document.createElement('div');
      card.className = `mission-card ${statusClass}`;
      card.innerHTML = `
        <span class="mission-icon">${topic.icon}</span>
        <div class="mission-title">Misi ${index + 1}: ${topic.title}</div>
        <div class="mission-desc">${topic.description}</div>
        <span class="mission-status status-${statusClass === 'current' ? 'open' : statusClass === 'completed' ? 'done' : 'locked'}">${statusText}</span>
      `;

      if (isAvailable) {
        card.onclick = () => this.openTopic(topic.id);
      }

      grid.appendChild(card);
    });

    // Update progress bar
    const pct = (state.completedTopics.length / TOPICS_DATA.length) * 100;
    document.getElementById('main-progress').style.width = pct + '%';
    document.getElementById('progress-text').textContent =
      `${state.completedTopics.length} dari ${TOPICS_DATA.length} misi selesai`;

    // Player turn badge
    const badge = document.getElementById('player-turn-badge');
    if (state.mode === 'kelompok') {
      badge.innerHTML = `<span class="turn-pill">${state.avatar} Giliran: ${state.players[state.currentPlayerIndex]}</span>`;
    } else {
      badge.innerHTML = `<span class="turn-pill">${state.avatar} ${state.players[0]}</span>`;
    }

    // Show reflection button if all topics completed
    const reflBtn = document.getElementById('btn-reflection');
    if (state.completedTopics.length === TOPICS_DATA.length) {
      reflBtn.style.display = 'inline-flex';
    } else {
      reflBtn.style.display = 'none';
    }

    // Update XP bar
    this.updateXPBar();
  },

  // ---------- Topic: Material ----------
  openTopic(topicId) {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic) return;

    state.currentTopicId = topicId;
    state.currentQuestionIndex = 0;

    const headerEl = document.getElementById('material-header');
    headerEl.innerHTML = `
      <h2 class="screen-title">${topic.icon} Misi ${topic.id}: ${topic.title}</h2>
      <p class="screen-subtitle">${topic.description}</p>
    `;

    const bodyEl = document.getElementById('material-body');
    bodyEl.innerHTML = topic.materialHTML;

    this.showScreen('screen-material');
  },

  // ---------- Topic: Challenge ----------
  goToChallenge() {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);
    if (!topic) return;

    const headerEl = document.getElementById('challenge-header');
    headerEl.innerHTML = `
      <button class="btn-back" onclick="App.showScreen('screen-material')">← Kembali ke Materi</button>
      <h2 class="screen-title">⚔️ Tantangan: ${topic.scenario.title}</h2>
      ${this.renderStepIndicators(topic.questions.length, state.currentQuestionIndex)}
    `;

    const scenarioEl = document.getElementById('scenario-card');
    const storyHTML = topic.scenario.story.replace(/\n/g, '<br>');
    scenarioEl.innerHTML = `
      <div class="scenario-title">${topic.scenario.title}</div>
      <div class="scenario-story">${storyHTML}</div>
    `;

    this.renderQuestion();
    this.showScreen('screen-challenge');
  },

  renderStepIndicators(total, current) {
    let html = '<div class="step-indicators">';
    for (let i = 0; i < total; i++) {
      let cls = '';
      if (i < current) cls = 'done';
      else if (i === current) cls = 'active';
      html += `<div class="step-dot ${cls}"></div>`;
    }
    html += '</div>';
    return html;
  },

  renderQuestion() {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);
    if (!topic) return;

    const qi = state.currentQuestionIndex;
    const question = topic.questions[qi];
    if (!question) return;

    const currentPlayer = state.players[state.currentPlayerIndex];

    // Check if this player already answered this question
    const existingAnswer = state.responses?.[topic.id]?.[currentPlayer]?.[qi] || '';

    const streakHTML = state.streak >= 2
      ? `<span class="streak-indicator">🔥 ${state.streak}x Combo!</span>`
      : '';

    const startersByType = {
      opinion: ['Menurut pendapat saya, ', 'Saya setuju / tidak setuju karena ', 'Tindakan tersebut '],
      reason: ['Alasannya adalah karena ', 'Hal ini penting agar ', 'Jika hal itu dilakukan, maka '],
      communication: ['Sebaiknya kita ', 'Maaf teman, bisakah kita ', 'Mari kita bersama-sama ']
    };
    const starters = startersByType[question.type] || startersByType.opinion;
    const starterChipsHTML = starters.map(s =>
      `<button type="button" class="starter-chip" onclick="App.insertStarter('${s.replace(/'/g, "\\'")}')">💡 ${s}...</button>`
    ).join('');

    const area = document.getElementById('question-area');
    area.innerHTML = `
      <div class="question-card">
        <span class="question-number">${qi + 1}</span> ${streakHTML}
        ${state.mode === 'kelompok' ? `<div style="margin-bottom:8px"><span class="turn-pill" style="font-size:0.85rem;padding:5px 14px;">${state.avatar} Giliran: ${currentPlayer}</span></div>` : ''}
        <div class="question-text">${question.text}</div>
        <div class="starter-chips">${starterChipsHTML}</div>
        <textarea class="textarea-field" id="answer-input" placeholder="Tuliskan pendapatmu di sini..."
                  oninput="App.updateCharCount()">${existingAnswer}</textarea>
        <div class="char-count" id="char-count">0 karakter</div>
        <div class="word-count-bar"><div class="word-count-fill" id="word-count-fill" style="width:0%"></div></div>
        <div style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-primary glow-btn" onclick="App.submitAnswer()">📤 Kirim Pendapat</button>
        </div>
      </div>
    `;

    this.updateCharCount();

    // Update step indicators
    const headerEl = document.getElementById('challenge-header');
    const indicators = headerEl.querySelector('.step-indicators');
    if (indicators) {
      indicators.outerHTML = this.renderStepIndicators(topic.questions.length, qi);
    }
  },

  insertStarter(text) {
    const input = document.getElementById('answer-input');
    if (!input) return;
    Sound.play('click');
    if (!input.value.trim()) {
      input.value = text;
    } else {
      input.value = input.value.trimEnd() + ' ' + text;
    }
    input.focus();
    this.updateCharCount();
  },

  updateCharCount() {
    const input = document.getElementById('answer-input');
    const counter = document.getElementById('char-count');
    const wordBar = document.getElementById('word-count-fill');
    if (input && counter) {
      const len = input.value.length;
      const wordCount = input.value.trim().split(/\s+/).filter(w => w.length > 0).length;
      counter.textContent = `${len} karakter • ${wordCount} kata`;

      // Word count bar: target ~20 words
      if (wordBar) {
        const pct = Math.min((wordCount / 20) * 100, 100);
        wordBar.style.width = pct + '%';
      }
    }
  },

  // ---------- Submit Answer ----------
  submitAnswer() {
    const input = document.getElementById('answer-input');
    if (!input) return;

    const answer = input.value.trim();
    if (!answer) {
      this.showToast('Tuliskan pendapatmu terlebih dahulu.');
      return;
    }

    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);
    const qi = state.currentQuestionIndex;
    const currentPlayer = state.players[state.currentPlayerIndex];
    const question = topic.questions[qi];

    // Save response
    if (!state.responses[topic.id]) state.responses[topic.id] = {};
    if (!state.responses[topic.id][currentPlayer]) state.responses[topic.id][currentPlayer] = {};
    state.responses[topic.id][currentPlayer][qi] = answer;

    // Generate feedback
    const feedbackType = this.evaluateResponse(answer, question);

    // Update streak
    if (feedbackType === 'good') {
      state.streak++;
    } else {
      state.streak = 0;
    }

    // Add XP
    const xpGain = FEEDBACK_MESSAGES[feedbackType].xp + (state.streak >= 3 ? 10 : 0);
    this.addXP(xpGain);

    this.saveState();

    // Save to DB
    this.saveSessionToDB();

    this.showFeedbackScreen(answer, feedbackType, question, xpGain);
  },

  evaluateResponse(answer, question) {
    const wordCount = answer.split(/\s+/).filter(w => w.length > 0).length;

    if (wordCount < 5) return 'tooShort';

    const lowerAnswer = answer.toLowerCase();
    const matchedKeywords = question.keywords.filter(kw => lowerAnswer.includes(kw));

    if (matchedKeywords.length === 0 && wordCount < 10) return 'needsContext';

    if (question.type === 'reason') {
      const hasReasonWords = ['karena', 'sebab', 'alasan', 'agar', 'supaya', 'sehingga', 'oleh karena', 'mengapa'].some(w => lowerAnswer.includes(w));
      if (!hasReasonWords && wordCount < 12) return 'needsReason';
    }

    if (question.type === 'communication') {
      const hasPoliteWords = ['tolong', 'mohon', 'maaf', 'sebaiknya', 'mari', 'yuk', 'ayo', 'bisa', 'silakan', 'terima kasih', 'baik'].some(w => lowerAnswer.includes(w));
      const hasRudeWords = ['bodoh', 'goblok', 'tolol', 'idiot', 'bego', 'geblek'].some(w => lowerAnswer.includes(w));
      if (hasRudeWords) return 'needsPoliteness';
      if (!hasPoliteWords && matchedKeywords.length === 0) return 'needsClarity';
    }

    if (wordCount < 8 && matchedKeywords.length < 2) return 'needsClarity';

    return 'good';
  },

  showFeedbackScreen(answer, feedbackType, question, xpGain) {
    const fb = FEEDBACK_MESSAGES[feedbackType];
    const message = fb.messages[Math.floor(Math.random() * fb.messages.length)];
    const isGood = feedbackType === 'good';

    const contentEl = document.getElementById('feedback-content');
    contentEl.innerHTML = `
      <div class="feedback-box ${isGood ? 'feedback-success' : 'feedback-hint'}">
        <span class="feedback-icon">${fb.icon}</span>
        <div class="feedback-title">${fb.title}</div>
        <div class="feedback-answer-preview">"${this.escapeHTML(answer)}"</div>
        <div class="feedback-message">${message}</div>
        <div class="xp-gain-popup">+${xpGain} XP ${state.streak >= 3 ? '🔥 Combo Bonus!' : ''}</div>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-top:20px;">
        ${!isGood ? `<button class="btn btn-secondary" onclick="App.goBackToEdit()">✏️ Perbaiki Jawaban</button>` : ''}
        <button class="btn btn-primary" onclick="App.proceedAfterFeedback()">${isGood ? '➡️ Lanjut' : '➡️ Lanjut Saja'}</button>
      </div>
    `;

    if (isGood) {
      Sound.play('good');
      Confetti.fire();
    } else {
      Sound.play('hint');
    }

    this.showScreen('screen-feedback');
  },

  goBackToEdit() {
    this.showScreen('screen-challenge');
  },

  proceedAfterFeedback() {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);

    if (state.mode === 'kelompok') {
      const qi = state.currentQuestionIndex;
      const allAnswered = state.players.every(p =>
        state.responses?.[topic.id]?.[p]?.[qi] !== undefined
      );

      if (!allAnswered) {
        state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
        this.renderMissionMap();
        this.goToChallenge();
        return;
      }

      if (state.players.length > 1) {
        this.showDiscussion();
        return;
      }
    }

    this.advanceQuestion();
  },

  advanceQuestion() {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);
    state.currentQuestionIndex++;

    if (state.currentQuestionIndex >= topic.questions.length) {
      if (!state.completedTopics.includes(topic.id)) {
        state.completedTopics.push(topic.id);
      }
      state.currentQuestionIndex = 0;

      if (state.mode === 'kelompok') {
        state.currentPlayerIndex = 0;
      }

      // Bonus XP for completing a mission
      this.addXP(30);

      this.saveState();
      this.saveSessionToDB();
      this.showToast(`🎉 Misi "${topic.title}" selesai! +30 XP`);
      this.renderMissionMap();

      if (state.completedTopics.length === TOPICS_DATA.length) {
        this.goToReflection();
      } else {
        this.showScreen('screen-map');
      }
    } else {
      if (state.mode === 'kelompok') {
        state.currentPlayerIndex = 0;
      }
      this.goToChallenge();
    }
  },

  // ---------- Discussion ----------
  showDiscussion() {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);
    const qi = state.currentQuestionIndex;
    const currentPlayer = state.players[state.currentPlayerIndex];

    const contentEl = document.getElementById('discuss-content');
    let html = `<p style="margin-bottom:16px; font-weight:600; font-size:1.05rem;">${topic.questions[qi].text}</p>`;

    state.players.forEach(player => {
      if (player === currentPlayer) return;
      const answer = state.responses?.[topic.id]?.[player]?.[qi] || '';
      if (!answer) return;

      const existingResponse = state.discussions?.[topic.id]?.[player]?.[qi]?.[currentPlayer] || '';

      html += `
        <div class="discuss-card">
          <div class="discuss-player">${state.avatar} ${this.escapeHTML(player)}</div>
          <div class="discuss-answer">${this.escapeHTML(answer)}</div>
          <div class="discuss-response-area">
            <label style="font-weight:600; font-size:0.9rem; display:block; margin-bottom:6px;">
              Tanggapanmu untuk ${this.escapeHTML(player)}:
            </label>
            <textarea class="textarea-field discuss-response" data-player="${this.escapeHTML(player)}"
                      placeholder="Tuliskan tanggapanmu dengan bahasa yang santun..."
                      style="min-height:80px;">${existingResponse}</textarea>
          </div>
        </div>
      `;
    });

    const ownAnswer = state.responses?.[topic.id]?.[currentPlayer]?.[qi] || '';
    html += `
      <div class="discuss-card" style="border-left: 4px solid var(--primary); opacity:0.8;">
        <div class="discuss-player">${state.avatar} ${this.escapeHTML(currentPlayer)} (Jawabanmu)</div>
        <div class="discuss-answer">${this.escapeHTML(ownAnswer)}</div>
      </div>
    `;

    html += `
      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-top:20px;">
        <button class="btn btn-primary" onclick="App.submitDiscussion()">💬 Kirim Tanggapan & Lanjut</button>
      </div>
    `;

    contentEl.innerHTML = html;

    const subtitle = document.querySelector('#screen-discuss .screen-subtitle');
    if (subtitle) {
      subtitle.textContent = `Giliran ${currentPlayer} menanggapi pendapat teman.`;
    }

    this.showScreen('screen-discuss');
  },

  submitDiscussion() {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === state.currentTopicId);
    const qi = state.currentQuestionIndex;
    const currentPlayer = state.players[state.currentPlayerIndex];

    const responseAreas = document.querySelectorAll('.discuss-response');
    responseAreas.forEach(textarea => {
      const targetPlayer = textarea.dataset.player;
      const response = textarea.value.trim();
      if (response) {
        if (!state.discussions[topic.id]) state.discussions[topic.id] = {};
        if (!state.discussions[topic.id][targetPlayer]) state.discussions[topic.id][targetPlayer] = {};
        if (!state.discussions[topic.id][targetPlayer][qi]) state.discussions[topic.id][targetPlayer][qi] = {};
        state.discussions[topic.id][targetPlayer][qi][currentPlayer] = response;
      }
    });

    // XP for discussion
    this.addXP(10);
    this.saveState();
    this.saveSessionToDB();

    const allDiscussed = state.players.every(p => {
      const otherPlayers = state.players.filter(op => op !== p);
      return otherPlayers.every(op => {
        return state.discussions?.[topic.id]?.[op]?.[qi]?.[p] !== undefined;
      });
    });

    if (!allDiscussed) {
      state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;

      let attempts = 0;
      while (attempts < state.players.length) {
        const p = state.players[state.currentPlayerIndex];
        const otherPlayers = state.players.filter(op => op !== p);
        const hasDiscussed = otherPlayers.every(op => {
          return state.discussions?.[topic.id]?.[op]?.[qi]?.[p] !== undefined;
        });
        if (!hasDiscussed) break;
        state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
        attempts++;
      }

      if (attempts < state.players.length) {
        this.renderMissionMap();
        this.showDiscussion();
        return;
      }
    }

    this.advanceQuestion();
  },

  // ---------- Reflection ----------
  goToReflection() {
    const container = document.getElementById('reflection-questions');
    const currentPlayer = state.players[state.currentPlayerIndex];

    let html = '';
    if (state.mode === 'kelompok') {
      html += `<div style="text-align:center; margin-bottom:20px;"><span class="turn-pill">${state.avatar} Giliran: ${currentPlayer}</span></div>`;
    }

    REFLECTION_QUESTIONS.forEach((q, i) => {
      const existing = state.reflections?.[currentPlayer]?.[i] || '';
      html += `
        <div class="reflection-card">
          <div class="reflection-q">${i + 1}. ${q}</div>
          <textarea class="textarea-field reflection-answer" data-index="${i}"
                    placeholder="Tuliskan refleksimu...">${existing}</textarea>
        </div>
      `;
    });

    container.innerHTML = html;
    this.showScreen('screen-reflection');
  },

  submitReflection() {
    const currentPlayer = state.players[state.currentPlayerIndex];
    const inputs = document.querySelectorAll('.reflection-answer');

    let allFilled = true;
    inputs.forEach(textarea => {
      if (!textarea.value.trim()) allFilled = false;
    });

    if (!allFilled) {
      this.showToast('Silakan jawab semua pertanyaan refleksi.');
      return;
    }

    if (!state.reflections[currentPlayer]) state.reflections[currentPlayer] = {};
    inputs.forEach(textarea => {
      const idx = parseInt(textarea.dataset.index);
      state.reflections[currentPlayer][idx] = textarea.value.trim();
    });

    this.addXP(20);
    this.saveState();
    this.saveSessionToDB();

    if (state.mode === 'kelompok') {
      const allReflected = state.players.every(p => {
        return state.reflections?.[p] && Object.keys(state.reflections[p]).length >= REFLECTION_QUESTIONS.length;
      });

      if (!allReflected) {
        state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;

        let attempts = 0;
        while (attempts < state.players.length) {
          const p = state.players[state.currentPlayerIndex];
          if (!state.reflections?.[p] || Object.keys(state.reflections[p]).length < REFLECTION_QUESTIONS.length) break;
          state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
          attempts++;
        }

        if (attempts < state.players.length) {
          this.goToReflection();
          return;
        }
      }
    }

    this.showCompletion();
  },

  // ---------- Completion ----------
  showCompletion() {
    const TOPICS_DATA = getTopicsData();
    const totalQuestions = TOPICS_DATA.reduce((sum, t) => sum + t.questions.length, 0);
    const totalResponses = Object.values(state.responses).reduce((sum, topic) => {
      return sum + Object.values(topic).reduce((s, player) => s + Object.keys(player).length, 0);
    }, 0);

    const info = XP.getLevel(state.xp);

    const statsEl = document.getElementById('completion-stats');
    statsEl.innerHTML = `
      <div class="stat-item">
        <span class="stat-number">${state.completedTopics.length}</span>
        <span class="stat-label">Misi Selesai</span>
      </div>
      <div class="stat-item">
        <span class="stat-number">${totalResponses}</span>
        <span class="stat-label">Jawaban Ditulis</span>
      </div>
      <div class="stat-item">
        <span class="stat-number">${state.xp}</span>
        <span class="stat-label">Total XP</span>
      </div>
      <div class="stat-item">
        <span class="stat-number">${info.emoji} Lv${info.level}</span>
        <span class="stat-label">${info.title}</span>
      </div>
    `;

    // Achievement badges
    const badgesEl = document.getElementById('achievement-badges');
    let badges = '';
    badges += `<div class="achievement-badge" style="--delay:0.1s">🏆 Penakluk Misi</div>`;
    if (state.xp >= 100) badges += `<div class="achievement-badge" style="--delay:0.2s">💯 XP Master</div>`;
    if (state.streak >= 3) badges += `<div class="achievement-badge" style="--delay:0.3s">🔥 Combo King</div>`;
    if (totalResponses >= 10) badges += `<div class="achievement-badge" style="--delay:0.4s">✍️ Penulis Hebat</div>`;
    badges += `<div class="achievement-badge" style="--delay:0.5s">🌟 ${info.title}</div>`;
    badgesEl.innerHTML = badges;

    const msgEl = document.getElementById('completion-message');
    if (state.players.length === 1) {
      msgEl.textContent = `Selamat ${state.players[0]}! Kamu telah menyelesaikan semua misi OPINQUEST!`;
    } else {
      msgEl.textContent = `Selamat ${state.players.join(', ')}! Kalian telah menyelesaikan semua misi OPINQUEST bersama!`;
    }

    // Fire confetti!
    Confetti.fire();

    this.showScreen('screen-complete');
  },

  // ---------- View Responses ----------
  viewAllResponses() {
    const TOPICS_DATA = getTopicsData();
    const listEl = document.getElementById('responses-list');
    let html = '';

    TOPICS_DATA.forEach(topic => {
      if (!state.responses[topic.id]) return;
      html += `<div class="response-topic-group"><h3>${topic.icon} Misi ${topic.id}: ${topic.title}</h3>`;

      state.players.forEach(player => {
        if (!state.responses[topic.id][player]) return;
        topic.questions.forEach((q, qi) => {
          const answer = state.responses[topic.id][player][qi];
          if (!answer) return;
          html += `
            <div class="response-item">
              <div class="response-player">${state.avatar} ${this.escapeHTML(player)}</div>
              <div class="response-question">❓ ${q.text}</div>
              <div class="response-answer">${this.escapeHTML(answer)}</div>
            </div>
          `;

          if (state.discussions?.[topic.id]?.[player]?.[qi]) {
            const responses = state.discussions[topic.id][player][qi];
            Object.entries(responses).forEach(([responder, response]) => {
              html += `
                <div class="response-item" style="padding-left:24px; border-left: 3px solid var(--secondary-light);">
                  <div class="response-player" style="color: var(--secondary);">💬 Tanggapan ${this.escapeHTML(responder)}:</div>
                  <div class="response-answer">${this.escapeHTML(response)}</div>
                </div>
              `;
            });
          }
        });
      });

      html += '</div>';
    });

    if (Object.keys(state.reflections).length > 0) {
      html += '<div class="response-topic-group"><h3>🪞 Refleksi</h3>';
      state.players.forEach(player => {
        if (!state.reflections[player]) return;
        REFLECTION_QUESTIONS.forEach((q, qi) => {
          const answer = state.reflections[player][qi];
          if (!answer) return;
          html += `
            <div class="response-item">
              <div class="response-player">${state.avatar} ${this.escapeHTML(player)}</div>
              <div class="response-question">❓ ${q}</div>
              <div class="response-answer">${this.escapeHTML(answer)}</div>
            </div>
          `;
        });
      });
      html += '</div>';
    }

    if (!html) html = '<p style="text-align:center; color:var(--text-muted);">Belum ada jawaban yang tercatat.</p>';

    listEl.innerHTML = html;
    document.getElementById('responses-modal').style.display = 'flex';
  },

  closeModal() {
    document.getElementById('responses-modal').style.display = 'none';
  },

  // ---------- Leaderboard ----------
  async showLeaderboard() {
    Sound.play('click');
    await DB.syncFromServer();
    const listEl = document.getElementById('leaderboard-list');
    const sessions = DB.getAllSessions();

    if (sessions.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">🏆</span>
          <div class="empty-text">Belum ada skor yang tercatat.</div>
          <p style="color:var(--text-muted); font-size:0.9rem; margin-top:8px;">Jadilah petualang pertama yang masuk papan skor!</p>
        </div>
      `;
    } else {
      const sorted = [...sessions].sort((a, b) => (b.xp || 0) - (a.xp || 0)).slice(0, 10);
      const totalTopics = getTopicsData().length;
      listEl.innerHTML = sorted.map((s, idx) => {
        const rankBadge = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
        const topCls = idx < 3 ? `top-${idx + 1}` : '';
        const info = XP.getLevel(s.xp || 0);
        return `
          <div class="leaderboard-item ${topCls}">
            <div class="leaderboard-rank">${rankBadge}</div>
            <div style="font-size:1.8rem;">${s.avatar || '🦁'}</div>
            <div style="flex:1;">
              <div style="font-weight:800; color:var(--text);">${s.players.map(p => this.escapeHTML(p)).join(', ')}</div>
              <div style="font-size:0.8rem; color:var(--text-light);">${info.emoji} Lv.${info.level} ${info.title} • ${(s.completedTopics || []).length}/${totalTopics} misi</div>
            </div>
            <div class="leaderboard-xp">⭐ ${s.xp || 0} XP</div>
          </div>
        `;
      }).join('');
    }

    document.getElementById('leaderboard-modal').style.display = 'flex';
  },

  closeLeaderboard() {
    document.getElementById('leaderboard-modal').style.display = 'none';
  },

  // ---------- Download Responses ----------
  downloadResponses() {
    const TOPICS_DATA = getTopicsData();
    let text = '=== OPINQUEST - Rekap Jawaban ===\n';
    text += `Tanggal: ${new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })}\n`;
    text += `Mode: ${state.mode === 'kelompok' ? 'Kelompok' : 'Individu'}\n`;
    text += `Pemain: ${state.players.join(', ')}\n`;
    text += `Total XP: ${state.xp}\n\n`;

    TOPICS_DATA.forEach(topic => {
      if (!state.responses[topic.id]) return;
      text += `${'='.repeat(50)}\n`;
      text += `MISI ${topic.id}: ${topic.title}\n`;
      text += `${'='.repeat(50)}\n\n`;

      state.players.forEach(player => {
        if (!state.responses[topic.id][player]) return;
        text += `--- ${player} ---\n`;
        topic.questions.forEach((q, qi) => {
          const answer = state.responses[topic.id][player][qi];
          if (!answer) return;
          text += `\nPertanyaan ${qi + 1}: ${q.text}\n`;
          text += `Jawaban: ${answer}\n`;

          if (state.discussions?.[topic.id]?.[player]?.[qi]) {
            const responses = state.discussions[topic.id][player][qi];
            Object.entries(responses).forEach(([responder, response]) => {
              text += `  Tanggapan ${responder}: ${response}\n`;
            });
          }
        });
        text += '\n';
      });
    });

    if (Object.keys(state.reflections).length > 0) {
      text += `${'='.repeat(50)}\n`;
      text += 'REFLEKSI\n';
      text += `${'='.repeat(50)}\n\n`;
      state.players.forEach(player => {
        if (!state.reflections[player]) return;
        text += `--- ${player} ---\n`;
        REFLECTION_QUESTIONS.forEach((q, qi) => {
          const answer = state.reflections[player][qi];
          if (!answer) return;
          text += `\nPertanyaan: ${q}\n`;
          text += `Jawaban: ${answer}\n`;
        });
        text += '\n';
      });
    }

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OPINQUEST_Jawaban_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.showToast('📥 Jawaban berhasil diunduh!');
  },

  // ---------- Reset ----------
  resetGame() {
    if (!confirm('Apakah kamu yakin ingin memulai dari awal? Semua jawaban akan dihapus.')) return;

    state = {
      id: null,
      mode: 'individu',
      players: [],
      avatar: '🦁',
      currentPlayerIndex: 0,
      currentTopicId: null,
      currentQuestionIndex: 0,
      completedTopics: [],
      responses: {},
      discussions: {},
      reflections: {},
      xp: 0,
      streak: 0,
      allPlayersAnsweredCurrentQ: false,
      startTime: null
    };

    localStorage.removeItem('opinquest_state');

    const container = document.getElementById('player-inputs');
    container.innerHTML = `
      <div class="player-input-row">
        <label>Pemain 1:</label>
        <input type="text" class="input-field player-name" placeholder="Masukkan nama..." maxlength="30">
      </div>
    `;
    document.getElementById('btn-add-player').style.display = 'none';

    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === 'individu');
    });

    this.showScreen('screen-welcome');
  },

  // ---------- Save Session to DB ----------
  saveSessionToDB() {
    if (!state.id) return;
    DB.saveSession({
      id: state.id,
      mode: state.mode,
      players: state.players,
      avatar: state.avatar,
      completedTopics: state.completedTopics,
      responses: state.responses,
      discussions: state.discussions,
      reflections: state.reflections,
      xp: state.xp,
      startTime: state.startTime,
      lastUpdated: new Date().toISOString()
    });
  },

  // ---------- Local Storage ----------
  saveState() {
    try {
      localStorage.setItem('opinquest_state', JSON.stringify(state));
    } catch (e) {
      // localStorage not available
    }
  },

  loadState() {
    try {
      const saved = localStorage.getItem('opinquest_state');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.players && parsed.players.length > 0) {
          Object.assign(state, parsed);
          return true;
        }
      }
    } catch (e) {
      // ignore
    }
    return false;
  },

  // ---------- Utilities ----------
  escapeHTML(str) {
    return Utils.escapeHTML(str);
  },

  showToast(message) {
    Utils.showToast(message);
  },

  // ---------- Init ----------
  async init() {
    // Init particles
    Particles.init();

    // Sync custom questions & leaderboard from server database
    await DB.syncFromServer();

    // Try to restore saved state
    if (this.loadState()) {
      if (state.completedTopics.length > 0 || Object.keys(state.responses).length > 0) {
        this.renderMissionMap();
        this.showScreen('screen-map');
        this.showToast('👋 Selamat datang kembali! Melanjutkan permainan...');
        return;
      }
    }
    this.showScreen('screen-welcome');
  }
};



// ========== Initialize on DOM Ready ==========
document.addEventListener('DOMContentLoaded', () => App.init());

document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    if (e.target.id === 'responses-modal') App.closeModal();
    if (e.target.id === 'leaderboard-modal') App.closeLeaderboard();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    App.closeModal();
    App.closeLeaderboard();
  }
});
