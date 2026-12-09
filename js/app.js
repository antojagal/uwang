(function () {
  window.Uwang = window.Uwang || {};

  const MONTHS_ID = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  let state = null;
  let currentTab = 'beranda';
  let currentYearMonth = new Date().toISOString().slice(0, 7);
  let txFilter = 'all';
  let txSearch = '';
  let pinBuffer = '';
  let deferredInstallPrompt = null;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const ic = (name, size = 18) => window.Uwang.Icons.svgIcon(name, size);
  const esc = (str) => String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  function showToast(msg, shake = false) {
    const old = $('.uwang-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'uwang-toast';
    el.innerHTML = `${ic('check', 18)}<span>${esc(msg)}</span>`;
    document.body.appendChild(el);
    if (shake) {
      document.body.classList.remove('screen-shake');
      void document.body.offsetWidth;
      document.body.classList.add('screen-shake');
    }
    setTimeout(() => el.remove(), 2600);
  }

  function triggerPrimarySlashFX(btn, sfxText = 'ズバッ! Mantap!') {
    if (!btn) return;
    btn.classList.remove('anim-squash');
    void btn.offsetWidth;
    btn.classList.add('anim-squash');

    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const slash = document.createElement('div');
    slash.className = 'fx-slash-line';
    slash.style.left = `${cx - 70}px`;
    slash.style.top = `${cy - 4}px`;
    document.body.appendChild(slash);

    const sfx = document.createElement('div');
    sfx.className = 'fx-comic-sfx';
    sfx.textContent = sfxText;
    sfx.style.left = `${Math.min(window.innerWidth - 150, Math.max(12, cx - 45))}px`;
    sfx.style.top = `${Math.max(16, cy - 36)}px`;
    document.body.appendChild(sfx);

    setTimeout(() => {
      slash.remove();
      sfx.remove();
    }, 750);
  }

  function triggerCoinBurst(isIncome = true) {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const count = isIncome ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = isIncome ? 'fx-coin-particle' : 'fx-wing-money';
      p.textContent = isIncome ? '●' : '▭';
      p.style.color = isIncome ? '#E8B923' : '#2A9D8F';
      const angle = (Math.PI * 2 * i) / count;
      const dist = 70 + Math.random() * 110;
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist - 60}px`);
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1100);
    }
    if (isIncome) {
      const sfx = document.createElement('div');
      sfx.className = 'fx-comic-sfx';
      sfx.textContent = 'CHA-CHING!';
      sfx.style.left = `${cx - 65}px`;
      sfx.style.top = `${cy - 60}px`;
      document.body.appendChild(sfx);
      setTimeout(() => sfx.remove(), 900);
    }
  }

  function persistState() {
    window.Uwang.AppState = state;
    window.Uwang.DB.saveState(state);
    window.Uwang.DriveSync.scheduleBackgroundSync(state);
  }

  function renderPinDots() {
    const dots = $$('#pinDots .pin-dot');
    dots.forEach((d, idx) => d.classList.toggle('filled', idx < pinBuffer.length));
  }

  async function handlePinKey(val) {
    if (val === 'clear') pinBuffer = '';
    else if (val === 'back') pinBuffer = pinBuffer.slice(0, -1);
    else if (pinBuffer.length < 5) pinBuffer += val;
    renderPinDots();
    if (pinBuffer.length === 5) {
      const ok = await window.Uwang.DB.verifyPin(pinBuffer, state.profile);
      if (ok) {
        $('#pinOverlay').classList.remove('active');
        pinBuffer = '';
        renderPinDots();
        showToast('Buku catatan Uwang terbuka!');
      } else {
        showToast('PIN salah! Default: 12345', true);
        pinBuffer = '';
        setTimeout(renderPinDots, 250);
      }
    }
  }

  function bufToB64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function isWebAuthnReady() {
    return Boolean(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  }

  async function registerBiometric() {
    if (!isWebAuthnReady()) {
      showToast('Sidik jari / wajah butuh HTTPS (aktif setelah deploy GitHub Pages).', true);
      return false;
    }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userId = new Uint8Array(16);
      crypto.getRandomValues(userId);
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Uwang App' },
          user: {
            id: userId,
            name: state.profile.email || state.profile.name || 'user@uwang.app',
            displayName: state.profile.name || 'Sobat Uwang'
          },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
          timeout: 45000
        }
      });
      if (cred && cred.rawId) {
        state.profile.biometricEnabled = true;
        state.profile.biometricCredId = bufToB64(cred.rawId);
        persistState();
        showToast('Sidik jari / wajah berhasil diaktifkan!');
        return true;
      }
    } catch (_) {
      showToast('Verifikasi biometrik dibatalkan atau tidak tersedia di perangkat ini.', true);
    }
    return false;
  }

  async function authenticateBiometric() {
    if (!isWebAuthnReady()) {
      showToast('Sidik jari / wajah aktif di HTTPS (GitHub Pages). Gunakan PIN 12345 untuk preview ini.');
      return;
    }
    if (!state.profile.biometricCredId) {
      showToast('Aktifkan Kunci Biometrik dahulu di Pengaturan, atau masuk dengan PIN.');
      return;
    }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ type: 'public-key', id: b64ToBuf(state.profile.biometricCredId) }],
          userVerification: 'required',
          timeout: 45000
        }
      });
      if (assertion) {
        $('#pinOverlay').classList.remove('active');
        pinBuffer = '';
        renderPinDots();
        showToast('Verifikasi biometrik berhasil!');
      }
    } catch (_) {
      showToast('Verifikasi biometrik gagal atau dibatalkan. Gunakan PIN.', true);
    }
  }

  function setupPWABanner() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const banner = $('#pwaInstallBanner');
    if (!banner || isStandalone) return;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      banner.style.display = 'flex';
      $('#pwaInstallDesc').textContent = 'Pasang Uwang di layar utama HP/PC tanpa file .APK!';
      $('#btnInstallPWA').style.display = 'inline-flex';
    });
    if (isIOS) {
      banner.style.display = 'flex';
      $('#pwaInstallDesc').innerHTML = 'Pengguna Safari iOS: Ketuk ikon <strong>Bagikan</strong> lalu pilih <strong>"Tambah ke Layar Utama"</strong>.';
      $('#btnInstallPWA').style.display = 'none';
    } else {
      banner.style.display = 'flex';
    }
  }

  let scrollRaf = 0;
  function updateThemeAndScroll() {
    if (state && state.profile) {
      document.body.classList.toggle('dark-notebook', Boolean(state.profile.darkMode));
    }
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const sy = window.scrollY || window.pageYOffset || 0;
      // 01. Parallax: background notebook lines glide at 0.35x speed
      document.body.style.backgroundPosition = `0 0, 0 ${Math.round(-sy * 0.35)}px`;
      // 02. Pinned header shadow state
      const hdr = $('header');
      if (hdr) {
        hdr.classList.add('uwang-pinned-header');
        hdr.classList.toggle('is-scrolled', sy > 12);
      }
      // Custom Crab Claw Scrollbar
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.min(1, Math.max(0, sy / docH)) : 0;
      const track = $('.crab-scroll-track');
      const thumb = $('.crab-scroll-thumb');
      if (track && thumb) {
        const maxTop = Math.max(0, track.clientHeight - 46);
        thumb.style.top = `${pct * maxTop}px`;
      }
      const topBtn = $('#btnScrollTop');
      if (topBtn) topBtn.classList.toggle('visible', sy > 240);
    });
  }

  function observeScrollReveals() {
    const els = $$('.reveal-on-scroll');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.08 });
    els.forEach((el) => io.observe(el));
  }

  function renderNavChrome() {
    const mood = window.Uwang.Mascot.getOverallMood(state, currentYearMonth);
    if ($('#sidebarMascot')) $('#sidebarMascot').innerHTML = window.Uwang.Mascot.getKrabsSVG(mood, 96);
    if ($('#mobileMascot')) $('#mobileMascot').innerHTML = window.Uwang.Mascot.getKrabsSVG(mood, 48);
    if ($('#pinMascot')) $('#pinMascot').innerHTML = window.Uwang.Mascot.getKrabsSVG('happy', 76);

    const desktopItems = [
      ['beranda', 'home', 'Beranda'],
      ['dompet', 'wallet', 'Dompet'],
      ['anggaran', 'chart', 'Anggaran'],
      ['transaksi', 'transfer', 'Transaksi'],
      ['laporan', 'report', 'Laporan'],
      ['pengaturan', 'settings', 'Pengaturan']
    ];

    if ($('#desktopNav')) {
      $('#desktopNav').innerHTML = desktopItems.map(([id, iconName, label]) => {
        const isActive = currentTab === id;
        return `
          <button class="sidebar-nav-btn ${isActive ? 'active' : ''}" data-nav="${id}" >
            ${ic(iconName, 19)}
            <span>${label}</span>
          </button>
        `;
      }).join('');
    }

    if ($('#mobileFloatingNav')) {
      $('#mobileFloatingNav').innerHTML = `
        <button class="fnav-item ${currentTab === 'beranda' ? 'active' : ''}" data-nav="beranda">${ic('home', 20)}<span>Beranda</span></button>
        <button class="fnav-item ${currentTab === 'dompet' ? 'active' : ''}" data-nav="dompet">${ic('wallet', 20)}<span>Dompet</span></button>
        <button id="fabCatat" class="fnav-fab" aria-label="Catat Transaksi">${ic('plus', 24)}</button>
        <button class="fnav-item ${currentTab === 'transaksi' ? 'active' : ''}" data-nav="transaksi">${ic('transfer', 20)}<span>Transaksi</span></button>
        <button class="fnav-item ${currentTab === 'pengaturan' ? 'active' : ''}" data-nav="pengaturan">${ic('settings', 20)}<span>Akun</span></button>
      `;
    }
    if ($('#btnBiometricLogin')) {
      $('#btnBiometricLogin').innerHTML = `${ic('fingerprint', 19)}<span>Masuk dengan Sidik Jari / Wajah</span>`;
    }
    if ($('#btnPinGoogleLogin')) {
      $('#btnPinGoogleLogin').innerHTML = `${ic('googleG', 18)}<span>Masuk dengan Google (Cloud Backup)</span>`;
    }

    if ($('#headerGreeting')) $('#headerGreeting').textContent = `Halo, ${state.profile.name || 'Sobat Uwang'}!`;
    if ($('#headerDate')) {
      $('#headerDate').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
    }
    if ($('#headerSearchWrap')) {
      $('#headerSearchWrap').style.display = window.innerWidth >= 768 ? 'block' : 'none';
      $('#headerSearchIcon').innerHTML = ic('search', 15);
    }
    if ($('#btnHeaderBell')) $('#btnHeaderBell').innerHTML = ic('bell', 18);
    if ($('#pwaBannerIcon')) $('#pwaBannerIcon').innerHTML = window.Uwang.Mascot.getKrabsSVG('happy', 38);
    if ($('#crabScrollThumb')) $('#crabScrollThumb').innerHTML = ic('crabClaw', 18);

    const driveBtn = $('#driveBadge');
    if (driveBtn) {
      const conn = window.Uwang.DriveSync.isConnected();
      driveBtn.innerHTML = conn ? `${ic('cloud', 16)} Cloud Terhubung ✓` : `${ic('cloud', 16)} Masuk Google`;
      driveBtn.style.background = conn ? '#D8F3DC' : 'var(--stabilo)';
      driveBtn.style.color = '#1E1E24';
    }
  }

  function renderView() {
    renderNavChrome();
    const root = $('#appContent');
    if (!root) return;

    const fin = window.Uwang.Finance;
    const priv = state.profile.privacyMode;
    const totalAsset = fin.getTotalAsset(state);
    const summary = fin.getMonthlySummary(state, currentYearMonth);
    const payday = fin.getPaydayInfo(state, currentYearMonth);
    const mood = window.Uwang.Mascot.getOverallMood(state, currentYearMonth);

    if (currentTab === 'beranda') {
      const expenseCats = state.categories.filter((c) => c.type === 'expense');
      const totalSaved = state.goals.reduce((s, g) => s + (Number(g.saved) || 0), 0);

      root.innerHTML = `
        <div class="dashboard-grid">
          <!-- Total Aset Card matching reference -->
          <div class="sketch-card anim-stagger-pop" style="padding: 20px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
              <div>
                <div class="font-hand" style="font-size:1.1rem; color:var(--ink-muted);">Total Aset</div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-top:4px;">
                  <span class="stabilo-mark font-hand" style="font-size:2.2rem; font-weight:900;">${fin.formatRupiah(totalAsset, priv)}</span>
                  <span>${ic('sparkle', 20)}</span>
                  <button id="btnTogglePrivacy" class="sketch-btn" style="padding:4px 9px; min-height:34px;" title="Mode Privasi Saldo">
                    ${priv ? ic('eyeOff', 16) : ic('eye', 16)}
                  </button>
                </div>
              </div>
              <div class="margin-note" style="flex-direction:column; align-items:flex-end;">
                <span>hemat!</span>
                <span style="font-size:1.25rem; line-height:0.8;">↙</span>
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; font-size:0.9rem;">
              <span>${payday.daysLeft} hari lagi gajian</span>
              <button id="btnQuickPayday" class="sketch-btn" style="padding:2px 8px; min-height:28px; font-size:0.85rem;">tgl ${state.profile.paydayEndOfMonth ? 'Akhir' : state.profile.paydayDay}</button>
            </div>
            <div class="sketch-progress-track" style="margin-top:8px; height:14px;">
              <div class="sketch-progress-fill status-safe" style="width:${Math.min(100, Math.round(((30 - Math.min(30, payday.daysLeft)) / 30) * 100))}%;"></div>
            </div>

            <hr class="dashed-divider"/>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:0.92rem;">
              <span>Jatah Aman Harian: <strong class="stabilo-mark">${fin.formatRupiah(payday.safeDaily, priv)}</strong></span>
              <span>Saldo Tabungan: <strong class="font-hand" style="font-size:1.1rem;">${fin.formatRupiah(totalSaved, priv)}</strong></span>
            </div>
          </div>

          <!-- 4 Circular Quick Actions (Responsive 4-Column Grid) -->
          <div class="quick-action-grid">
            <div class="quick-action-item">
              <button id="btnCircleCatat" class="sketch-btn sketch-btn-primary quick-action-circle">${ic('plus', 22)}</button>
              <div class="font-hand quick-action-label">Catat</div>
            </div>
            <div class="quick-action-item">
              <button id="btnCircleTransfer" class="sketch-btn quick-action-circle">${ic('transfer', 20)}</button>
              <div class="font-hand quick-action-label">Pindah Akun</div>
            </div>
            <div class="quick-action-item">
              <button class="sketch-btn quick-action-circle" data-nav="anggaran">${ic('chart', 20)}</button>
              <div class="font-hand quick-action-label">Anggaran</div>
            </div>
            <div class="quick-action-item">
              <button class="sketch-btn quick-action-circle" data-nav="laporan">${ic('report', 20)}</button>
              <div class="font-hand quick-action-label">Laporan</div>
            </div>
          </div>

          <!-- Quick-Tap Favorit Strip -->
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <span class="font-hand" style="font-size:1rem; color:var(--ink-muted);">Quick-Tap:</span>
            ${state.favorites.map((fav) => `
              <button class="sketch-btn quick-fav-btn" data-fav-id="${fav.id}" style="min-height:34px; padding:4px 11px; font-size:0.9rem;">
                <span>${esc(fav.label)} (${fin.formatRupiah(fav.amount, priv)})</span>
              </button>
            `).join('')}
          </div>

          <!-- Kantong / Dompet Strip -->
          <div class="anim-stagger-pop">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="font-hand" style="font-size:1.3rem; font-weight:700;">Kantong / Dompet</span>
              <button class="sketch-btn" data-nav="dompet" style="min-height:32px; padding:3px 10px; font-size:0.88rem;">Atur</button>
            </div>
            <div class="wallet-strip-wrap">
              <button id="btnWalletLeft" class="scroll-arrow-btn" aria-label="Geser kiri">‹</button>
              <div id="walletStrip" class="wallet-strip">
                ${state.wallets.map((w) => `
                  <div class="wallet-chip" data-nav="dompet">
                    <div style="display:flex; align-items:center; gap:6px; font-size:0.86rem; color:var(--ink-muted); font-weight:700;">
                      ${window.Uwang.Icons.getWalletBadge(w.name)}
                      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(w.name)}</span>
                    </div>
                    <div class="font-hand" style="font-size:1.25rem; font-weight:900; margin-top:4px;">${fin.formatRupiah(w.balance, priv)}</div>
                  </div>
                `).join('')}
              </div>
              <button id="btnWalletRight" class="scroll-arrow-btn" aria-label="Geser kanan">›</button>
            </div>
          </div>

          <!-- Grafik Arus Kas (Dual-Line Trend + Bars, 100% Responsive) -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
              <span class="font-hand" style="font-size:1.25rem; font-weight:700;">Grafik Arus Kas</span>
              <div style="display:flex; gap:10px; font-size:0.78rem; font-weight:700;">
                <span style="color:#2A9D8F;">● Pemasukan</span>
                <span style="color:#E63946;">● Pengeluaran</span>
                <span style="color:#3A86FF;">● Saving</span>
              </div>
            </div>
            ${(() => {
              const pts = [];
              const baseD = new Date(currentYearMonth + '-01');
              for (let i = 5; i >= 0; i--) {
                const d = new Date(baseD.getFullYear(), baseD.getMonth() - i, 1);
                const ym = d.toISOString().slice(0, 7);
                const s = fin.getMonthlySummary(state, ym);
                pts.push({ label: MONTHS_ID[d.getMonth()], inc: s.income, exp: s.expense, sav: s.saving });
              }
              const maxV = Math.max(100000, ...pts.map((p) => Math.max(p.inc, p.exp, p.sav)));
              const W = 420, H = 135, padL = 16, padR = 16, padT = 14, padB = 26;
              const plotW = W - padL - padR, plotH = H - padT - padB;
              const xy = (idx, val) => {
                const x = padL + (idx / 5) * plotW;
                const y = padT + plotH - (val / maxV) * plotH;
                return [Math.round(x), Math.round(y)];
              };
              const poly = (key) => pts.map((p, i) => xy(i, p[key]).join(',')).join(' ');
              return `
                <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; overflow:visible;">
                  <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--line-color)" stroke-dasharray="4 4"/>
                  <line x1="${padL}" y1="${padT + plotH / 2}" x2="${W - padR}" y2="${padT + plotH / 2}" stroke="var(--line-color)" stroke-dasharray="4 4"/>
                  <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--ink)" stroke-width="2"/>
                  ${pts.map((p, i) => {
                    const [x, yInc] = xy(i, p.inc);
                    const [, yExp] = xy(i, p.exp);
                    return `
                      <rect x="${x - 10}" y="${yInc}" width="8" height="${Math.max(2, padT + plotH - yInc)}" rx="2" fill="rgba(42,157,143,0.28)" stroke="#2A9D8F" stroke-width="1.2"/>
                      <rect x="${x + 2}" y="${yExp}" width="8" height="${Math.max(2, padT + plotH - yExp)}" rx="2" fill="rgba(230,57,70,0.25)" stroke="#E63946" stroke-width="1.2"/>
                      <text x="${x}" y="${H - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink-muted)">${p.label}</text>
                    `;
                  }).join('')}
                  <polyline fill="none" stroke="#2A9D8F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${poly('inc')}"/>
                  <polyline fill="none" stroke="#E63946" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${poly('exp')}"/>
                  <polyline fill="none" stroke="#3A86FF" stroke-width="2.2" stroke-dasharray="4 3" stroke-linecap="round" points="${poly('sav')}"/>
                  ${pts.map((p, i) => {
                    const [xi, yi] = xy(i, p.inc);
                    const [xe, ye] = xy(i, p.exp);
                    return `<circle cx="${xi}" cy="${yi}" r="3.5" fill="#2A9D8F" stroke="var(--paper)" stroke-width="1.5"/><circle cx="${xe}" cy="${ye}" r="3.5" fill="#E63946" stroke="var(--paper)" stroke-width="1.5"/>`;
                  }).join('')}
                </svg>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; margin-top:8px; text-align:center; font-size:0.82rem;">
                  <div><div style="color:var(--ink-muted);">Pemasukan</div><strong style="color:#2A9D8F;">${fin.formatRupiah(summary.income, priv)}</strong></div>
                  <div><div style="color:var(--ink-muted);">Pengeluaran</div><strong style="color:#E63946;">${fin.formatRupiah(summary.expense, priv)}</strong></div>
                  <div><div style="color:var(--ink-muted);">Saving</div><strong style="color:#3A86FF;">${fin.formatRupiah(summary.saving, priv)}</strong></div>
                </div>
              `;
            })()}
          </div>

          <!-- 2-Column Grid matching Desktop Reference -->
          <div class="dashboard-grid dashboard-grid-2 reveal-on-scroll">
            <div class="sketch-card" style="padding:18px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span class="font-hand" style="font-size:1.25rem; font-weight:700;">Batas Anggaran Bulanan</span>
                <button class="sketch-btn" data-nav="anggaran" style="min-height:30px; padding:3px 10px; font-size:0.85rem;">Detail</button>
              </div>
              ${expenseCats.slice(0, 4).map((cat) => {
                const spent = summary.byCategory[cat.id] || 0;
                const st = fin.getBudgetStatus(spent, cat.limit);
                return `
                  <div style="margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
                      <strong>${esc(cat.name)}</strong>
                      <span>${fin.formatRupiah(spent, priv)} / ${fin.formatRupiah(cat.limit, priv)}</span>
                    </div>
                    <div class="sketch-progress-track">
                      <div class="sketch-progress-fill ${st.cls}" style="width:${Math.min(100, st.pct)}%;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <div class="sketch-card" style="padding:18px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span class="font-hand" style="font-size:1.25rem; font-weight:700;">Riwayat Transaksi</span>
                <button class="sketch-btn" data-nav="transaksi" style="min-height:30px; padding:3px 10px; font-size:0.85rem;">Semua</button>
              </div>
              ${summary.list.length === 0 ? `<div class="sketch-skeleton"></div><p class="font-hand" style="margin-top:8px;">Belum ada catatan bulan ini.</p>` : ''}
              ${summary.list.slice(0, 5).map((tx) => renderTxRow(tx, true)).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (currentTab === 'dompet') {
      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div>
              <h2 class="font-hand" style="margin:0; font-size:1.6rem;">Manajemen Multi-Dompet</h2>
              <p style="margin:4px 0 0; font-size:0.9rem; color:var(--ink-muted);">Total Aset: <strong class="stabilo-mark">${fin.formatRupiah(totalAsset, priv)}</strong></p>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button id="btnAddWallet" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Tambah Dompet</button>
              <button id="btnOpenTransferDompet" class="sketch-btn">${ic('transfer', 17)} Pindah Akun</button>
            </div>
          </div>

          <div class="dashboard-grid dashboard-grid-2">
            ${state.wallets.map((w, i) => `
              <div class="sketch-card anim-stagger-pop" style="padding:18px; animation-delay:${i * 0.04}s;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <div style="font-size:1.15rem; font-weight:700; display:flex; align-items:center; gap:8px;">${window.Uwang.Icons.getWalletBadge(w.name, 26)} ${esc(w.name)}</div>
                  <div style="display:flex; gap:6px;">
                    <button class="sketch-btn edit-wallet-btn" data-wid="${w.id}" style="min-height:34px; padding:4px 9px;">${ic('edit', 15)}</button>
                    ${state.wallets.length > 1 ? `<button class="sketch-btn sketch-btn-danger del-wallet-btn" data-wid="${w.id}" style="min-height:34px; padding:4px 9px;">${ic('trash', 15)}</button>` : ''}
                  </div>
                </div>
                <div class="font-hand stabilo-mark" style="font-size:1.7rem; font-weight:900; margin-top:10px;">${fin.formatRupiah(w.balance, priv)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (currentTab === 'anggaran') {
      const expenseCats = state.categories.filter((c) => c.type === 'expense');
      const moodLabel = mood === 'happy' ? 'Aman! Anggaran Terkendali' : mood === 'worried' ? 'Waspada! Mulai Hemat' : 'Overbudget! Rem Pengeluaran';

      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
            <div class="mascot-tap-target" style="cursor:pointer;">${window.Uwang.Mascot.getKrabsSVG(mood, 82)}</div>
            <div style="flex:1; min-width:220px;">
              <h2 class="font-hand" style="margin:0; font-size:1.5rem;">Batas Anggaran & Celengan Impian</h2>
              <p style="margin:4px 0 0; font-weight:700;">Status Bulan Ini: <span class="stabilo-mark">${moodLabel}</span></p>
              <p style="margin:4px 0 0; font-size:0.85rem; color:var(--ink-muted);">Geser slider batas anggaran atau ketuk Tuan Krabs untuk nasihat hemat.</p>
            </div>
          </div>

          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <h3 class="font-hand" style="margin:0 0 12px; font-size:1.3rem;">Batas Anggaran Kategori (${currentYearMonth})</h3>
            ${expenseCats.map((cat) => {
              const spent = summary.byCategory[cat.id] || 0;
              const st = fin.getBudgetStatus(spent, cat.limit);
              return `
                <div style="margin-bottom:18px; padding-bottom:12px; border-bottom:1.5px dashed var(--line-color);">
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <span><strong>${esc(cat.name)}</strong> <span style="font-size:0.82rem; padding:2px 8px; border:1.5px solid var(--ink); border-radius:99px;">${st.label} (${st.pct}%)</span></span>
                    ${st.pct >= 100 ? `<span class="badge-max-anime">MAX!</span>` : ''}
                    <span class="font-hand" style="font-size:1.05rem;">${fin.formatRupiah(spent, priv)} / <strong>${fin.formatRupiah(cat.limit, priv)}</strong></span>
                  </div>
                  <div class="sketch-progress-track" style="margin-bottom:8px;">
                    <div class="sketch-progress-fill ${st.cls}" style="width:${Math.min(100, st.pct)}%;"></div>
                  </div>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:0.8rem; color:var(--ink-muted);">Atur Batas:</span>
                    <input type="range" class="budget-slider" data-cid="${cat.id}" min="100000" max="5000000" step="100000" value="${cat.limit || 500000}" style="flex:1; accent-color:var(--krabs-red);"/>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="sketch-card reveal-on-scroll" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
              <h3 class="font-hand" style="margin:0; font-size:1.35rem;">Celengan Impian (Saving Goals)</h3>
              <button id="btnAddGoal" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Target Baru</button>
            </div>
            <div class="dashboard-grid dashboard-grid-2">
              ${state.goals.map((g) => {
                const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
                return `
                  <div class="sketch-card" style="padding:14px; background:var(--paper-elevated);">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <strong>${esc(g.name)}</strong>
                      <span class="font-hand" style="font-weight:900;">${pct}%</span>
                    </div>
                    <div style="font-size:0.88rem; margin:6px 0;">${fin.formatRupiah(g.saved, priv)} / ${fin.formatRupiah(g.target, priv)}</div>
                    <div class="sketch-progress-track" style="margin-bottom:10px;">
                      <div class="sketch-progress-fill status-safe" style="width:${pct}%;"></div>
                    </div>
                    <div style="display:flex; gap:8px;">
                      <button class="sketch-btn sketch-btn-safe add-saving-goal-btn" data-gid="${g.id}" style="min-height:34px; padding:4px 10px; font-size:0.85rem;">${ic('plus', 15)} Nabung</button>
                      <button class="sketch-btn sketch-btn-danger del-goal-btn" data-gid="${g.id}" style="min-height:34px; padding:4px 9px;">${ic('trash', 15)}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (currentTab === 'transaksi') {
      const [yr, mo] = currentYearMonth.split('-').map(Number);
      const filtered = summary.list.filter((tx) => {
        if (txFilter !== 'all' && tx.type !== txFilter) return false;
        if (txSearch && !(tx.note || '').toLowerCase().includes(txSearch.toLowerCase())) return false;
        return true;
      });

      root.innerHTML = `
        <div class="dashboard-grid anim-paper-slide">
          <div class="sketch-card" style="padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <button id="btnPrevMonth" class="scroll-arrow-btn">‹</button>
                <span class="font-hand stabilo-mark" style="font-size:1.35rem; font-weight:900;">${MONTHS_ID[mo - 1]} ${yr}</span>
                <button id="btnNextMonth" class="scroll-arrow-btn">›</button>
              </div>
              <button id="btnOpenCatatTx" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Catat Transaksi</button>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              ${[['all', 'Semua'], ['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['saving', 'Saving'], ['transfer', 'Pindah Akun']].map(([k, lbl]) => `
                <button class="sketch-btn tx-filter-btn ${txFilter === k ? 'sketch-btn-primary' : ''}" data-filter="${k}" style="min-height:34px; padding:4px 12px; font-size:0.9rem;">${lbl}</button>
              `).join('')}
            </div>
            <input id="txSearchInput" class="sketch-input" placeholder="Cari catatan transaksi..." value="${esc(txSearch)}"/>
          </div>

          <div class="sketch-card" style="padding:16px;">
            ${filtered.length === 0 ? `<p class="font-hand" style="text-align:center; padding:20px;">Tidak ada transaksi yang cocok di bulan ini.</p>` : ''}
            ${filtered.map((tx) => renderTxRow(tx, false)).join('')}
          </div>
        </div>
      `;
    } else if (currentTab === 'laporan') {
      const expenseCats = state.categories.filter((c) => c.type === 'expense');
      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div>
              <h2 class="font-hand" style="margin:0; font-size:1.5rem;">Laporan Bulanan (${currentYearMonth})</h2>
              <p style="margin:4px 0 0; font-size:0.9rem; color:var(--ink-muted);">Unduh laporan PDF A4 satu halaman atau struk HD PNG.</p>
            </div>
            <div class="no-print" style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="btnExportPDF" class="sketch-btn sketch-btn-primary">${ic('print', 17)} Cetak / PDF A4</button>
              <button id="btnExportPNG" class="sketch-btn">${ic('download', 17)} Struk HD PNG</button>
              <button id="btnExportJSON" class="sketch-btn">${ic('download', 17)} Backup JSON</button>
            </div>
          </div>

          <div class="dashboard-grid dashboard-grid-2">
            <div class="sketch-card" style="padding:18px;">
              <div class="font-hand" style="font-size:1.1rem; color:var(--ink-muted);">Arus Kas Bulan Ini</div>
              <div style="margin-top:10px; display:grid; gap:8px;">
                <div style="display:flex; justify-content:space-between;"><span>Pemasukan</span><strong style="color:var(--safe-green);">+${fin.formatRupiah(summary.income, priv)}</strong></div>
                <div style="display:flex; justify-content:space-between;"><span>Pengeluaran</span><strong style="color:var(--krabs-red);">-${fin.formatRupiah(summary.expense, priv)}</strong></div>
                <div style="display:flex; justify-content:space-between;"><span>Saving / Tabungan</span><strong style="color:#3A86FF;">${fin.formatRupiah(summary.saving, priv)}</strong></div>
                <hr class="dashed-divider"/>
                <div style="display:flex; justify-content:space-between; font-size:1.1rem;"><strong>Selisih Bersih</strong><strong class="stabilo-mark">${fin.formatRupiah(summary.income - summary.expense, priv)}</strong></div>
              </div>
            </div>

            <div class="sketch-card" style="padding:18px;">
              <div class="font-hand" style="font-size:1.1rem; color:var(--ink-muted); margin-bottom:10px;">Porsi Pengeluaran per Kategori</div>
              ${expenseCats.map((c) => {
                const amt = summary.byCategory[c.id] || 0;
                const pct = summary.expense > 0 ? Math.round((amt / summary.expense) * 100) : 0;
                return `
                  <div style="margin-bottom:8px;">
                    <div style="display:flex; justify-content:space-between; font-size:0.88rem;">
                      <span>${esc(c.name)} (${pct}%)</span>
                      <strong>${fin.formatRupiah(amt, priv)}</strong>
                    </div>
                    <div class="sketch-progress-track" style="height:12px;">
                      <div class="sketch-progress-fill status-safe" style="width:${pct}%;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="sketch-card" style="padding:18px;">
            <div class="font-hand" style="font-size:1.15rem; color:var(--ink-muted); margin-bottom:10px;">Rincian Saldo Dompet (Total: ${fin.formatRupiah(totalAsset, priv)})</div>
            <div class="dashboard-grid dashboard-grid-2" style="gap:10px;">
              ${state.wallets.map((w) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1.5px dashed var(--line-color); border-radius:10px;">
                  <div style="display:flex; align-items:center; gap:8px; font-weight:700;">
                    ${window.Uwang.Icons.getWalletBadge(w.name, 24)}
                    <span>${esc(w.name)}</span>
                  </div>
                  <strong class="font-hand" style="font-size:1.15rem;">${fin.formatRupiah(w.balance, priv)}</strong>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (currentTab === 'pengaturan') {
      const driveConn = window.Uwang.DriveSync.isConnected();
      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
              <h2 class="font-hand" style="margin:0; font-size:1.5rem;">Akun Google &amp; Pengaturan</h2>
              <button id="btnBackHome" class="sketch-btn" style="min-height:36px; padding:6px 12px; font-size:0.92rem;">${ic('arrowLeft', 16)} Kembali ke Beranda</button>
            </div>

            <div style="display:grid; gap:14px;">
              <!-- Per-User Google Account Sign-In -->
              <div class="sketch-card" style="padding:14px; background:var(--paper-elevated);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                  <div>
                    <strong style="display:flex; align-items:center; gap:6px;">${ic('cloud', 18)} Firebase Cloud Backup (<code>uwangapp</code>)</strong>
                    <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:2px;">
                      ${driveConn
                        ? `Terhubung sebagai <strong>${esc(state.profile.email || state.profile.name)}</strong> • Cadangan otomatis aktif`
                        : 'Masuk dengan akun Google Anda agar setiap perubahan otomatis dicadangkan ke cloud.'}
                    </div>
                  </div>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${driveConn
                      ? `<button id="btnDriveSyncNow" class="sketch-btn sketch-btn-safe">Sinkronkan Sekarang</button><button id="btnDriveSignOut" class="sketch-btn sketch-btn-danger">Keluar Google</button>`
                      : `<button id="btnDriveSignIn" class="sketch-btn sketch-btn-primary">Masuk dengan Google</button>`
                    }
                  </div>
                </div>

              </div>

              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <strong>Mode Dark Notebook</strong>
                  <div style="font-size:0.82rem; color:var(--ink-muted);">Ubah tema kertas krem menjadi buku tulis gelap</div>
                </div>
                <label class="sketch-switch" id="switchDarkWrap">
                  <input type="checkbox" id="chkDarkMode" ${state.profile.darkMode ? 'checked' : ''}/>
                  <span class="sketch-slider"><span class="sketch-knob"></span></span>
                </label>
              </div>

              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <strong>Kunci Layar PIN (5 Digit)</strong>
                  <div style="font-size:0.82rem; color:var(--ink-muted);">PIN terenkripsi (SHA-256). Default awal: <code>12345</code></div>
                </div>
                <label class="sketch-switch">
                  <input type="checkbox" id="chkPinEnabled" ${state.profile.pinEnabled ? 'checked' : ''}/>
                  <span class="sketch-slider"><span class="sketch-knob"></span></span>
                </label>
              </div>

              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <strong style="display:flex; align-items:center; gap:6px;">${ic('fingerprint', 16)} Kunci Biometrik (Sidik Jari / Wajah)</strong>
                  <div style="font-size:0.82rem; color:var(--ink-muted);">Verifikasi cepat perangkat via WebAuthn (HTTPS)</div>
                </div>
                <label class="sketch-switch">
                  <input type="checkbox" id="chkBiometricEnabled" ${state.profile.biometricEnabled ? 'checked' : ''}/>
                  <span class="sketch-slider"><span class="sketch-knob"></span></span>
                </label>
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <input id="inpNewPin" class="sketch-input" style="max-width:180px;" maxlength="5" inputmode="numeric" placeholder="PIN baru (5 digit)"/>
                <button id="btnSavePin" class="sketch-btn sketch-btn-primary">Simpan PIN</button>
              </div>

              <hr class="dashed-divider"/>

              <div>
                <strong>Nama Pemilik Buku</strong>
                <div style="display:flex; gap:8px; margin-top:6px;">
                  <input id="inpProfileName" class="sketch-input" value="${esc(state.profile.name || '')}" placeholder="Nama kamu"/>
                  <button id="btnSaveProfile" class="sketch-btn">Simpan</button>
                </div>
              </div>

              <div>
                <strong>Siklus Tanggal Gajian</strong>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:6px;">
                  <input id="inpPaydayDay" type="number" min="1" max="31" class="sketch-input" style="max-width:110px;" value="${state.profile.paydayDay || 25}" ${state.profile.paydayEndOfMonth ? 'disabled' : ''}/>
                  <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;">
                    <input type="checkbox" id="chkPaydayEOM" ${state.profile.paydayEndOfMonth ? 'checked' : ''}/> Akhir Bulan
                  </label>
                  <button id="btnSavePayday" class="sketch-btn">Terapkan</button>
                </div>
              </div>

              <hr class="dashed-divider"/>

              <div>
                <strong>Tambah Kategori Kustom</strong>
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
                  <input id="inpNewCatName" class="sketch-input" style="flex:1; min-width:150px;" placeholder="Nama kategori (mis. Kopi)"/>
                  <select id="selNewCatType" class="sketch-input" style="max-width:150px;">
                    <option value="expense">Pengeluaran</option>
                    <option value="income">Pemasukan</option>
                    <option value="saving">Saving</option>
                  </select>
                  <button id="btnAddCat" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Tambah</button>
                </div>
              </div>

              <hr class="dashed-divider"/>

              <div style="display:flex; gap:10px; flex-wrap:wrap;">
                <button id="btnExportJSONSettings" class="sketch-btn">${ic('download', 17)} Export JSON</button>
                <label class="sketch-btn" style="cursor:pointer;">
                  ${ic('upload', 17)} Import JSON
                  <input type="file" id="inpImportJSON" accept=".json" style="display:none;"/>
                </label>
              </div>

              <hr class="dashed-divider"/>
              <div style="text-align:center; font-size:0.84rem; color:var(--ink-muted);">
                <strong>Uwang v1.0.0</strong> &bull; &copy; 2026 Uwang &mdash; Buku Catatan Keuangan Pribadi
              </div>
            </div>
          </div>
        </div>
      `;
    }

    attachViewListeners();
    observeScrollReveals();
  }

  function renderTxRow(tx, compact) {
    const fin = window.Uwang.Finance;
    const priv = state.profile.privacyMode;
    const w = state.wallets.find((x) => x.id === tx.walletId);
    const toW = state.wallets.find((x) => x.id === tx.toWalletId);
    const cat = state.categories.find((x) => x.id === tx.categoryId);

    let title = tx.note || (cat ? cat.name : 'Transaksi');
    let sub = `${tx.date} • ${w ? esc(w.name) : ''}`;
    let amtTxt = fin.formatRupiah(tx.amount, priv);
    let amtColor = 'var(--ink)';
    let rowIcon = w && window.Uwang.Icons.getWalletBadge ? window.Uwang.Icons.getWalletBadge(w.name, 24) : ic(tx.type === 'transfer' ? 'transfer' : tx.type === 'income' ? 'plus' : 'wallet', 18);

    if (tx.type === 'income') {
      amtTxt = `+${amtTxt}`;
      amtColor = 'var(--safe-green)';
    } else if (tx.type === 'expense') {
      amtTxt = `-${amtTxt}`;
      amtColor = 'var(--krabs-red)';
    } else if (tx.type === 'transfer') {
      title = tx.note || 'Pindah Akun';
      sub = `${tx.date} • ${w ? esc(w.name) : '?'} → ${toW ? esc(toW.name) : '?'}`;
      amtColor = '#3A86FF';
    } else if (tx.type === 'saving') {
      amtColor = '#3A86FF';
    }

    return `
      <div class="tx-row" data-txid="${tx.id}" style="display:flex; justify-content:space-between; align-items:center; padding:9px 4px; border-bottom:1.5px dashed var(--line-color); gap:10px;">
        <div style="min-width:0; display:flex; align-items:center; gap:9px;">
          <span style="display:inline-flex;align-items:center;flex-shrink:0;">${rowIcon}</span>
          <div style="min-width:0;">
            <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${title}</div>
            <div style="font-size:0.8rem; color:var(--ink-muted);">${sub}</div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          <span class="font-hand" style="font-size:1.1rem; font-weight:900; color:${amtColor};">${amtTxt}</span>
          ${!compact ? `<button class="sketch-btn sketch-btn-danger del-tx-btn" data-txid="${tx.id}" style="min-height:30px; padding:3px 8px; font-size:0.8rem;">✕</button>` : ''}
        </div>
      </div>
    `;
  }

  function openCatatModal(defaultType = 'expense') {
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    const cats = (type) => state.categories.filter((c) => c.type === type);

    function renderForm(type) {
      const catList = cats(type);
      body.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 class="font-hand" style="margin:0; font-size:1.45rem;">Catat Keuangan</h3>
          <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
          ${[['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['saving', 'Saving'], ['transfer', 'Pindah Akun']].map(([t, l]) => `
            <button type="button" class="sketch-btn modal-type-btn ${type === t ? 'sketch-btn-primary' : ''}" data-mtype="${t}" style="min-height:36px; padding:5px 11px; font-size:0.9rem;">${l}</button>
          `).join('')}
        </div>
        <form id="txForm" style="display:grid; gap:10px;">
          <div>
            <label style="font-size:0.85rem; font-weight:700;">Nominal (Kalkulator Mini: +, -, *, /)</label>
            <div style="display:flex; gap:6px; margin-top:4px;">
              <input id="inpTxAmount" class="sketch-input" placeholder="cth: 25000+15000" required/>
              <button type="button" id="btnEvalCalc" class="sketch-btn" style="padding:6px 12px;">=</button>
            </div>
            <div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap;">
              ${['+', '-', '*', '/', '000'].map((op) => `<button type="button" class="sketch-btn calc-op-btn" data-op="${op}" style="min-height:32px; padding:3px 10px; font-size:0.9rem;">${op}</button>`).join('')}
            </div>
          </div>

          <div>
            <label style="font-size:0.85rem; font-weight:700;">${type === 'transfer' ? 'Dari Dompet Asal' : 'Dompet'}</label>
            <select id="selTxWallet" class="sketch-input">
              ${state.wallets.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}
            </select>
          </div>

          ${type === 'transfer' ? `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Ke Dompet Tujuan</label>
              <select id="selTxToWallet" class="sketch-input">
                ${state.wallets.map((w, i) => `<option value="${w.id}" ${i === 1 ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
              </select>
            </div>
          ` : `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Kategori</label>
              <select id="selTxCat" class="sketch-input">
                ${catList.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
              </select>
            </div>
          `}

          ${type === 'saving' && state.goals.length > 0 ? `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Target Celengan Impian</label>
              <select id="selTxGoal" class="sketch-input">
                <option value="">-- Umum (Saldo) --</option>
                ${state.goals.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          <div>
            <label style="font-size:0.85rem; font-weight:700;">Tanggal & Catatan</label>
            <div style="display:flex; gap:8px;">
              <input id="inpTxDate" type="date" class="sketch-input" style="max-width:155px;" value="${new Date().toISOString().slice(0, 10)}"/>
              <input id="inpTxNote" class="sketch-input" placeholder="Catatan singkat..."/>
            </div>
          </div>

          <button type="submit" id="btnSubmitTx" class="sketch-btn sketch-btn-primary" style="margin-top:6px;">Simpan Catatan</button>
        </form>
      `;


      $$('.modal-type-btn').forEach((b) => { b.onclick = () => renderForm(b.getAttribute('data-mtype')); });
      $$('.calc-op-btn').forEach((b) => {
        b.onclick = () => {
          const inp = $('#inpTxAmount');
          inp.value += b.getAttribute('data-op');
          inp.focus();
        };
      });
      $('#btnEvalCalc').onclick = () => {
        const inp = $('#inpTxAmount');
        inp.value = window.Uwang.Finance.evalMiniCalc(inp.value);
      };
      $('#txForm').onsubmit = (e) => {
        e.preventDefault();
        const amt = window.Uwang.Finance.evalMiniCalc($('#inpTxAmount').value);
        if (amt <= 0) {
          showToast('Nominal harus lebih dari 0!', true);
          return;
        }
        const txData = {
          type,
          amount: amt,
          walletId: $('#selTxWallet').value,
          toWalletId: type === 'transfer' ? $('#selTxToWallet').value : '',
          categoryId: type !== 'transfer' ? $('#selTxCat').value : '',
          goalId: type === 'saving' && $('#selTxGoal') ? $('#selTxGoal').value : '',
          date: $('#inpTxDate').value,
          note: $('#inpTxNote').value.trim()
        };
        const res = window.Uwang.Finance.applyTransaction(state, txData);
        if (!res) {
          showToast('Pastikan dompet asal & tujuan berbeda!', true);
          return;
        }
        triggerPrimarySlashFX($('#btnSubmitTx'), type === 'transfer' ? 'シュッ! Pindah!' : 'ズバッ! Tercatat!');
        if (type === 'income') triggerCoinBurst(true);
        else if (type === 'expense' && amt >= 200000) triggerCoinBurst(false);

        persistState();
        modal.classList.remove('open');
        showToast('Catatan tersimpan!', true);
        renderView();
      };
    }

    modal.classList.add('open');
    renderForm(defaultType);
  }

  function openWalletModal(editId = null) {
    const existing = editId ? state.wallets.find((w) => w.id === editId) : null;
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 class="font-hand" style="margin:0; font-size:1.4rem;">${existing ? 'Edit Dompet' : 'Tambah Dompet Baru'}</h3>
        <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
      </div>
      <form id="walletForm" style="display:grid; gap:10px;">
        <input id="inpWName" class="sketch-input" placeholder="Nama Dompet (mis. Dana, OVO)" value="${existing ? esc(existing.name) : ''}" required/>
        <input id="inpWBal" type="number" class="sketch-input" placeholder="Saldo Awal" value="${existing ? existing.balance : 0}" required/>
        <button type="submit" class="sketch-btn sketch-btn-primary">Simpan Dompet</button>
      </form>
    `;
    modal.classList.add('open');

    $('#walletForm').onsubmit = (e) => {
      e.preventDefault();
      const name = $('#inpWName').value.trim();
      const balance = Number($('#inpWBal').value) || 0;
      if (existing) {
        existing.name = name;
        existing.balance = balance;
      } else {
        state.wallets.push({ id: `w_${Date.now()}`, name, icon: '', balance });
      }
      persistState();
      modal.classList.remove('open');
      showToast('Dompet diperbarui!');
      renderView();
    };
  }

  function openGoalModal() {
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 class="font-hand" style="margin:0; font-size:1.4rem;">Celengan Impian Baru</h3>
        <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
      </div>
      <form id="goalForm" style="display:grid; gap:10px;">
        <input id="inpGName" class="sketch-input" placeholder="Nama Impian (mis. Liburan Bali)" required/>
        <input id="inpGTarget" type="number" class="sketch-input" placeholder="Target Nominal (Rp)" required/>
        <button type="submit" class="sketch-btn sketch-btn-primary">Buat Celengan</button>
      </form>
    `;
    modal.classList.add('open');

    $('#goalForm').onsubmit = (e) => {
      e.preventDefault();
      state.goals.push({
        id: `g_${Date.now()}`,
        name: $('#inpGName').value.trim(),
        icon: '',
        target: Math.max(1000, Number($('#inpGTarget').value) || 1000000),
        saved: 0
      });
      persistState();
      modal.classList.remove('open');
      showToast('Celengan impian dibuat!');
      renderView();
    };
  }

  function attachViewListeners() {








    if ($('#btnTogglePrivacy')) {
      $('#btnTogglePrivacy').onclick = () => {
        state.profile.privacyMode = !state.profile.privacyMode;
        persistState();
        renderView();
      };
    }

    if ($('#btnQuickPayday')) {
      $('#btnQuickPayday').onclick = () => {
        currentTab = 'pengaturan';
        renderView();
      };
    }

    $$('.quick-fav-btn').forEach((btn) => {
      btn.onclick = () => {
        const fav = state.favorites.find((f) => f.id === btn.getAttribute('data-fav-id'));
        if (!fav) return;
        window.Uwang.Finance.applyTransaction(state, {
          type: fav.type,
          amount: fav.amount,
          categoryId: fav.categoryId,
          walletId: fav.walletId,
          note: `${esc(fav.label)} (Quick-Tap)`
        });
        triggerPrimarySlashFX(btn, 'ピタッ! 1-Tap!');
        persistState();
        showToast(`${esc(fav.label)} tercatat!`);
        renderView();
      };
    });

    if ($('#btnWalletLeft')) $('#btnWalletLeft').onclick = () => $('#walletStrip').scrollBy({ left: -180, behavior: 'smooth' });
    if ($('#btnWalletRight')) $('#btnWalletRight').onclick = () => $('#walletStrip').scrollBy({ left: 180, behavior: 'smooth' });
    if ($('#walletStrip')) {
      $('#walletStrip').addEventListener('wheel', (e) => {
        if (window.innerWidth >= 640 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          $('#walletStrip').scrollBy({ left: e.deltaY * 1.4, behavior: 'smooth' });
        }
      }, { passive: false });
    }

    if ($('#btnAddWallet')) $('#btnAddWallet').onclick = () => openWalletModal(null);
    $$('.edit-wallet-btn').forEach((b) => { b.onclick = () => openWalletModal(b.getAttribute('data-wid')); });
    $$('.del-wallet-btn').forEach((b) => {
      b.onclick = () => {
        const wid = b.getAttribute('data-wid');
        state.wallets = state.wallets.filter((w) => w.id !== wid);
        persistState();
        showToast('Dompet dihapus.');
        renderView();
      };
    });

    $$('.budget-slider').forEach((sl) => {
      sl.oninput = () => {
        const cid = sl.getAttribute('data-cid');
        const cat = state.categories.find((c) => c.id === cid);
        if (cat) cat.limit = Number(sl.value);
      };
      sl.onchange = () => { persistState(); renderView(); };
    });

    if ($('#btnAddGoal')) $('#btnAddGoal').onclick = () => openGoalModal();
    $$('.add-saving-goal-btn').forEach((b) => { b.onclick = () => openCatatModal('saving'); });
    $$('.del-goal-btn').forEach((b) => {
      b.onclick = () => {
        const gid = b.getAttribute('data-gid');
        state.goals = state.goals.filter((g) => g.id !== gid);
        persistState();
        renderView();
      };
    });

    $$('.mascot-tap-target').forEach((el) => {
      el.onclick = () => {
        const mood = window.Uwang.Mascot.getOverallMood(state, currentYearMonth);
        window.Uwang.Mascot.triggerKrabsReaction(el, mood);
      };
    });

    if ($('#btnPrevMonth')) {
      $('#btnPrevMonth').onclick = () => {
        const [y, m] = currentYearMonth.split('-').map(Number);
        const d = new Date(y, m - 2, 1);
        currentYearMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        renderView();
      };
    }
    if ($('#btnNextMonth')) {
      $('#btnNextMonth').onclick = () => {
        const [y, m] = currentYearMonth.split('-').map(Number);
        const d = new Date(y, m, 1);
        currentYearMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        renderView();
      };
    }
    $$('.tx-filter-btn').forEach((b) => {
      b.onclick = () => { txFilter = b.getAttribute('data-filter'); renderView(); };
    });
    if ($('#txSearchInput')) {
      $('#txSearchInput').oninput = (e) => { txSearch = e.target.value; renderView(); };
    }
    $$('.del-tx-btn').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-txid');
        const row = b.closest('.tx-row');
        if (row) row.classList.add('tx-deleting');
        setTimeout(() => {
          window.Uwang.Finance.deleteTransaction(state, id);
          persistState();
          showToast('Transaksi dicoret & dihapus');
          renderView();
        }, 320);
      };
    });

    if ($('#btnExportPDF')) $('#btnExportPDF').onclick = () => window.Uwang.Export.exportPDFReport();
    if ($('#btnExportPNG')) $('#btnExportPNG').onclick = () => {
      window.Uwang.Export.exportReceiptPNG(state, currentYearMonth);
      showToast('Struk HD PNG diunduh!');
    };
    if ($('#btnExportJSON')) $('#btnExportJSON').onclick = () => window.Uwang.Export.exportJSON(state);
    if ($('#btnExportJSONSettings')) $('#btnExportJSONSettings').onclick = () => window.Uwang.Export.exportJSON(state);

    if ($('#chkDarkMode')) {
      $('#chkDarkMode').onchange = (e) => {
        const wrap = $('#switchDarkWrap');
        if (wrap) {
          wrap.classList.add('smearing');
          setTimeout(() => wrap.classList.remove('smearing'), 200);
        }
        state.profile.darkMode = e.target.checked;
        persistState();
        updateThemeAndScroll();
      };
    }
    if ($('#chkPinEnabled')) {
      $('#chkPinEnabled').onchange = (e) => {
        state.profile.pinEnabled = e.target.checked;
        persistState();
        showToast(e.target.checked ? 'Kunci PIN aktif' : 'Kunci PIN dimatikan');
      };
    }

    if ($('#chkBiometricEnabled')) {
      $('#chkBiometricEnabled').onchange = async (e) => {
        if (e.target.checked) {
          const ok = await registerBiometric();
          if (!ok) e.target.checked = false;
        } else {
          state.profile.biometricEnabled = false;
          state.profile.biometricCredId = '';
          persistState();
          showToast('Kunci biometrik dimatikan');
        }
      };
    }
    if ($('#btnSavePin')) {
      $('#btnSavePin').onclick = async () => {
        const val = ($('#inpNewPin').value || '').trim();
        if (!/^\d{5}$/.test(val)) {
          showToast('PIN harus tepat 5 angka!', true);
          return;
        }
        state.profile.pinHash = await window.Uwang.DB.hashPin(val);
        delete state.profile.pinCode;
        persistState();
        $('#inpNewPin').value = '';
        showToast('PIN baru terenkripsi berhasil disimpan!');
      };
    }
    if ($('#btnSaveProfile')) {
      $('#btnSaveProfile').onclick = () => {
        state.profile.name = $('#inpProfileName').value.trim() || 'Sobat Uwang';
        persistState();
        showToast('Profil diperbarui!');
        renderView();
      };
    }
    if ($('#chkPaydayEOM')) {
      $('#chkPaydayEOM').onchange = (e) => { $('#inpPaydayDay').disabled = e.target.checked; };
    }
    if ($('#btnSavePayday')) {
      $('#btnSavePayday').onclick = () => {
        state.profile.paydayEndOfMonth = $('#chkPaydayEOM').checked;
        state.profile.paydayDay = Math.min(31, Math.max(1, Number($('#inpPaydayDay').value) || 25));
        persistState();
        showToast('Siklus gajian diperbarui!');
      };
    }

    if ($('#btnDriveSignIn')) $('#btnDriveSignIn').onclick = () => window.Uwang.DriveSync.signIn(state);
    if ($('#btnDriveSignOut')) $('#btnDriveSignOut').onclick = () => { window.Uwang.DriveSync.signOut(); renderView(); };
    if ($('#btnDriveSyncNow')) $('#btnDriveSyncNow').onclick = () => window.Uwang.DriveSync.syncWithDrive(state, true);

    if ($('#btnAddCat')) {
      $('#btnAddCat').onclick = () => {
        const name = $('#inpNewCatName').value.trim();
        const type = $('#selNewCatType').value;
        if (!name) return;
        state.categories.push({ id: `c_${Date.now()}`, name, type, icon: '', limit: type === 'expense' ? 500000 : 0 });
        persistState();
        showToast(`Kategori "${name}" ditambahkan!`);
        renderView();
      };
    }
    if ($('#inpImportJSON')) {
      $('#inpImportJSON').onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
          showToast('Ukuran file maksimal 2MB!', true);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (window.Uwang.DB.validateImportedState(parsed)) {
              state = parsed;
              persistState();
              showToast('Data JSON berhasil dipulihkan!');
              renderView();
            } else {
              showToast('Struktur JSON Uwang tidak valid!', true);
            }
          } catch (_) {
            showToast('File JSON tidak valid!', true);
          }
        };
        reader.readAsText(file);
      };
    }
  }

  async function init() {
    state = await window.Uwang.DB.loadState();
    window.Uwang.AppState = state;
    updateThemeAndScroll();

    if (state.profile.pinEnabled) $('#pinOverlay').classList.add('active');




    if ($('#btnScrollTop')) $('#btnScrollTop').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    if ($('#btnDismissPWA')) $('#btnDismissPWA').onclick = () => { $('#pwaInstallBanner').style.display = 'none'; };
    if ($('#btnInstallPWA')) {
      $('#btnInstallPWA').onclick = async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
          $('#pwaInstallBanner').style.display = 'none';
        } else {
          showToast('Buka menu browser lalu pilih "Install App / Tambah ke Layar Utama"');
        }
      };
    }
    if ($('#driveBadge')) {
      $('#driveBadge').onclick = () => {
        if (!window.Uwang.DriveSync.isConnected()) window.Uwang.DriveSync.signIn(state);
        else { currentTab = 'pengaturan'; renderView(); }
      };
    }
    if ($('#headerSearchInput')) {
      $('#headerSearchInput').onkeydown = (e) => {
        if (e.key === 'Enter') {
          txSearch = e.target.value;
          currentTab = 'transaksi';
          renderView();
        }
      };
    }
    if ($('#btnHeaderBell')) {
      $('#btnHeaderBell').onclick = () => {
        const payday = window.Uwang.Finance.getPaydayInfo(state, currentYearMonth);
        showToast(`${payday.daysLeft} hari lagi gajian! Jatah aman: ${window.Uwang.Finance.formatRupiah(payday.safeDaily, state.profile.privacyMode)}/hari`);
      };
    }

    window.Uwang.DriveSync.setStatusListener((status, label) => {
      showToast(label, status === 'need_client_id' || status === 'error');
      renderNavChrome();
      if (status === 'pulled') renderView();
    });
    window.Uwang.DriveSync.initGoogleAuth(state);

    window.addEventListener('scroll', updateThemeAndScroll, { passive: true });
    setupPWABanner();
    renderView();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }
  }


  // Global Event Delegation: guarantees every button stays clickable across re-renders
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;

    const pinKey = t.closest('.pin-key');
    if (pinKey) { handlePinKey(pinKey.getAttribute('data-key')); return; }

    const navBtn = t.closest('[data-nav]');
    if (navBtn) {
      currentTab = navBtn.getAttribute('data-nav');
      renderView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (t.closest('#fabCatat') || t.closest('#btnCircleCatat') || t.closest('#btnOpenCatatTx')) {
      openCatatModal('expense');
      return;
    }
    if (t.closest('#btnCircleTransfer') || t.closest('#btnOpenTransferDompet')) {
      openCatatModal('transfer');
      return;
    }
    if (t.closest('#btnBackHome')) {
      currentTab = 'beranda';
      renderView();
      return;
    }
    if (t.closest('#btnBiometricLogin')) {
      authenticateBiometric();
      return;
    }
    if (t.closest('#btnPinGoogleLogin')) {
      window.Uwang.DriveSync.signIn(state);
      return;
    }
    if (t.closest('#btnCloseModal')) {
      const m = $('#modalBackdrop');
      if (m) m.classList.remove('open');
      return;
    }
  });

  async function safeInit() {
    try {
      await init();
    } catch (err) {
      // Fallback: ensure PIN overlay is still interactive even if storage fails
  
      if ($('#pinOverlay')) $('#pinOverlay').classList.remove('active');
    }
  }
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', safeInit);
  } else {
    safeInit();
  }
})();
