/* ============================================================
   OPINQUEST — Shared Data, Database & Utilities
   Digunakan oleh index.html (User) dan admin.html (Admin)
   ============================================================ */

// ========== DATABASE (Server API + localStorage fallback) ==========

const DB = {
  KEYS: {
    USERS: 'opinquest_db_users',
    SESSIONS: 'opinquest_db_sessions',
    CUSTOM_QUESTIONS: 'opinquest_db_custom_questions'
  },

  _serverAvailable: false,

  async syncFromServer() {
    if (window.location.protocol === 'file:') return false;
    try {
      const res = await fetch('/api/data', { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      this._serverAvailable = true;
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(data.users || []));
      localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(data.sessions || []));
      if (data.customQuestions) {
        localStorage.setItem(this.KEYS.CUSTOM_QUESTIONS, JSON.stringify(data.customQuestions));
      } else {
        localStorage.removeItem(this.KEYS.CUSTOM_QUESTIONS);
      }
      return true;
    } catch {
      return false;
    }
  },

  _postAPI(url, method, body) {
    if (window.location.protocol === 'file:') return;
    fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      keepalive: true
    }).catch(() => {});
  },

  // --- Users ---
  getAllUsers() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.USERS) || '[]');
    } catch { return []; }
  },

  saveUser(session) {
    const users = this.getAllUsers();
    session.players.forEach(player => {
      const existing = users.find(u => u.name.toLowerCase() === player.toLowerCase());
      if (existing) {
        existing.lastPlayed = new Date().toISOString();
        existing.totalSessions++;
        existing.sessions.push(session.id);
      } else {
        users.push({
          id: 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
          name: player,
          avatar: session.avatar || '🦁',
          firstPlayed: new Date().toISOString(),
          lastPlayed: new Date().toISOString(),
          totalSessions: 1,
          sessions: [session.id]
        });
      }
    });
    localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
    this._postAPI('/api/users', 'POST', {
      players: session.players,
      avatar: session.avatar || '🦁',
      sessionId: session.id
    });
  },

  deleteUser(userId) {
    let users = this.getAllUsers();
    users = users.filter(u => u.id !== userId);
    localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
    this._postAPI('/api/users/' + encodeURIComponent(userId), 'DELETE');
  },

  // --- Sessions ---
  getAllSessions() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '[]');
    } catch { return []; }
  },

  saveSession(sessionData) {
    const sessions = this.getAllSessions();
    const existing = sessions.findIndex(s => s.id === sessionData.id);
    if (existing >= 0) {
      sessions[existing] = sessionData;
    } else {
      sessions.push(sessionData);
    }
    localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(sessions));
    this._postAPI('/api/sessions', 'POST', sessionData);
  },

  getSessionById(sessionId) {
    return this.getAllSessions().find(s => s.id === sessionId);
  },

  deleteSession(sessionId) {
    let sessions = this.getAllSessions();
    sessions = sessions.filter(s => s.id !== sessionId);
    localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(sessions));
  },

  getSessionsForUser(userName) {
    return this.getAllSessions().filter(s =>
      s.players.some(p => p.toLowerCase() === userName.toLowerCase())
    );
  },

  clearAllData() {
    localStorage.removeItem(this.KEYS.USERS);
    localStorage.removeItem(this.KEYS.SESSIONS);
    this._postAPI('/api/data', 'DELETE');
  },

  // --- Custom Questions ---
  getCustomQuestions() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.CUSTOM_QUESTIONS) || 'null');
    } catch { return null; }
  },

  saveCustomQuestions(data) {
    localStorage.setItem(this.KEYS.CUSTOM_QUESTIONS, JSON.stringify(data));
    this._postAPI('/api/questions', 'POST', { customQuestions: data });
  },

  resetCustomQuestions() {
    localStorage.removeItem(this.KEYS.CUSTOM_QUESTIONS);
    this._postAPI('/api/questions', 'DELETE');
  }
};

// ========== DATA: Topics, Scenarios, Questions ==========

