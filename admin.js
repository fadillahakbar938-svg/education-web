/* ============================================================
   OPINQUEST — Admin Panel Logic (admin.html)
   ============================================================ */

const Admin = {
  currentUserId: null,

  async init() {
    Particles.init();
    await DB.syncFromServer();
    this.loadNetworkInfo();
    this.switchTab('tab-users');
    this.renderUsers();
    this.populateTopicSelect();
    this.renderStats();

    // Auto-refresh setiap 5 detik agar jawaban siswa masuk otomatis tanpa reload
    setInterval(async () => {
      const synced = await DB.syncFromServer();
      if (synced) {
        const usersTab = document.getElementById('tab-users');
        const statsTab = document.getElementById('tab-stats');
        if (usersTab && usersTab.classList.contains('active')) this.renderUsers();
        if (statsTab && statsTab.classList.contains('active')) this.renderStats();
      }
    }, 5000);
  },

  async loadNetworkInfo() {
    const banner = document.getElementById('admin-network-banner');
    const links = document.getElementById('admin-network-links');
    if (!banner || !links) return;

    if (DB.isFirebase()) {
      links.innerHTML = `<code>${window.location.origin}</code><div style="font-size:0.82rem; font-weight:600; margin-top:6px;"><span style="color:#276749;">✅ Database Firebase Realtime Aktif (Permanen)</span></div>`;
      banner.style.display = 'block';
      return;
    }

    try {
      const res = await fetch('/api/info');
      if (!res.ok) return;
      const info = await res.json();

      if (info.mode === 'vercel') {
        let storageBadge = '<span style="color:#C05621;">⚠️ Mode Sementara — Tambahkan SUPABASE_URL &amp; SUPABASE_SERVICE_ROLE_KEY di Environment Variables Vercel agar data permanen</span>';
        if (info.storage === 'supabase') {
          storageBadge = '<span style="color:#276749;">✅ Database Supabase Aktif (Permanen)</span>';
        } else if (info.storage === 'upstash-redis') {
          storageBadge = '<span style="color:#276749;">✅ Database Upstash Redis Aktif (Permanen)</span>';
        }
        links.innerHTML = `<code>${window.location.origin}</code><div style="font-size:0.82rem; font-weight:600; margin-top:6px;">${storageBadge}</div>`;
        banner.style.display = 'block';
      } else if (info.ips && info.ips.length > 0) {
        links.innerHTML = info.ips.map(ip => `<code>http://${ip}:${info.port}</code>`).join(' &nbsp;|&nbsp; ');
        banner.style.display = 'block';
      }
    } catch { /* ignore */ }
  },

  async refreshData() {
    await DB.syncFromServer();
    this.renderUsers();
    this.renderStats();
    Utils.showToast('🔄 Data diperbarui dari server!');
  },

  // ---------- Tab Switching ----------
  switchTab(tabId) {
    document.querySelectorAll('.admin-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tabId);
    });
    document.querySelectorAll('.admin-tab-content').forEach(c => {
      c.classList.toggle('active', c.id === tabId);
    });

    if (tabId === 'tab-users') this.renderUsers();
    if (tabId === 'tab-stats') this.renderStats();
  },

  // ---------- Users Tab ----------
  renderUsers() {
    const container = document.getElementById('admin-users-list');
    const users = DB.getAllUsers();
    const sessions = DB.getAllSessions();

    if (users.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">👥</span>
          <div class="empty-text">Belum ada pengguna yang bermain.</div>
          <p style="color:var(--text-muted); font-size:0.9rem; margin-top:8px;">Data pengguna akan muncul setelah ada yang memainkan OPINQUEST.</p>
        </div>
      `;
      return;
    }

    let html = '';
    users.forEach(user => {
      const userSessions = sessions.filter(s => s.players.some(p => p.toLowerCase() === user.name.toLowerCase()));
      const totalAnswers = userSessions.reduce((sum, s) => {
        return sum + Object.values(s.responses || {}).reduce((ts, topic) => {
          const playerResponses = topic[user.name] || {};
          return ts + Object.keys(playerResponses).length;
        }, 0);
      }, 0);

      const lastSession = userSessions.sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0))[0];
      const isCompleted = lastSession && lastSession.completedTopics && lastSession.completedTopics.length === getTopicsData().length;

      html += `
        <div class="admin-user-card" onclick="Admin.showUserDetail('${user.id}')">
          <div class="admin-user-avatar">${user.avatar || '🦁'}</div>
          <div class="admin-user-info">
            <div class="admin-user-name">${Utils.escapeHTML(user.name)}</div>
            <div class="admin-user-meta">
              <span>📅 ${new Date(user.lastPlayed).toLocaleDateString('id-ID')}</span>
              <span>🎮 ${user.totalSessions} sesi</span>
              <span>✍️ ${totalAnswers} jawaban</span>
              ${lastSession && lastSession.xp ? `<span>⭐ ${lastSession.xp} XP</span>` : ''}
            </div>
          </div>
          <span class="admin-user-badge ${isCompleted ? 'badge-completed' : 'badge-inprogress'}">
            ${isCompleted ? '✅ Selesai' : '⏳ Berlangsung'}
          </span>
        </div>
      `;
    });

    container.innerHTML = html;
  },

  filterUsers() {
    const query = document.getElementById('admin-search').value.toLowerCase();
    const cards = document.querySelectorAll('.admin-user-card');
    cards.forEach(card => {
      const name = card.querySelector('.admin-user-name').textContent.toLowerCase();
      card.style.display = name.includes(query) ? 'flex' : 'none';
    });
  },

  // ---------- User Detail ----------
  showUserDetail(userId) {
    this.currentUserId = userId;
    const users = DB.getAllUsers();
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const sessions = DB.getSessionsForUser(user.name);
    const TOPICS_DATA = getTopicsData();

    document.getElementById('user-detail-title').textContent = `${user.avatar || '🦁'} Detail: ${user.name}`;

    let html = `
      <div class="card" style="background: linear-gradient(135deg, #EBF2FF, #F0F5FF); border: 1px solid var(--primary-light);">
        <div style="display:flex; gap:16px; align-items:center; flex-wrap:wrap;">
          <div style="font-size:3rem;">${user.avatar || '🦁'}</div>
          <div>
            <div style="font-size:1.3rem; font-weight:800; color:var(--primary-dark);">${Utils.escapeHTML(user.name)}</div>
            <div style="font-size:0.9rem; color:var(--text-light);">
              Pertama bermain: ${new Date(user.firstPlayed).toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'})}
              <br>Terakhir bermain: ${new Date(user.lastPlayed).toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'})}
              <br>Total sesi: ${user.totalSessions}
            </div>
          </div>
        </div>
      </div>
    `;

    sessions.forEach((session, si) => {
      const sessionDate = new Date(session.startTime || session.lastUpdated || Date.now()).toLocaleDateString('id-ID', {day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit'});

      html += `<div class="detail-section">`;
      html += `<h3>🎮 Sesi ${si + 1} — ${sessionDate} ${session.xp ? `(${session.xp} XP)` : ''}</h3>`;

      TOPICS_DATA.forEach(topic => {
        if (!session.responses?.[topic.id]?.[user.name]) return;

        html += `<div style="margin-bottom:16px;">`;
        html += `<h4 style="font-size:1rem; color:var(--text); margin-bottom:8px;">${topic.icon} Misi ${topic.id}: ${topic.title}</h4>`;

        topic.questions.forEach((q, qi) => {
          const answer = session.responses[topic.id][user.name][qi];
          if (!answer) return;

          html += `
            <div class="detail-answer-card">
              <div class="detail-q">❓ ${Utils.escapeHTML(q.text)}</div>
              <div class="detail-a">${Utils.escapeHTML(answer)}</div>
            </div>
          `;

          if (session.discussions?.[topic.id]?.[user.name]?.[qi]) {
            const resps = session.discussions[topic.id][user.name][qi];
            Object.entries(resps).forEach(([responder, response]) => {
              html += `
                <div class="detail-answer-card" style="margin-left:20px; border-left-color:var(--secondary-light);">
                  <div class="detail-q" style="color:var(--secondary);">💬 Tanggapan ${Utils.escapeHTML(responder)}:</div>
                  <div class="detail-a">${Utils.escapeHTML(response)}</div>
                </div>
              `;
            });
          }
        });

        html += `</div>`;
      });

      if (session.reflections?.[user.name]) {
        html += `<h4 style="font-size:1rem; color:var(--text); margin-bottom:8px;">🪞 Refleksi</h4>`;
        REFLECTION_QUESTIONS.forEach((q, qi) => {
          const answer = session.reflections[user.name][qi];
          if (!answer) return;
          html += `
            <div class="detail-answer-card">
              <div class="detail-q">❓ ${Utils.escapeHTML(q)}</div>
              <div class="detail-a">${Utils.escapeHTML(answer)}</div>
            </div>
          `;
        });
      }

      html += `</div>`;
    });

    if (sessions.length === 0) {
      html += `<div class="empty-state"><span class="empty-icon">📭</span><div class="empty-text">Belum ada data sesi untuk pengguna ini.</div></div>`;
    }

    document.getElementById('user-detail-body').innerHTML = html;
    document.getElementById('user-detail-modal').style.display = 'flex';
  },

  closeUserDetail() {
    document.getElementById('user-detail-modal').style.display = 'none';
    this.currentUserId = null;
  },

  deleteCurrentUser() {
    if (!this.currentUserId) return;
    const users = DB.getAllUsers();
    const user = users.find(u => u.id === this.currentUserId);
    if (!user) return;
    if (!confirm(`Hapus pengguna "${user.name}" dari daftar?`)) return;

    DB.deleteUser(this.currentUserId);
    this.closeUserDetail();
    this.renderUsers();
    this.renderStats();
    Utils.showToast(`🗑️ Pengguna "${user.name}" dihapus.`);
  },

  exportUserData() {
    if (!this.currentUserId) return;
    const users = DB.getAllUsers();
    const user = users.find(u => u.id === this.currentUserId);
    if (!user) return;

    const sessions = DB.getSessionsForUser(user.name);
    const data = { user, sessions };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OPINQUEST_User_${user.name}_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Utils.showToast('📥 Data pengguna berhasil diunduh!');
  },

  exportAllData() {
    const data = {
      users: DB.getAllUsers(),
      sessions: DB.getAllSessions(),
      exportDate: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OPINQUEST_AllData_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Utils.showToast('📥 Semua data berhasil di-export!');
  },

  clearAllData() {
    if (!confirm('⚠️ PERINGATAN: Semua data pengguna dan sesi akan dihapus permanen. Lanjutkan?')) return;
    if (!confirm('Apakah kamu benar-benar yakin? Tindakan ini tidak bisa dibatalkan.')) return;

    DB.clearAllData();
    this.renderUsers();
    this.renderStats();
    Utils.showToast('🗑️ Semua data telah dihapus.');
  },

  // ---------- Questions Tab ----------
  populateTopicSelect() {
    const select = document.getElementById('admin-topic-select');
    const TOPICS_DATA = getTopicsData();
    select.innerHTML = '<option value="">Pilih Misi...</option>';
    TOPICS_DATA.forEach(topic => {
      select.innerHTML += `<option value="${topic.id}">${topic.icon} Misi ${topic.id}: ${topic.title}</option>`;
    });
  },

  renderQuestionEditor() {
    const container = document.getElementById('admin-question-editor');
    const topicId = parseInt(document.getElementById('admin-topic-select').value);

    if (!topicId) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">❓</span>
          <div class="empty-text">Pilih misi untuk mengedit pertanyaan.</div>
        </div>
      `;
      return;
    }

    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic) return;

    let html = `
      <div class="question-editor-card" style="border-left-color: var(--secondary);">
        <h4>📖 Skenario</h4>
        <label style="font-size:0.85rem; font-weight:600; display:block; margin-bottom:4px;">Judul Skenario:</label>
        <input type="text" class="input-field" id="scenario-title-edit" value="${Utils.escapeHTML(topic.scenario.title)}">
        <label style="font-size:0.85rem; font-weight:600; display:block; margin-bottom:4px;">Cerita Skenario:</label>
        <textarea class="textarea-field" id="scenario-story-edit" style="min-height:100px;">${Utils.escapeHTML(topic.scenario.story)}</textarea>
      </div>
    `;

    topic.questions.forEach((q, qi) => {
      html += `
        <div class="question-editor-card" data-qi="${qi}">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h4 style="margin-bottom:0;">Pertanyaan ${qi + 1} (${q.type})</h4>
            ${topic.questions.length > 1 ? `<button class="btn btn-outline btn-sm btn-danger-outline" style="padding:4px 10px; font-size:0.8rem;" onclick="Admin.deleteQuestion(${topicId}, ${qi})">🗑️ Hapus</button>` : ''}
          </div>
          <label style="font-size:0.85rem; font-weight:600; display:block; margin-bottom:4px;">Teks Pertanyaan:</label>
          <textarea class="textarea-field q-text-edit" data-qi="${qi}" style="min-height:70px;">${Utils.escapeHTML(q.text)}</textarea>
          <label style="font-size:0.85rem; font-weight:600; display:block; margin-bottom:4px;">Tipe:</label>
          <select class="input-field q-type-edit" data-qi="${qi}" style="max-width:200px;">
            <option value="opinion" ${q.type === 'opinion' ? 'selected' : ''}>Opinion</option>
            <option value="reason" ${q.type === 'reason' ? 'selected' : ''}>Reason</option>
            <option value="communication" ${q.type === 'communication' ? 'selected' : ''}>Communication</option>
          </select>
          <label style="font-size:0.85rem; font-weight:600; display:block; margin-bottom:4px; margin-top:8px;">Keywords:</label>
          <div class="keyword-tags" id="keywords-${qi}">
            ${q.keywords.map(kw => `<span class="keyword-tag">${Utils.escapeHTML(kw)} <span class="remove-keyword" onclick="Admin.removeKeyword(${qi}, '${kw.replace(/'/g, "\\'")}')">✕</span></span>`).join('')}
          </div>
          <div style="display:flex; gap:8px; margin-top:8px;">
            <input type="text" class="input-field" id="new-keyword-${qi}" placeholder="Tambah keyword..." style="flex:1;">
            <button class="btn btn-outline btn-sm" onclick="Admin.addKeyword(${qi})">Tambah</button>
          </div>
        </div>
      `;
    });

    html += `
      <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:20px;">
        <button class="btn btn-outline" onclick="Admin.addQuestion(${topicId})">➕ Tambah Pertanyaan</button>
        <button class="btn btn-primary" onclick="Admin.saveQuestions(${topicId})">💾 Simpan Perubahan</button>
      </div>
    `;

    container.innerHTML = html;
  },

  syncEditorToTopic(topic) {
    const scenarioTitle = document.getElementById('scenario-title-edit');
    const scenarioStory = document.getElementById('scenario-story-edit');
    if (scenarioTitle) topic.scenario.title = scenarioTitle.value;
    if (scenarioStory) topic.scenario.story = scenarioStory.value;

    document.querySelectorAll('.q-text-edit').forEach(textarea => {
      const qi = parseInt(textarea.dataset.qi);
      if (topic.questions[qi]) topic.questions[qi].text = textarea.value;
    });

    document.querySelectorAll('.q-type-edit').forEach(select => {
      const qi = parseInt(select.dataset.qi);
      if (topic.questions[qi]) topic.questions[qi].type = select.value;
    });
  },

  addQuestion(topicId) {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic) return;

    this.syncEditorToTopic(topic);
    topic.questions.push({
      text: 'Tuliskan pertanyaan baru di sini...',
      type: 'opinion',
      keywords: ['norma', 'pendapat']
    });
    DB.saveCustomQuestions(TOPICS_DATA);
    this.renderQuestionEditor();
    Utils.showToast('➕ Pertanyaan baru ditambahkan!');
  },

  deleteQuestion(topicId, qi) {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic || topic.questions.length <= 1) return;
    if (!confirm(`Hapus Pertanyaan ${qi + 1}?`)) return;

    this.syncEditorToTopic(topic);
    topic.questions.splice(qi, 1);
    DB.saveCustomQuestions(TOPICS_DATA);
    this.renderQuestionEditor();
    Utils.showToast('🗑️ Pertanyaan dihapus.');
  },

  addKeyword(qi) {
    const input = document.getElementById(`new-keyword-${qi}`);
    const keyword = input.value.trim().toLowerCase();
    if (!keyword) return;

    const TOPICS_DATA = getTopicsData();
    const topicId = parseInt(document.getElementById('admin-topic-select').value);
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic || !topic.questions[qi]) return;

    this.syncEditorToTopic(topic);
    if (!topic.questions[qi].keywords.includes(keyword)) {
      topic.questions[qi].keywords.push(keyword);
    }

    DB.saveCustomQuestions(TOPICS_DATA);
    input.value = '';
    this.renderQuestionEditor();
  },

  removeKeyword(qi, keyword) {
    const TOPICS_DATA = getTopicsData();
    const topicId = parseInt(document.getElementById('admin-topic-select').value);
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic || !topic.questions[qi]) return;

    this.syncEditorToTopic(topic);
    topic.questions[qi].keywords = topic.questions[qi].keywords.filter(kw => kw !== keyword);
    DB.saveCustomQuestions(TOPICS_DATA);
    this.renderQuestionEditor();
  },

  saveQuestions(topicId) {
    const TOPICS_DATA = getTopicsData();
    const topic = TOPICS_DATA.find(t => t.id === topicId);
    if (!topic) return;

    this.syncEditorToTopic(topic);
    DB.saveCustomQuestions(TOPICS_DATA);
    Utils.showToast('💾 Pertanyaan berhasil disimpan!');
  },

  resetQuestions() {
    if (!confirm('Reset semua pertanyaan ke default? Perubahan yang sudah disimpan akan hilang.')) return;
    DB.resetCustomQuestions();
    this.populateTopicSelect();
    this.renderQuestionEditor();
    Utils.showToast('🔄 Pertanyaan direset ke default.');
  },

  // ---------- Stats Tab ----------
  renderStats() {
    const container = document.getElementById('admin-stats-content');
    const users = DB.getAllUsers();
    const sessions = DB.getAllSessions();
    const TOPICS_DATA = getTopicsData();

    const totalAnswers = sessions.reduce((sum, s) => {
      return sum + Object.values(s.responses || {}).reduce((ts, topic) => {
        return ts + Object.values(topic).reduce((ps, player) => ps + Object.keys(player).length, 0);
      }, 0);
    }, 0);

    const completedSessions = sessions.filter(s => s.completedTopics && s.completedTopics.length === TOPICS_DATA.length);
    const totalXP = sessions.reduce((sum, s) => sum + (s.xp || 0), 0);

    let html = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-value">${users.length}</div>
          <div class="stat-title">Total Pengguna</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">🎮</div>
          <div class="stat-value">${sessions.length}</div>
          <div class="stat-title">Total Sesi</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">✍️</div>
          <div class="stat-value">${totalAnswers}</div>
          <div class="stat-title">Total Jawaban</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">✅</div>
          <div class="stat-value">${completedSessions.length}</div>
          <div class="stat-title">Sesi Selesai</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">⭐</div>
          <div class="stat-value">${totalXP}</div>
          <div class="stat-title">Total XP</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📊</div>
          <div class="stat-value">${sessions.length > 0 ? Math.round((completedSessions.length / sessions.length) * 100) : 0}%</div>
          <div class="stat-title">Completion Rate</div>
        </div>
      </div>
    `;

    if (sessions.length > 0) {
      html += `<h3>📋 Aktivitas Terbaru</h3>`;
      const recentSessions = [...sessions].sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0)).slice(0, 10);

      recentSessions.forEach(session => {
        const date = new Date(session.lastUpdated || session.startTime || Date.now());
        const isComplete = session.completedTopics && session.completedTopics.length === TOPICS_DATA.length;

        html += `
          <div class="admin-user-card" style="cursor:default;">
            <div class="admin-user-avatar">${session.avatar || '🦁'}</div>
            <div class="admin-user-info">
              <div class="admin-user-name">${session.players.map(p => Utils.escapeHTML(p)).join(', ')}</div>
              <div class="admin-user-meta">
                <span>📅 ${date.toLocaleDateString('id-ID')} ${date.toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit'})}</span>
                <span>🎯 ${session.completedTopics ? session.completedTopics.length : 0}/${TOPICS_DATA.length} misi</span>
                <span>⭐ ${session.xp || 0} XP</span>
                <span>👤 ${session.mode === 'kelompok' ? 'Kelompok' : 'Individu'}</span>
              </div>
            </div>
            <span class="admin-user-badge ${isComplete ? 'badge-completed' : 'badge-inprogress'}">
              ${isComplete ? '✅ Selesai' : '⏳ Berlangsung'}
            </span>
          </div>
        `;
      });
    }

    container.innerHTML = html;
  }
};

document.addEventListener('DOMContentLoaded', () => Admin.init());

document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay') && e.target.id === 'user-detail-modal') {
    Admin.closeUserDetail();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    Admin.closeUserDetail();
  }
});