const DEFAULT_TOPICS_DATA = [
  {
    id: 1,
    title: "Mengenal Norma",
    icon: "📜",
    description: "Pelajari apa itu norma dan macam-macamnya",
    materialHTML: `
      <div class="card">
        <p class="material-intro">
          <strong>Apa itu Norma?</strong><br>
          Norma merupakan aturan atau pedoman yang digunakan untuk mengatur perilaku manusia dalam kehidupan bersama.
          Norma membantu kehidupan di rumah, sekolah, dan masyarakat berjalan tertib.
        </p>
      </div>

      <h3>Macam-Macam Norma</h3>
      <div class="norma-grid">
        <div class="norma-card norma-agama">
          <span class="norma-icon">🕌</span>
          <h4>Norma Agama</h4>
          <p>Aturan yang bersumber dari ajaran agama.</p>
          <p class="example">Contoh: beribadah dan menghormati orang lain.</p>
        </div>
        <div class="norma-card norma-kesusilaan">
          <span class="norma-icon">❤️</span>
          <h4>Norma Kesusilaan</h4>
          <p>Aturan yang berkaitan dengan hati nurani.</p>
          <p class="example">Contoh: berkata jujur dan tidak mengambil barang orang lain.</p>
        </div>
        <div class="norma-card norma-kesopanan">
          <span class="norma-icon">🤝</span>
          <h4>Norma Kesopanan</h4>
          <p>Aturan yang berkaitan dengan tata krama.</p>
          <p class="example">Contoh: berbicara santun dan menghormati orang yang lebih tua.</p>
        </div>
        <div class="norma-card norma-hukum">
          <span class="norma-icon">⚖️</span>
          <h4>Norma Hukum</h4>
          <p>Aturan resmi yang dibuat lembaga berwenang dan memiliki sanksi.</p>
          <p class="example">Contoh: mematuhi peraturan lalu lintas.</p>
        </div>
      </div>
    `,
    scenario: {
      title: "🍽️ Antre di Kantin",
      story: "Saat jam istirahat, siswa sedang mengantre di kantin sekolah. Seorang siswa bernama Doni menyerobot antrean karena ingin segera membeli makanan. Teman-teman yang sudah mengantre merasa kesal, tetapi tidak ada yang berani menegur Doni."
    },
    questions: [
      {
        text: "Apakah tindakan Doni menyerobot antrean sesuai dengan norma? Jelaskan pendapatmu.",
        type: "opinion",
        keywords: ["norma", "kesopanan", "aturan", "tidak sesuai", "menyerobot", "antre", "tertib", "sopan", "tidak boleh", "melanggar"]
      },
      {
        text: "Mengapa aturan antre perlu dipatuhi oleh semua orang?",
        type: "reason",
        keywords: ["adil", "tertib", "teratur", "menghargai", "hak", "giliran", "sabar", "menghormati", "sama", "bersama"]
      },
      {
        text: "Apa yang dapat kamu sampaikan kepada Doni dengan bahasa yang santun?",
        type: "communication",
        keywords: ["tolong", "sebaiknya", "mari", "bisa", "mohon", "yuk", "ayo", "maaf", "kakak", "teman"]
      }
    ]
  },
  {
    id: 2,
    title: "Hak dan Kewajibanku",
    icon: "⚖️",
    description: "Kenali hak dan kewajibanmu di rumah dan sekolah",
    materialHTML: `
      <div class="card">
        <p class="material-intro">
          <strong>Hak</strong> adalah sesuatu yang patut diterima seseorang.
          <strong>Kewajiban</strong> adalah sesuatu yang harus dilaksanakan dengan penuh tanggung jawab.
          Hak dan kewajiban perlu dijalankan secara <strong>seimbang</strong>.
        </p>
      </div>

      <div class="card">
        <h3>Contoh Hak dan Kewajiban</h3>
        <table class="rights-table">
          <thead>
            <tr>
              <th>Lingkungan</th>
              <th>Contoh Hak</th>
              <th>Contoh Kewajiban</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>🏠 Rumah</strong></td>
              <td>Mendapat kasih sayang dan perlindungan keluarga.</td>
              <td>Membantu menjaga kebersihan rumah sesuai kemampuan.</td>
            </tr>
            <tr>
              <td><strong>🏫 Sekolah</strong></td>
              <td>Mendapat kesempatan belajar dan menggunakan fasilitas sekolah.</td>
              <td>Menaati tata tertib dan menjaga fasilitas sekolah.</td>
            </tr>
          </tbody>
        </table>
      </div>
    `,
    scenario: {
      title: "📚 Buku Perpustakaan",
      story: "Saat jam literasi, kelas V mendapat kesempatan menggunakan buku-buku dari perpustakaan. Raka mengambil beberapa buku sekaligus dan tidak mau meminjamkannya kepada teman lain. Ia beralasan ingin membaca semuanya karena sedang menyukai cerita tersebut. Akibatnya, beberapa siswa belum mendapatkan kesempatan membaca."
    },
    questions: [
      {
        text: "Apakah Raka boleh menggunakan semua buku tersebut sendiri? Jelaskan pendapatmu.",
        type: "opinion",
        keywords: ["hak", "kewajiban", "berbagi", "bersama", "adil", "tidak boleh", "giliran", "semua", "teman"]
      },
      {
        text: "Bagaimana hubungan antara hak Raka membaca dan hak teman-temannya?",
        type: "reason",
        keywords: ["seimbang", "sama", "hak", "bersama", "kesempatan", "adil", "menghargai", "berbagi"]
      },
      {
        text: "Apa yang sebaiknya dilakukan agar semua siswa mendapat kesempatan membaca?",
        type: "communication",
        keywords: ["bergantian", "berbagi", "giliran", "bersama", "membagi", "adil", "jadwal", "pinjam"]
      }
    ]
  },
  {
    id: 3,
    title: "Penerapan Norma di Lingkunganku",
    icon: "🏡",
    description: "Terapkan norma dalam kehidupan sehari-hari",
    materialHTML: `
      <div class="card">
        <p class="material-intro">
          Norma diterapkan dalam kegiatan sehari-hari. Di <strong>rumah</strong>, norma terlihat melalui kebiasaan
          menghormati anggota keluarga dan melaksanakan tanggung jawab. Di <strong>sekolah</strong>, norma diterapkan
          dengan menaati tata tertib, menghargai guru dan teman, serta menjaga fasilitas bersama.
        </p>
      </div>

      <div class="card">
        <h3>Contoh Penerapan Norma</h3>
        <div class="norma-grid">
          <div class="norma-card norma-agama">
            <span class="norma-icon">🏠</span>
            <h4>Di Rumah</h4>
            <p>Menghormati orang tua, membantu pekerjaan rumah, berbicara sopan dengan keluarga.</p>
          </div>
          <div class="norma-card norma-kesopanan">
            <span class="norma-icon">🏫</span>
            <h4>Di Sekolah</h4>
            <p>Menaati tata tertib, menghargai guru dan teman, menjaga fasilitas bersama.</p>
          </div>
          <div class="norma-card norma-kesusilaan">
            <span class="norma-icon">🏘️</span>
            <h4>Di Masyarakat</h4>
            <p>Menjaga kebersihan lingkungan, menghormati tetangga, ikut kegiatan bersama.</p>
          </div>
          <div class="norma-card norma-hukum">
            <span class="norma-icon">🤲</span>
            <h4>Dalam Beribadah</h4>
            <p>Menjalankan ibadah, menghargai perbedaan, berbuat baik kepada sesama.</p>
          </div>
        </div>
      </div>
    `,
    scenario: {
      title: "🧹 Jadwal Piket Kelas",
      story: "Kelompok piket mendapat tugas membersihkan kelas setelah pulang sekolah. Ada anggota kelompok yang selalu memilih tugas ringan seperti menghapus papan tulis, sedangkan teman lainnya harus menyapu dan mengepel lantai. Hal ini terjadi berulang kali sehingga beberapa anggota merasa tidak adil."
    },
    questions: [
      {
        text: "Apa masalah yang terjadi dalam situasi jadwal piket tersebut?",
        type: "opinion",
        keywords: ["tidak adil", "tugas", "berat", "ringan", "sama", "tanggung jawab", "kewajiban", "pilih"]
      },
      {
        text: "Bagaimana seharusnya anggota kelompok menjalankan kewajibannya?",
        type: "reason",
        keywords: ["adil", "bergantian", "sama rata", "tanggung jawab", "bersama", "membagi", "giliran", "kompak"]
      },
      {
        text: "Usulkan pembagian tugas yang menurutmu adil beserta alasannya.",
        type: "reason",
        keywords: ["bergantian", "jadwal", "giliran", "adil", "rata", "membagi", "sama", "rotasi"]
      },
      {
        text: "Bagaimana kamu menanggapi teman yang memiliki usulan berbeda denganmu?",
        type: "communication",
        keywords: ["menghargai", "mendengarkan", "santun", "pendapat", "boleh", "berbeda", "baik", "diskusi"]
      }
    ]
  },
  {
    id: 4,
    title: "Pentingnya Musyawarah",
    icon: "🤝",
    description: "Pelajari cara bermusyawarah dengan baik",
    materialHTML: `
      <div class="card">
        <p class="material-intro">
          <strong>Musyawarah</strong> merupakan kegiatan membicarakan persoalan bersama untuk mencari keputusan atau
          kesepakatan. Setiap peserta mendapat kesempatan menyampaikan pendapat, mendengarkan orang lain, dan
          mempertimbangkan berbagai usulan.
        </p>
      </div>

      <div class="card">
        <h3>Sikap dalam Musyawarah</h3>
        <ul class="sikap-list">
          <li>Memberikan kesempatan kepada orang lain untuk berbicara.</li>
          <li>Menyampaikan pendapat dengan jelas dan santun.</li>
          <li>Mendengarkan pendapat yang berbeda dengan sabar.</li>
          <li>Memberikan alasan yang sesuai dengan usulan.</li>
          <li>Mengutamakan kepentingan bersama dan bertanggung jawab atas kesepakatan.</li>
        </ul>
      </div>
    `,
    scenario: {
      title: "⚽ Berbagi Lapangan Sekolah",
      story: "Kelas V akan mengadakan kegiatan bersama pada hari Jumat. Ada beberapa usulan dari tiga kelompok:\n\n• Kelompok A ingin mengadakan permainan tradisional.\n• Kelompok B ingin mengadakan kegiatan membaca bersama.\n• Kelompok C ingin mengadakan kerja bakti membersihkan kelas.\n\nSetiap kelompok merasa usulannya paling menarik. Mereka mulai saling mempertahankan pendapat dan belum menemukan kesepakatan."
    },
    questions: [
      {
        text: "Kegiatan apa yang menurutmu paling tepat untuk dilakukan pada hari Jumat? Mengapa?",
        type: "opinion",
        keywords: ["permainan", "membaca", "kerja bakti", "karena", "alasan", "paling", "tepat", "baik", "manfaat"]
      },
      {
        text: "Apakah pendapat kelompok lain perlu dipertimbangkan? Jelaskan alasanmu.",
        type: "reason",
        keywords: ["perlu", "mendengarkan", "menghargai", "bersama", "musyawarah", "pendapat", "penting", "semua"]
      },
      {
        text: "Bagaimana cara mencapai kesepakatan tanpa memaksakan kehendak?",
        type: "reason",
        keywords: ["musyawarah", "diskusi", "berunding", "bersama", "voting", "suara", "kompromi", "setuju", "kesepakatan"]
      },
      {
        text: "Jika usulanmu tidak dipilih oleh teman-teman, bagaimana kamu akan menyikapinya?",
        type: "communication",
        keywords: ["menerima", "menghargai", "lapang", "ikhlas", "bersama", "mendukung", "setuju", "kesepakatan", "baik"]
      }
    ]
  }
];

function getTopicsData() {
  const custom = DB.getCustomQuestions();
  if (custom) return JSON.parse(JSON.stringify(custom));
  return JSON.parse(JSON.stringify(DEFAULT_TOPICS_DATA));
}

const REFLECTION_QUESTIONS = [
  "Apa hal baru yang kamu pelajari tentang norma?",
  "Mengapa hak dan kewajiban perlu dilaksanakan secara seimbang?",
  "Apa yang perlu dilakukan ketika pendapatmu berbeda dengan pendapat teman?",
  "Bagaimana cara menyampaikan pendapat agar dipahami dan tetap menghargai orang lain?"
];

// ========== PARTICLES SYSTEM ==========

const Particles = {
  canvas: null,
  ctx: null,
  particles: [],
  animId: null,

  init() {
    this.canvas = document.getElementById('particles-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.create();
    this.animate();
  },

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  },

  create() {
    this.particles = [];
    const count = Math.floor(window.innerWidth / 20);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        size: Math.random() * 3 + 1,
        speedX: (Math.random() - 0.5) * 0.5,
        speedY: (Math.random() - 0.5) * 0.5,
        opacity: Math.random() * 0.3 + 0.1,
        color: ['#4A6FA5', '#F5A623', '#5BBD72', '#9B59B6'][Math.floor(Math.random() * 4)]
      });
    }
  },

  animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.particles.forEach(p => {
      p.x += p.speedX;
      p.y += p.speedY;

      if (p.x < 0) p.x = this.canvas.width;
      if (p.x > this.canvas.width) p.x = 0;
      if (p.y < 0) p.y = this.canvas.height;
      if (p.y > this.canvas.height) p.y = 0;

      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = p.opacity;
      this.ctx.fill();
    });

    this.ctx.globalAlpha = 1;
    this.animId = requestAnimationFrame(() => this.animate());
  }
};

// ========== SHARED UTILITIES ==========

const Utils = {
  escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, 3000);
  }
};
