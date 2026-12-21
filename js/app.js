(function () {
  window.Uwang = window.Uwang || {};

  const MONTHS_ID = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  let state = null;
  let currentTab = 'beranda';
  function getLocalYearMonth(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  let currentYearMonth = getLocalYearMonth();
  let dailyBackupsCache = [];
  let txFilter = 'all';
  let txSearch = '';
  let noteFilter = 'all';
  let noteSearch = '';
  let pinBuffer = '';
  let chartMode = '6m';
  let notifShownSession = false;
  let pinUnlockedThisSession = false;
  let sessionEntered = false;
  let justSignedInViaGoogle = false;
  let authCheckTimedOut = false;
  let previewUnlocked = false;
  let adminRequestsCache = [];
  let APP_VERSION = 'v1.1.29';
  window.Uwang = window.Uwang || {};
  window.Uwang.APP_VERSION = APP_VERSION;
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

  function openConfirmModal(title, message, confirmLabel, onConfirm) {
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    if (!modal || !body) { onConfirm(); return; }
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h3 class="font-hand" style="margin:0; font-size:1.4rem;">${esc(title)}</h3>
        <button type="button" id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
      </div>
      <p style="font-size:0.9rem; margin:0 0 14px; line-height:1.45;">${esc(message)}</p>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button type="button" id="btnConfirmCancel" class="sketch-btn">Batal</button>
        <button type="button" id="btnConfirmOk" class="sketch-btn sketch-btn-danger">${esc(confirmLabel || 'Ya, Lanjutkan')}</button>
      </div>
    `;
    $('#btnConfirmCancel').onclick = () => modal.classList.remove('active', 'open');
    $('#btnConfirmOk').onclick = async () => {
      modal.classList.remove('active', 'open');
      await onConfirm();
    };
    modal.classList.add('active');
  }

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


  const ID_MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const ID_MONTHS_SHORT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const ID_DOW = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];

  function formatDateIDShort(isoStr) {
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return 'Pilih Tanggal';
    const [y, m, d] = isoStr.split('-').map(Number);
    return `${d} ${ID_MONTHS_SHORT[m - 1] || ''} ${y}`;
  }

  function openSketchDatePicker({ value, onSelect }) {
    const existing = document.querySelector('.uwang-dp-backdrop');
    if (existing) existing.remove();

    const todayIso = getLocalDateStr();
    const initialIso = (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) ? value : todayIso;
    let [viewY, viewM] = initialIso.split('-').map(Number); // 1-12
    let selectedIso = initialIso;

    const backdrop = document.createElement('div');
    backdrop.className = 'uwang-dp-backdrop';
    backdrop.innerHTML = `<div class="uwang-dp-card" role="dialog" aria-label="Pilih Tanggal"></div>`;
    const card = backdrop.querySelector('.uwang-dp-card');

    function onDpKey(e) {
      if (e.key === 'Escape') close();
    }
    function close() {
      document.removeEventListener('keydown', onDpKey);
      backdrop.remove();
    }
    document.addEventListener('keydown', onDpKey);

    function toIso(y, m, d) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    function renderCal() {
      const firstDow = new Date(viewY, viewM - 1, 1).getDay();
      const daysInMonth = new Date(viewY, viewM, 0).getDate();
      const prevDays = new Date(viewY, viewM - 1, 0).getDate();
      const cells = [];

      for (let i = firstDow - 1; i >= 0; i--) {
        const d = prevDays - i;
        const pm = viewM === 1 ? 12 : viewM - 1;
        const py = viewM === 1 ? viewY - 1 : viewY;
        cells.push({ iso: toIso(py, pm, d), day: d, out: true });
      }
      for (let d = 1; d <= daysInMonth; d++) {
        cells.push({ iso: toIso(viewY, viewM, d), day: d, out: false });
      }
      while (cells.length % 7 !== 0) {
        const d = cells.length - (firstDow + daysInMonth) + 1;
        const nm = viewM === 12 ? 1 : viewM + 1;
        const ny = viewM === 12 ? viewY + 1 : viewY;
        cells.push({ iso: toIso(ny, nm, d), day: d, out: true });
      }

      card.innerHTML = `
        <div class="uwang-dp-head">
          <div class="uwang-dp-title font-hand">${ID_MONTHS[viewM - 1]} ${viewY}</div>
          <div class="uwang-dp-nav">
            <button type="button" class="uwang-dp-nav-btn" data-dp-nav="-1" aria-label="Bulan sebelumnya">&#8249;</button>
            <button type="button" class="uwang-dp-nav-btn" data-dp-nav="1" aria-label="Bulan berikutnya">&#8250;</button>
          </div>
        </div>
        <div class="uwang-dp-grid">
          ${ID_DOW.map((dw) => `<div class="uwang-dp-dow">${dw}</div>`).join('')}
          ${cells.map((c) => {
            const cls = [
              'uwang-dp-day',
              c.out ? 'is-out' : '',
              c.iso === todayIso ? 'is-today' : '',
              c.iso === selectedIso ? 'is-selected' : ''
            ].filter(Boolean).join(' ');
            return `<button type="button" class="${cls}" data-dp-iso="${c.iso}">${c.day}</button>`;
          }).join('')}
        </div>
        <div class="uwang-dp-foot">
          <button type="button" class="sketch-btn" data-dp-act="close" style="min-height:32px; padding:4px 12px; font-size:0.82rem;">Tutup</button>
          <button type="button" class="sketch-btn sketch-btn-primary" data-dp-act="today" style="min-height:32px; padding:4px 12px; font-size:0.82rem;">Hari Ini</button>
        </div>
      `;

      card.querySelectorAll('[data-dp-nav]').forEach((b) => {
        b.onclick = () => {
          const dir = Number(b.getAttribute('data-dp-nav'));
          viewM += dir;
          if (viewM < 1) { viewM = 12; viewY -= 1; }
          if (viewM > 12) { viewM = 1; viewY += 1; }
          renderCal();
        };
      });
      card.querySelectorAll('[data-dp-iso]').forEach((b) => {
        b.onclick = () => {
          const iso = b.getAttribute('data-dp-iso');
          selectedIso = iso;
          if (typeof onSelect === 'function') onSelect(iso);
          close();
        };
      });
      card.querySelector('[data-dp-act="close"]').onclick = close;
      card.querySelector('[data-dp-act="today"]').onclick = () => {
        if (typeof onSelect === 'function') onSelect(todayIso);
        close();
      };
    }

    backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
    document.body.appendChild(backdrop);
    renderCal();
  }

  function renderPinDots() {
    const dots = $$('#pinDots .pin-dot');
    dots.forEach((d, idx) => d.classList.toggle('filled', idx < pinBuffer.length));
  }

  async function handlePinKey(val) {
    const lockUntil = Number(localStorage.getItem('uwang_pin_lock_until') || 0);
    if (lockUntil > Date.now()) {
      const secLeft = Math.ceil((lockUntil - Date.now()) / 1000);
      showToast(`Terlalu banyak percobaan salah. Tunggu ${secLeft} detik.`, true);
      return;
    }
    if (val === 'clear') pinBuffer = '';
    else if (val === 'back') pinBuffer = pinBuffer.slice(0, -1);
    else if (pinBuffer.length < 6) pinBuffer += val;
    renderPinDots();
    if (pinBuffer.length === 6) {
      const ok = await window.Uwang.DB.verifyPin(pinBuffer, state.profile);
      if (ok) {
        try {
          localStorage.removeItem('uwang_pin_fail_count');
          localStorage.removeItem('uwang_pin_lock_until');
        } catch (_) {}
        pinUnlockedThisSession = true;
        sessionEntered = true;
        pinBuffer = '';
        renderPinDots();
        updateAuthOverlay();
        showToast('Buku catatan Uwang terbuka!');
      } else {
        let fails = 0;
        try {
          fails = Number(localStorage.getItem('uwang_pin_fail_count') || 0) + 1;
          localStorage.setItem('uwang_pin_fail_count', String(fails));
          if (fails >= 5) {
            localStorage.setItem('uwang_pin_lock_until', String(Date.now() + 30000));
            localStorage.setItem('uwang_pin_fail_count', '0');
          }
        } catch (_) {}
        const dotsWrap = $('#pinDots');
        if (dotsWrap) {
          dotsWrap.classList.remove('pin-dots-shake');
          void dotsWrap.offsetWidth;
          dotsWrap.classList.add('pin-dots-shake');
        }
        showToast(fails >= 5 ? '5× PIN salah! Coba lagi dalam 30 detik.' : 'PIN salah! Coba lagi atau gunakan Reset PIN.', true);
        pinBuffer = '';
        setTimeout(renderPinDots, 260);
      }
    }
  }

  function isOfficialHost() {
    const h = (window.location && window.location.hostname) || '';
    return h.endsWith('github.io') || h.endsWith('firebaseapp.com') || h.endsWith('web.app');
  }

  function updateAuthOverlay() {
    const overlay = $('#pinOverlay');
    const wBox = $('#authWelcomeBox');
    const pBox = $('#authPendingBox');
    const eBox = $('#authEnterBox');
    const pinBox = $('#authPinBox');
    if (!overlay || !wBox || !pBox || !pinBox) return;

    const ds = window.Uwang.DriveSync;
    const isConn = ds.isConnected();
    const accStatus = ds.getAccessStatus();
    const hasPin = Boolean(state && state.profile && state.profile.pinEnabled && state.profile.pinHash);
    let wasConnectedBefore = false;
    try { wasConnectedBefore = localStorage.getItem('uwang_google_connected') === '1'; } catch (_) {}

    if ($('#btnWelcomeGoogleLogin')) {
      $('#btnWelcomeGoogleLogin').innerHTML = `${ic('googleG', 18)}<span>Masuk dengan Google</span>`;
    }
    if ($('#btnPreviewBypass')) {
      $('#btnPreviewBypass').style.display = isOfficialHost() ? 'none' : 'flex';
    }
    if ($('#btnBiometricLogin')) {
      $('#btnBiometricLogin').style.display = (state && state.profile && state.profile.biometricEnabled) ? 'flex' : 'none';
    }

    // If user was already connected and Firebase is still restoring session on startup,
    // show clean Enter box ("Memuat sesi...") instead of flashing "Masuk dengan Google".
    if (!isConn && wasConnectedBefore && !authCheckTimedOut && window.firebase && ds.isAuthReady && !ds.isAuthReady()) {
      wBox.style.display = 'none';
      pBox.style.display = 'none';
      if (eBox) eBox.style.display = 'block';
      pinBox.style.display = 'none';
      if ($('#enterGreetingTitle')) $('#enterGreetingTitle').textContent = `Halo, ${(state && state.profile && state.profile.name) || 'Sobat Uwang'}!`;
      if ($('#enterUserInfo')) $('#enterUserInfo').textContent = 'Memeriksa sesi Google tersimpan...';
      if ($('#btnEnterApp')) $('#btnEnterApp').style.display = 'none';
      document.body.classList.add('uwang-locked');
      overlay.classList.add('active');
      return;
    }

    if (!isConn && (isOfficialHost() || !previewUnlocked)) {
      wBox.style.display = 'block';
      pBox.style.display = 'none';
      if (eBox) eBox.style.display = 'none';
      pinBox.style.display = 'none';
      document.body.classList.add('uwang-locked');
      overlay.classList.add('active');
      return;
    }

    if (isConn && accStatus !== 'approved') {
      wBox.style.display = 'none';
      pBox.style.display = 'block';
      if (eBox) eBox.style.display = 'none';
      pinBox.style.display = 'none';
      const u = ds.getCurrentUser();
      if ($('#pendingStatusTitle')) {
        $('#pendingStatusTitle').textContent = accStatus === 'rejected' ? 'Akses Dibatasi' : 'Menunggu Persetujuan Admin';
      }
      if ($('#pendingUserInfo')) {
        $('#pendingUserInfo').textContent = accStatus === 'rejected'
          ? `Akun ${u ? u.email : ''} belum aktif. Hubungi Admin melalui WhatsApp untuk aktivasi.`
          : `Akun ${u ? u.email : ''} tercatat. Ajukan konfirmasi ke WhatsApp Admin agar disetujui.`;
      }
      if ($('#btnRequestWhatsApp')) {
        $('#btnRequestWhatsApp').href = ds.getWhatsAppApprovalUrl();
      }
      document.body.classList.add('uwang-locked');
      overlay.classList.add('active');
      return;
    }

    if (hasPin && !pinUnlockedThisSession) {
      wBox.style.display = 'none';
      pBox.style.display = 'none';
      if (eBox) eBox.style.display = 'none';
      pinBox.style.display = 'block';
      const u = ds.getCurrentUser();
      if ($('#pinUserInfo')) {
        const em = (u && u.email) || (state && state.profile && state.profile.email) || '';
        $('#pinUserInfo').textContent = em ? `Akun: ${em}` : '';
      }
      document.body.classList.add('uwang-locked');
      overlay.classList.add('active');
      return;
    }

    // Connected & approved, and user has NOT enabled PIN/biometrics:
    // Show clean single "Masuk" button (no Google button or popup!) until clicked.
    if (isConn && accStatus === 'approved' && !hasPin && !sessionEntered && !justSignedInViaGoogle) {
      wBox.style.display = 'none';
      pBox.style.display = 'none';
      if (eBox) eBox.style.display = 'block';
      pinBox.style.display = 'none';
      const u = ds.getCurrentUser();
      const dispName = (u && u.displayName) ? u.displayName.split(' ')[0] : ((state && state.profile && state.profile.name) || 'Sobat Uwang');
      if ($('#enterGreetingTitle')) $('#enterGreetingTitle').textContent = `Halo, ${dispName}!`;
      if ($('#enterUserInfo')) $('#enterUserInfo').textContent = `Terhubung sebagai ${(u && u.email) || (state && state.profile && state.profile.email) || 'Akun Google'}`;
      if ($('#btnEnterApp')) $('#btnEnterApp').style.display = 'inline-flex';
      document.body.classList.add('uwang-locked');
      overlay.classList.add('active');
      return;
    }

    document.body.classList.remove('uwang-locked');
    overlay.classList.remove('active');
    check24HourReminder();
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
      showToast('Sidik jari / wajah aktif saat dibuka melalui HTTPS (GitHub Pages).');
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
        pinUnlockedThisSession = true;
        sessionEntered = true;
        pinBuffer = '';
        renderPinDots();
        updateAuthOverlay();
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
      ['catatan', 'note', 'Catatan'],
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


    if ($('#headerGreeting')) $('#headerGreeting').textContent = `Halo, ${state.profile.name || 'Sobat Uwang'}!`;
    if ($('#headerDate')) {
      $('#headerDate').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
    }
    if ($('#headerSearchWrap')) {
      $('#headerSearchWrap').style.display = window.innerWidth >= 768 ? 'block' : 'none';
      $('#headerSearchIcon').innerHTML = ic('search', 15);
    }
    if ($('#btnHeaderNotes')) {
      $('#btnHeaderNotes').innerHTML = ic('note', 18);
      $('#btnHeaderNotes').style.background = currentTab === 'catatan' ? 'var(--stabilo)' : '';
    }
    if ($('#btnHeaderBell')) {
      const notifInfo = window.Uwang.Finance.hasTxInLast24Hours(state);
      const pendingReqCount = window.Uwang.DriveSync.isAdmin()
        ? adminRequestsCache.filter((r) => r.status === 'pending').length
        : 0;
      const totalNotifCount = (notifInfo.needsReminder ? 1 : 0) + pendingReqCount;
      $('#btnHeaderBell').style.position = 'relative';
      $('#btnHeaderBell').innerHTML = ic('bell', 18) + (totalNotifCount > 0 ? `<span class="notif-badge-dot">${totalNotifCount}</span>` : '');
    }
    if ($('#pwaBannerIcon')) $('#pwaBannerIcon').innerHTML = window.Uwang.Mascot.getKrabsSVG('happy', 38);
    if ($('#crabScrollThumb')) $('#crabScrollThumb').innerHTML = ic('crabClaw', 18);

    const driveBtn = $('#driveBadge');
    if (driveBtn) {
      const conn = window.Uwang.DriveSync.isConnected();
      const syncingNow = window.Uwang._cloudSyncing === true;
      driveBtn.innerHTML = conn
        ? (syncingNow ? `${ic('cloud', 16)} Menyinkronkan...` : `${ic('cloud', 16)} Cloud Terhubung ✓`)
        : `${ic('cloud', 16)} Masuk Google`;
      driveBtn.style.background = conn ? (syncingNow ? 'var(--stabilo-soft, #FFF3B0)' : '#D8F3DC') : 'var(--stabilo)';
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
              <div class="sketch-progress-fill status-safe" style="width:${Math.min(100, Math.max(0, Math.round(((() => { const _n = new Date(); const _dim = new Date(_n.getFullYear(), _n.getMonth() + 1, 0).getDate(); return ((_dim - Math.min(_dim, payday.daysLeft)) / _dim) * 100; })()))))}%;"></div>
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
            <button id="btnEditQuickTap" class="sketch-btn" style="min-height:30px; padding:3px 9px; font-size:0.8rem;" title="Edit Quick-Tap">${ic('edit', 13)} Edit</button>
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

          <!-- Grafik Arus Kas (Hidup: Kurva Halus + Area + Batang + Skala + Tooltip) -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px; position:relative;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
              <span class="font-hand" style="font-size:1.25rem; font-weight:700;">Grafik Arus Kas</span>
              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                <button class="sketch-btn chart-mode-btn ${chartMode === '6m' ? 'sketch-btn-primary' : ''}" data-cmode="6m" style="min-height:28px; padding:2px 9px; font-size:0.78rem;">6 Bulan</button>
                <button class="sketch-btn chart-mode-btn ${chartMode === 'daily' ? 'sketch-btn-primary' : ''}" data-cmode="daily" style="min-height:28px; padding:2px 9px; font-size:0.78rem;">Harian</button>
              </div>
            </div>
            <div style="display:flex; gap:12px; font-size:0.78rem; font-weight:700; margin-bottom:8px; flex-wrap:wrap;">
              <span style="color:#2A9D8F;">● Pemasukan</span>
              <span style="color:#E63946;">● Pengeluaran</span>
              <span style="color:#3A86FF;">● Saving</span>
            </div>
            <div id="chartTooltip" style="display:none; font-size:0.78rem; background:var(--stabilo); color:#1E1E24; border:2px solid var(--ink); border-radius:8px; padding:4px 9px; margin-bottom:8px; font-weight:700;"></div>
            ${(() => {
              const pts = [];
              if (chartMode === 'daily') {
                const daily = fin.getDailySeries(state, currentYearMonth);
                daily.forEach((d) => pts.push({ label: d.label, inc: d.income, exp: d.expense, sav: d.saving }));
              } else {
                const [cy, cm] = currentYearMonth.split('-').map(Number);
                for (let i = 5; i >= 0; i--) {
                  const d = new Date(cy, cm - 1 - i, 1);
                  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                  const s = fin.getMonthlySummary(state, ym);
                  pts.push({ label: MONTHS_ID[d.getMonth()], inc: s.income, exp: s.expense, sav: s.saving });
                }
              }
              const rawMax = Math.max(...pts.map((p) => Math.max(p.inc, p.exp, p.sav)), 0);
              const maxV = rawMax > 0 ? Math.ceil(rawMax * 1.15) : 100000;
              const W = 440, H = 152, padL = 48, padR = 16, padT = 14, padB = 26;
              const plotW = W - padL - padR, plotH = H - padT - padB;
              const count = Math.max(1, pts.length - 1);
              const xy = (idx, val) => {
                const x = padL + (idx / count) * plotW;
                const y = padT + plotH - (val / maxV) * plotH;
                return [Math.round(x), Math.round(y)];
              };
              const smoothPath = (key) => {
                const coords = pts.map((p, i) => xy(i, p[key]));
                if (coords.length === 0) return '';
                let d = `M ${coords[0][0]} ${coords[0][1]}`;
                for (let i = 1; i < coords.length; i++) {
                  const [x0, y0] = coords[i - 1];
                  const [x1, y1] = coords[i];
                  const mx = Math.round((x0 + x1) / 2);
                  d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
                }
                return d;
              };
              const incPath = smoothPath('inc');
              const firstX = xy(0, 0)[0], lastX = xy(pts.length - 1, 0)[0], baseY = padT + plotH;
              const areaPath = incPath ? `${incPath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z` : '';
              return `
                <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; overflow:visible;">
                  <defs>
                    <linearGradient id="uwangIncGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#2A9D8F" stop-opacity="0.32"/>
                      <stop offset="100%" stop-color="#2A9D8F" stop-opacity="0.02"/>
                    </linearGradient>
                  </defs>
                  <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="9.5" font-weight="700" fill="var(--ink-muted)">${priv ? '•••' : fin.formatCompact(maxV)}</text>
                  <text x="${padL - 6}" y="${padT + plotH / 2 + 4}" text-anchor="end" font-size="9.5" font-weight="700" fill="var(--ink-muted)">${priv ? '•••' : fin.formatCompact(maxV / 2)}</text>
                  <text x="${padL - 6}" y="${padT + plotH + 4}" text-anchor="end" font-size="9.5" font-weight="700" fill="var(--ink-muted)">${priv ? '•••' : fin.formatCompact(0)}</text>
                  <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--line-color)" stroke-dasharray="4 4"/>
                  <line x1="${padL}" y1="${padT + plotH / 2}" x2="${W - padR}" y2="${padT + plotH / 2}" stroke="var(--line-color)" stroke-dasharray="4 4"/>
                  <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--ink)" stroke-width="2"/>
                  ${areaPath ? `<path d="${areaPath}" fill="url(#uwangIncGrad)"/>` : ''}
                  ${pts.map((p, i) => {
                    const [x, yExp] = xy(i, p.exp);
                    const barH = Math.max(3, padT + plotH - yExp);
                    return `
                      <rect x="${x - 7}" y="${yExp}" width="14" height="${barH}" rx="3" fill="rgba(230,57,70,0.32)" stroke="#E63946" stroke-width="1.3"/>
                      <text x="${x}" y="${H - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink-muted)">${p.label}</text>
                    `;
                  }).join('')}
                  <path d="${incPath}" fill="none" stroke="#2A9D8F" stroke-width="2.8" stroke-linecap="round"/>
                  <path d="${smoothPath('sav')}" fill="none" stroke="#3A86FF" stroke-width="2.2" stroke-dasharray="5 3" stroke-linecap="round"/>
                  ${pts.map((p, i) => {
                    const [xi, yi] = xy(i, p.inc);
                    const [xe, ye] = xy(i, p.exp);
                    const [xs, ys] = xy(i, p.sav);
                    const tip = `${p.label}: Masuk ${fin.formatRupiah(p.inc, priv)} | Keluar ${fin.formatRupiah(p.exp, priv)} | Saving ${fin.formatRupiah(p.sav, priv)}`;
                    return `
                      <circle cx="${xi}" cy="${yi}" r="4.2" fill="#2A9D8F" stroke="var(--paper)" stroke-width="1.5"/>
                      <circle cx="${xe}" cy="${ye}" r="3.6" fill="#E63946" stroke="var(--paper)" stroke-width="1.5"/>
                      <circle cx="${xs}" cy="${ys}" r="3.2" fill="#3A86FF" stroke="var(--paper)" stroke-width="1.5"/>
                      <rect class="chart-hit" data-tip="${esc(tip)}" x="${xi - 22}" y="${padT}" width="44" height="${plotH}" fill="transparent" style="cursor:pointer;"/>
                    `;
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
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
              <h3 class="font-hand" style="margin:0; font-size:1.3rem;">Batas Anggaran Kategori (${currentYearMonth})</h3>
              <button id="btnAddBudgetCat" class="sketch-btn sketch-btn-primary" style="min-height:34px; padding:4px 11px; font-size:0.84rem;">${ic('plus', 15)} Tambah Kategori</button>
            </div>
            ${expenseCats.map((cat) => {
              const spent = summary.byCategory[cat.id] || 0;
              const st = fin.getBudgetStatus(spent, cat.limit);
              return `
                <div style="margin-bottom:18px; padding-bottom:12px; border-bottom:1.5px dashed var(--line-color);">
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <span style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap;">
                      <strong>${esc(cat.name)}</strong>
                      <span style="font-size:0.78rem; padding:2px 7px; border:1.5px solid var(--ink); border-radius:99px;">${st.label} (${st.pct}%)</span>
                      ${st.pct >= 100 ? `<span class="badge-max-anime">MAX!</span>` : ''}
                    </span>
                    <span style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap;">
                      <span class="font-hand" style="font-size:1.02rem;">${fin.formatRupiah(spent, priv)} / <strong>${fin.formatRupiah(cat.limit, priv)}</strong></span>
                      <button type="button" class="sketch-btn edit-cat-btn" data-cid="${cat.id}" style="min-height:28px; padding:2px 7px;" title="Edit Kategori">${ic('edit', 13)}</button>
                      ${expenseCats.length > 1 ? `<button type="button" class="sketch-btn sketch-btn-danger del-cat-btn" data-cid="${cat.id}" style="min-height:28px; padding:2px 7px;" title="Hapus Kategori">${ic('trash', 13)}</button>` : ''}
                    </span>
                  </div>
                  <div class="sketch-progress-track" style="margin-bottom:8px;">
                    <div class="sketch-progress-fill ${st.cls}" style="width:${Math.min(100, st.pct)}%;"></div>
                  </div>
                  <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span style="font-size:0.8rem; color:var(--ink-muted);">Atur Batas:</span>
                    <input type="range" class="budget-slider" data-cid="${cat.id}" min="${(state.profile.currency || 'IDR') === 'IDR' ? 100000 : 10}" max="${(state.profile.currency || 'IDR') === 'IDR' ? Math.max(5000000, cat.limit || 0) : Math.max(2000, cat.limit || 0)}" step="${(state.profile.currency || 'IDR') === 'IDR' ? 100000 : 10}" value="${cat.limit || 0}" style="flex:1; min-width:130px; accent-color:var(--krabs-red);"/>
                    <input type="number" class="sketch-input budget-num-input" data-cid="${cat.id}" min="0" value="${cat.limit || 0}" style="max-width:125px; min-height:34px; padding:4px 8px; font-size:0.86rem;" title="Ketik nominal batas langsung"/>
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
                      <button class="sketch-btn edit-goal-btn" data-gid="${g.id}" style="min-height:34px; padding:4px 9px;" title="Edit">${ic('edit', 15)}</button>
                      <button class="sketch-btn sketch-btn-danger del-goal-btn" data-gid="${g.id}" style="min-height:34px; padding:4px 9px;" title="Hapus">${ic('trash', 15)}</button>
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
        if (txSearch) {
          const q = txSearch.toLowerCase();
          const wObj = state.wallets.find((x) => x.id === tx.walletId);
          const cObj = state.categories.find((x) => x.id === tx.categoryId);
          const hay = `${tx.note || ''} ${wObj ? wObj.name : ''} ${cObj ? cObj.name : ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:16px;">
            <!-- unified anim -->
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <button id="btnPrevMonth" class="month-nav-btn" aria-label="Bulan Sebelumnya">‹</button>
                <span class="font-hand stabilo-mark" style="font-size:1.35rem; font-weight:900;">${MONTHS_ID[mo - 1]} ${yr}</span>
                <button id="btnNextMonth" class="month-nav-btn" aria-label="Bulan Berikutnya">›</button>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="btnOpenScanStruk" class="sketch-btn">${ic('camera', 17)} Scan Struk</button>
                <button id="btnOpenCatatTx" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Catat Transaksi</button>
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              ${[['all', 'Semua'], ['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['saving', 'Saving'], ['transfer', 'Pindah Akun']].map(([k, lbl]) => `
                <button class="sketch-btn tx-filter-btn ${txFilter === k ? 'sketch-btn-primary' : ''}" data-filter="${k}" style="min-height:34px; padding:4px 12px; font-size:0.9rem;">${lbl}</button>
              `).join('')}
            </div>
            <input id="txSearchInput" class="sketch-input" placeholder="Cari catatan transaksi..." value="${esc(txSearch)}"/>
          </div>

          <div class="sketch-card anim-stagger-pop" style="padding:16px; animation-delay:0.05s;">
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
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <button id="btnPrevMonth" class="month-nav-btn" aria-label="Bulan Sebelumnya">‹</button>
                <h2 class="font-hand" style="margin:0; font-size:1.5rem;">Laporan Bulanan (${currentYearMonth})</h2>
                <button id="btnNextMonth" class="month-nav-btn" aria-label="Bulan Berikutnya">›</button>
              </div>
              <p style="margin:4px 0 0; font-size:0.9rem; color:var(--ink-muted);">Unduh laporan PDF A4 satu halaman atau struk HD PNG.</p>
            </div>
            <div class="no-print" style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="btnExportPDF" class="sketch-btn sketch-btn-primary">${ic('print', 17)} Cetak / PDF A4</button>
              <button id="btnExportExcel" class="sketch-btn">${ic('download', 17)} Download Excel</button>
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

          ${(() => {
            const hl = fin.getFinancialHealthAndLeaks(state, currentYearMonth);
            const hlColor = hl.score >= 80 ? 'var(--safe-green)' : hl.score >= 60 ? '#B7791F' : 'var(--krabs-red)';
            return `
              <div class="dashboard-grid dashboard-grid-2">
                <div class="sketch-card" style="padding:18px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div class="font-hand" style="font-size:1.2rem; color:var(--ink-muted);">Skor Kesehatan Finansial</div>
                    <span style="font-weight:900; padding:3px 10px; border:2px solid var(--ink); border-radius:99px; background:var(--stabilo); color:#1E1E24;">${hl.grade}</span>
                  </div>
                  <div style="display:flex; align-items:baseline; gap:10px; margin:10px 0 6px;">
                    <span class="font-hand" style="font-size:2.4rem; font-weight:900; color:${hlColor};">${hl.score}</span>
                    <span style="font-size:0.9rem; color:var(--ink-muted);">/ 100 • Saving Rate: <strong>${hl.savingRate}%</strong></span>
                  </div>
                  <div class="sketch-progress-track" style="height:12px;">
                    <div class="sketch-progress-fill ${hl.score >= 70 ? 'status-safe' : hl.score >= 45 ? 'status-warn' : 'status-danger'}" style="width:${hl.score}%;"></div>
                  </div>
                </div>

                <div class="sketch-card" style="padding:18px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <div class="font-hand" style="font-size:1.2rem; color:var(--ink-muted);">Deteksi "Bocor Halus"</div>
                    <strong style="color:var(--krabs-red);">${fin.formatRupiah(hl.totalLeak, priv)}</strong>
                  </div>
                  ${hl.leaks.length === 0
                    ? `<p style="margin:0; font-size:0.86rem; color:var(--ink-muted);">Belum terdeteksi pengeluaran kecil berulang (&ge;2×) bulan ini. Pertahankan!</p>`
                    : `<div style="display:grid; gap:6px;">${hl.leaks.map((lk) => `
                        <div style="display:flex; justify-content:space-between; font-size:0.86rem; padding:4px 8px; border:1.5px dashed var(--line-color); border-radius:8px;">
                          <span>${esc(lk.label)} <strong>(${lk.count}×)</strong></span>
                          <strong style="color:var(--krabs-red);">${fin.formatRupiah(lk.total, priv)}</strong>
                        </div>
                      `).join('')}</div>`}
                </div>
              </div>
            `;
          })()}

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
    } else if (currentTab === 'catatan') {
      if (!Array.isArray(state.notes)) state.notes = [];
      const q = noteSearch.trim().toLowerCase();
      const filteredNotes = state.notes
        .filter((n) => {
          if (noteFilter === 'pinned' && !n.pinned) return false;
          if (noteFilter === 'checklist' && n.type !== 'checklist') return false;
          if (noteFilter === 'text' && n.type === 'checklist') return false;
          if (q) {
            const hay = `${n.title || ''} ${n.body || ''} ${(n.items || []).map((it) => it.text).join(' ')}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
          return (b.updatedAt || 0) - (a.updatedAt || 0);
        });
      const pinnedCount = state.notes.filter((n) => n.pinned).length;
      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
              <div>
                <h2 class="font-hand" style="margin:0; font-size:1.55rem;">Catatan &amp; Daftar Belanja</h2>
                <div style="font-size:0.84rem; color:var(--ink-muted);">${state.notes.length} catatan tersimpan${pinnedCount ? ` &bull; ${pinnedCount} disematkan` : ''}</div>
              </div>
              <button id="btnNewNote" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Catatan Baru</button>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <input id="inpNoteSearch" class="sketch-input" style="flex:1; min-width:190px;" value="${esc(noteSearch)}" placeholder="Cari judul, isi catatan, atau daftar belanja..."/>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                ${[
                  ['all', 'Semua'],
                  ['pinned', 'Disematkan'],
                  ['checklist', 'Checklist'],
                  ['text', 'Catatan']
                ].map(([fId, fLbl]) => `<button class="sketch-btn note-filter-btn ${noteFilter === fId ? 'sketch-btn-primary' : ''}" data-nfilter="${fId}" style="min-height:36px; padding:5px 11px; font-size:0.86rem;">${fLbl}</button>`).join('')}
              </div>
            </div>
          </div>

          ${filteredNotes.length === 0 ? `
            <div class="sketch-card anim-stagger-pop" style="padding:28px 18px; text-align:center;">
              <div style="font-weight:800; font-size:1.05rem; margin-bottom:6px;">${state.notes.length === 0 ? 'Belum ada catatan' : 'Catatan tidak ditemukan'}</div>
              <p style="margin:0 0 14px; font-size:0.86rem; color:var(--ink-muted);">Simpan ide, daftar belanja, atau rencana tagihan langsung di Uwang tanpa keluar aplikasi.</p>
              <button id="btnNewNoteEmpty" class="sketch-btn sketch-btn-primary">${ic('plus', 17)} Buat Catatan Pertama</button>
            </div>
          ` : `
            <div class="notes-grid">
              ${filteredNotes.map((n) => {
                const colorCls = n.color && n.color !== 'default' ? `note-card-${n.color}` : '';
                const dStr = new Date(n.updatedAt || n.createdAt || Date.now()).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
                const items = Array.isArray(n.items) ? n.items : [];
                const doneCount = items.filter((it) => it.done).length;
                return `
                  <div class="sketch-card anim-stagger-pop ${colorCls}" style="padding:16px; display:flex; flex-direction:column; gap:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                      <div style="min-width:0;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                          ${n.pinned ? `<span class="badge-pill" style="font-size:0.72rem; padding:2px 7px;">Disematkan</span>` : ''}
                          ${n.type === 'checklist' ? `<span class="badge-pill" style="font-size:0.72rem; padding:2px 7px; background:var(--paper-elevated);">${doneCount}/${items.length} selesai</span>` : ''}
                        </div>
                        <h3 class="font-hand" style="margin:4px 0 0; font-size:1.3rem; word-break:break-word;">${esc(n.title || 'Tanpa Judul')}</h3>
                        <div style="font-size:0.76rem; color:var(--ink-muted);">${dStr}</div>
                      </div>
                      <div style="display:flex; gap:5px; flex-shrink:0;">
                        <button class="sketch-btn note-pin-btn" data-noteid="${esc(n.id)}" style="min-height:30px; padding:3px 8px; font-size:0.78rem;" title="${n.pinned ? 'Lepas Sematan' : 'Sematkan'}">${n.pinned ? 'Lepas' : 'Pin'}</button>
                        <button class="sketch-btn note-edit-btn" data-noteid="${esc(n.id)}" style="min-height:30px; padding:3px 8px; font-size:0.78rem;" title="Edit">${ic('edit', 14)}</button>
                        <button class="sketch-btn sketch-btn-danger note-del-btn" data-noteid="${esc(n.id)}" style="min-height:30px; padding:3px 8px; font-size:0.78rem;" title="Hapus">✕</button>
                      </div>
                    </div>

                    ${n.type === 'checklist' ? `
                      <div style="display:grid; gap:6px;">
                        ${items.length === 0 ? `<div style="font-size:0.84rem; color:var(--ink-muted);">Daftar masih kosong</div>` : items.map((it, idx) => `
                          <label style="display:flex; align-items:flex-start; gap:8px; cursor:pointer; font-size:0.9rem;">
                            <input type="checkbox" class="note-check-toggle" data-noteid="${esc(n.id)}" data-idx="${idx}" ${it.done ? 'checked' : ''} style="margin-top:3px; width:16px; height:16px; accent-color:var(--ink);"/>
                            <span style="${it.done ? 'text-decoration:line-through; opacity:0.6;' : ''}">${esc(it.text)}</span>
                          </label>
                        `).join('')}
                      </div>
                    ` : `
                      <div style="font-size:0.9rem; line-height:1.5; white-space:pre-wrap; word-break:break-word;">${esc(n.body || '')}</div>
                    `}

                    ${(() => {
                      const nTotal = extractNoteAmount(n);
                      return `
                        <div style="margin-top:auto; padding-top:8px; border-top:1.5px dashed var(--line-color); display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                          ${nTotal > 0 ? `<span class="badge-pill" style="background:var(--stabilo); color:#1E1E24; font-size:0.78rem; padding:3px 9px;">Total: <strong>${fin.formatRupiah(nTotal, priv)}</strong></span>` : `<span></span>`}
                          <button class="sketch-btn note-to-tx-btn" data-noteid="${esc(n.id)}" style="min-height:32px; padding:4px 10px; font-size:0.8rem;">${ic('plus', 14)} Jadikan Transaksi</button>
                        </div>
                      `;
                    })()}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;
    } else if (currentTab === 'pengaturan') {
      const driveConn = window.Uwang.DriveSync.isConnected();
      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <h2 class="font-hand" style="margin:0; font-size:1.5rem;">Akun Google &amp; Pengaturan</h2>
              <button id="btnBackHome" class="sketch-btn" style="min-height:36px; padding:6px 12px; font-size:0.92rem;">${ic('arrowLeft', 16)} Kembali ke Beranda</button>
            </div>
          </div>

          <!-- Kartu 1: Akun & Google Drive -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:grid; gap:14px;">
            <div class="font-hand" style="font-size:1.25rem; font-weight:900;">1. Akun &amp; Google Drive</div>
            <div class="sketch-card" style="padding:14px; background:var(--paper-elevated);">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div>
                  <strong style="display:flex; align-items:center; gap:6px;">${ic('cloud', 18)} Google Drive Backup</strong>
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

            ${window.Uwang.DriveSync.isAdmin() ? `
              <div class="sketch-card" style="padding:14px; background:var(--stabilo-soft);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                  <strong>Panel Admin — Persetujuan Pengguna</strong>
                  <button id="btnAdminRefresh" class="sketch-btn" style="min-height:32px; padding:4px 10px; font-size:0.84rem;">Muat Daftar</button>
                </div>
                <div id="adminRequestsList" style="display:grid; gap:8px;">
                  ${adminRequestsCache.length === 0
                    ? '<div style="font-size:0.84rem; color:var(--ink-muted);">Klik "Muat Daftar" untuk melihat permintaan akses pengguna.</div>'
                    : adminRequestsCache.map((r) => `
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:8px; background:var(--paper-elevated); border:2px solid var(--ink); border-radius:10px;">
                        <div style="min-width:0;">
                          <div style="font-weight:800; font-size:0.9rem;">${esc(r.name || 'Pengguna')}</div>
                          <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(r.email || '')} • <strong>${esc(r.status || 'pending')}</strong></div>
                        </div>
                        <div style="display:flex; gap:6px;">
                          <button class="sketch-btn sketch-btn-safe admin-approve-btn" data-uid="${esc(r.uid || r.id)}" data-email="${esc(r.email || '')}" data-name="${esc(r.name || '')}" style="min-height:30px; padding:3px 9px; font-size:0.8rem;">Setujui</button>
                          <button class="sketch-btn sketch-btn-danger admin-reject-btn" data-uid="${esc(r.uid || r.id)}" data-email="${esc(r.email || '')}" style="min-height:30px; padding:3px 9px; font-size:0.8rem;">Tolak</button>
                        </div>
                      </div>
                    `).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Kartu 2: Keamanan & Kunci Layar -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:grid; gap:14px;">
            <div class="font-hand" style="font-size:1.25rem; font-weight:900;">2. Keamanan &amp; Kunci Layar</div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <strong>Kunci Layar PIN (6 Digit)</strong>
                <div style="font-size:0.82rem; color:var(--ink-muted);">${state.profile.pinHash ? 'PIN aktif & terenkripsi (SHA-256).' : 'Belum ada PIN. Buat PIN 6 digit di bawah jika ingin mengunci aplikasi.'}</div>
              </div>
              <label class="sketch-switch">
                <input type="checkbox" id="chkPinEnabled" ${state.profile.pinEnabled ? 'checked' : ''} ${!state.profile.pinHash ? 'disabled' : ''}/>
                <span class="sketch-slider"><span class="sketch-knob"></span></span>
              </label>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <strong style="display:flex; align-items:center; gap:6px;">${ic('fingerprint', 16)} Kunci Biometrik (Sidik Jari / Wajah)</strong>
                <div style="font-size:0.82rem; color:var(--ink-muted);">Tampil di layar kunci saat PIN aktif (via WebAuthn HTTPS)</div>
              </div>
              <label class="sketch-switch">
                <input type="checkbox" id="chkBiometricEnabled" ${state.profile.biometricEnabled ? 'checked' : ''}/>
                <span class="sketch-slider"><span class="sketch-knob"></span></span>
              </label>
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              ${state.profile.pinHash ? `<input id="inpOldPin" name="uwang_pin_old" autocomplete="off" type="password" class="sketch-input" style="max-width:165px;" maxlength="6" inputmode="numeric" placeholder="PIN lama (6 digit)"/>` : ''}
              <input id="inpNewPin" name="uwang_pin_new" autocomplete="new-password" type="password" class="sketch-input" style="max-width:165px;" maxlength="6" inputmode="numeric" placeholder="${state.profile.pinHash ? 'PIN baru (6 digit)' : 'Buat PIN baru (6 digit)'}"/>
              <button id="btnSavePin" class="sketch-btn sketch-btn-primary">${state.profile.pinHash ? 'Ubah PIN' : 'Buat &amp; Aktifkan PIN'}</button>
              ${state.profile.pinHash ? `<button id="btnDeletePin" class="sketch-btn sketch-btn-danger">Hapus PIN</button>` : ''}
            </div>
          </div>

          <!-- Kartu 3: Tampilan, Mata Uang & Siklus -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:grid; gap:14px;">
            <div class="font-hand" style="font-size:1.25rem; font-weight:900;">3. Tampilan, Mata Uang &amp; Siklus</div>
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

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <strong>Mata Uang Utama</strong>
                <div style="font-size:0.82rem; color:var(--ink-muted);">Seluruh tampilan, grafik, dan struk menyesuaikan otomatis</div>
              </div>
              <select id="selCurrency" class="sketch-input" style="max-width:210px;">
                ${Object.values(fin.CURRENCIES).map((c) => `<option value="${c.code}" ${(state.profile.currency || 'IDR') === c.code ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
              </select>
            </div>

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

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <strong>Jadwal Pengingat Otomatis</strong>
                <div style="font-size:0.82rem; color:var(--ink-muted);">Jam notifikasi status bar jika belum mencatat transaksi hari ini</div>
              </div>
              <select id="selReminderHour" class="sketch-input" style="max-width:190px;">
                <option value="-1" ${Number(state.profile.reminderHour) === -1 ? 'selected' : ''}>Nonaktif</option>
                ${[7,8,9,12,15,18,19,20,21,22].map((h) => {
                  const curH = state.profile.reminderHour !== undefined ? Number(state.profile.reminderHour) : 20;
                  const lbl = `${String(h).padStart(2, '0')}:00`;
                  return `<option value="${h}" ${curH === h ? 'selected' : ''}>Pukul ${lbl}</option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <!-- Kartu 4: Data & Cadangan -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px; display:grid; gap:14px;">
            <div class="font-hand" style="font-size:1.25rem; font-weight:900;">4. Data &amp; Cadangan</div>

            ${driveConn ? `
              <div class="sketch-card" style="padding:12px; background:var(--paper-elevated);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                  <div>
                    <strong>Backup Harian Otomatis (30 Hari Terakhir)</strong>
                    <div style="font-size:0.8rem; color:var(--ink-muted);">Tersimpan otomatis 1× per hari di Cloud agar aman jika salah hapus.</div>
                  </div>
                  <button id="btnLoadDailyBackups" class="sketch-btn" style="min-height:32px; padding:4px 10px; font-size:0.82rem;">Muat Riwayat</button>
                </div>
                <div id="dailyBackupsList" style="display:grid; gap:6px;">
                  ${dailyBackupsCache.length === 0
                    ? '<div style="font-size:0.82rem; color:var(--ink-muted);">Klik "Muat Riwayat" untuk melihat cadangan harian.</div>'
                    : dailyBackupsCache.map((bk) => `
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:6px 10px; border:1.5px dashed var(--line-color); border-radius:8px;">
                        <div style="font-size:0.84rem;"><strong>${esc(bk.date)}</strong> &bull; ${bk.txCount} transaksi, ${bk.walletCount} dompet</div>
                        <button class="sketch-btn restore-daily-btn" data-bdate="${esc(bk.date)}" style="min-height:28px; padding:3px 9px; font-size:0.78rem;">Pulihkan</button>
                      </div>
                    `).join('')}
                </div>
              </div>
            ` : ''}

            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button id="btnExportJSONSettings" class="sketch-btn">${ic('download', 17)} Export JSON</button>
              <label class="sketch-btn" style="cursor:pointer;">
                ${ic('upload', 17)} Import JSON
                <input type="file" id="inpImportJSON" accept=".json" style="display:none;"/>
              </label>
              <button id="btnResetAllData" class="sketch-btn sketch-btn-danger">${ic('trash', 16)} Mulai dari Nol</button>
            </div>

            <div style="text-align:center; font-size:0.84rem; color:var(--ink-muted); padding-top:4px;">
              <strong>Uwang ${APP_VERSION}</strong> &bull; &copy; ${new Date().getFullYear()} Uwang Harianku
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

    let title = esc(tx.note || (cat ? cat.name : 'Transaksi'));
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
      title = esc(tx.note || 'Pindah Akun');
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
          <button class="sketch-btn edit-tx-btn" data-txid="${tx.id}" style="min-height:30px; padding:3px 8px; font-size:0.8rem;" title="Edit">${ic('edit', 14)}</button>
          ${!compact ? `<button class="sketch-btn sketch-btn-danger del-tx-btn" data-txid="${tx.id}" style="min-height:30px; padding:3px 8px; font-size:0.8rem;" title="Hapus">✕</button>` : ''}
        </div>
      </div>
    `;
  }

  function parseReceiptText(text) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let amount = 0;
    let date = getLocalDateStr();
    let note = '';

    for (const l of lines.slice(0, 4)) {
      if (l.length >= 3 && !/^\d+$/.test(l) && !/struk|nota|receipt|kasir|tanggal/i.test(l)) {
        note = l.slice(0, 36);
        break;
      }
    }

    for (const l of lines) {
      const m1 = l.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
      if (m1) {
        date = `${m1[3]}-${m1[2]}-${m1[1]}`;
        break;
      }
      const m2 = l.match(/(\d{4})[\/\-](\d{2})[\/\-](\d{2})/);
      if (m2) {
        date = `${m2[1]}-${m2[2]}-${m2[3]}`;
        break;
      }
    }

    const extractNums = (str) => {
      const matches = str.match(/(?:rp\.?|\$|rm|s\$|€|¥)?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,})/gi) || [];
      return matches.map((m) => Number(m.replace(/[^0-9]/g, ''))).filter((n) => n >= 100 && n < 1e9);
    };
    for (const l of lines) {
      if (/grand\s*total|total\s*bayar|total\s*belanja|\btotal\b|jumlah\s*bayar/i.test(l) && !/sub\s*total/i.test(l)) {
        const nums = extractNums(l);
        if (nums.length) amount = Math.max(amount, ...nums);
      }
    }
    if (!amount) {
      const allNums = [];
      lines.forEach((l) => allNums.push(...extractNums(l)));
      if (allNums.length) amount = Math.max(...allNums);
    }
    return { amount, date, note: note ? `Struk: ${note}` : 'Belanja Struk' };
  }

  function extractAmountFromLine(line) {
    const s = String(line || '');
    const mJt = s.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/i);
    if (mJt) return Math.round(Number(mJt[1].replace(',', '.')) * 1000000) || 0;
    const mRb = s.match(/(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|k)\b/i);
    if (mRb) return Math.round(Number(mRb[1].replace(',', '.')) * 1000) || 0;
    const mNum = s.match(/(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,})/i);
    if (mNum) return Number(mNum[1].replace(/[^0-9]/g, '')) || 0;
    return 0;
  }
  function extractTotalAmountsFromText(rawText) {
    const chunks = String(rawText || '').split(/[\n,;]+/).map((c) => c.trim()).filter(Boolean);
    let total = 0;
    for (const chunk of chunks) {
      // Abaikan baris ringkasan/hasil sisipan kalkulator agar tidak terhitung ganda
      if (/^(?:total\s+hitung|grand\s+total|total|subtotal|sisa|hitung)\s*[:=\-]/i.test(chunk)) continue;
      if (/^hitung\s+(?:rp|usd|sgd|myr|jpy|eur|\$|¥|€|rm|s\$)/i.test(chunk)) continue;
      total += extractAmountFromLine(chunk);
    }
    return total;
  }
  function extractNoteAmount(note) {
    if (!note) return 0;
    if (note.type === 'checklist' && Array.isArray(note.items)) {
      const sum = note.items.reduce((acc, it) => acc + extractTotalAmountsFromText(it.text), 0);
      if (sum > 0) return sum;
    }
    const bodySum = extractTotalAmountsFromText(note.body || '');
    if (bodySum > 0) return bodySum;
    return extractTotalAmountsFromText(note.title || '');
  }

  function openNoteModal(editNote = null) {
    if (!Array.isArray(state.notes)) state.notes = [];
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    const isEdit = Boolean(editNote);
    let noteType = isEdit ? (editNote.type || 'text') : 'text';
    let noteColor = isEdit ? (editNote.color || 'default') : 'yellow';
    let items = isEdit && Array.isArray(editNote.items) ? editNote.items.map((x) => Object.assign({}, x)) : [{ id: 'ni_1', text: '', done: false }];
    let titleVal = isEdit ? (editNote.title || '') : '';
    let bodyVal = isEdit ? (editNote.body || '') : '';
    let pinnedVal = isEdit ? Boolean(editNote.pinned) : false;

    const COLORS = [
      ['default', 'var(--paper-elevated)', 'Kertas'],
      ['yellow', '#FFF3BF', 'Kuning'],
      ['mint', '#D3F9D8', 'Hijau'],
      ['pink', '#FFE3E3', 'Merah Muda'],
      ['blue', '#E7F5FF', 'Biru']
    ];

    function draw() {
      body.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 class="font-hand" style="margin:0; font-size:1.45rem;">${isEdit ? 'Edit Catatan' : 'Catatan Baru'}</h3>
          <button type="button" id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
        </div>
        <form id="noteForm" style="display:grid; gap:10px;">
          <div style="display:flex; gap:8px;">
            <button type="button" class="sketch-btn note-type-tab ${noteType === 'text' ? 'sketch-btn-primary' : ''}" data-ntype="text" style="flex:1; min-height:36px;">Catatan Bebas</button>
            <button type="button" class="sketch-btn note-type-tab ${noteType === 'checklist' ? 'sketch-btn-primary' : ''}" data-ntype="checklist" style="flex:1; min-height:36px;">Checklist Belanja</button>
          </div>
          <input id="inpNoteTitle" class="sketch-input" value="${esc(titleVal)}" placeholder="Judul catatan (mis. Belanja Mingguan)" required/>
          ${noteType === 'text' ? `
            <textarea id="inpNoteBody" class="sketch-input" rows="5" style="resize:vertical; line-height:1.5;" placeholder="Tulis catatan, ide, atau rincian di sini...">${esc(bodyVal)}</textarea>
          ` : `
            <div style="display:grid; gap:6px; max-height:38vh; overflow-y:auto; padding-right:2px;">
              ${items.map((it, idx) => `
                <div style="display:flex; gap:6px; align-items:center;">
                  <input type="checkbox" class="note-modal-chk" data-idx="${idx}" ${it.done ? 'checked' : ''} style="width:17px; height:17px; accent-color:var(--ink);"/>
                  <input type="text" class="sketch-input note-modal-item" data-idx="${idx}" value="${esc(it.text)}" placeholder="Item #${idx + 1} (mis. Telur 28000)" style="min-height:36px; padding:6px 10px;"/>
                  <button type="button" class="sketch-btn sketch-btn-danger note-modal-del" data-idx="${idx}" style="min-height:34px; padding:4px 9px;">✕</button>
                </div>
              `).join('')}
            </div>
            <button type="button" id="btnAddNoteItem" class="sketch-btn" style="min-height:36px;">${ic('plus', 15)} Tambah Baris Item</button>
          `}
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:4px 0;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:0.82rem; font-weight:700;">Warna:</span>
              ${COLORS.map(([cid, bg, lbl]) => `<button type="button" class="note-color-dot ${noteColor === cid ? 'active' : ''}" data-ncolor="${cid}" title="${lbl}" style="background:${bg};"></button>`).join('')}
            </div>
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:0.86rem; font-weight:700; cursor:pointer;">
              <input type="checkbox" id="chkNotePinned" ${pinnedVal ? 'checked' : ''} style="width:16px; height:16px; accent-color:var(--ink);"/> Sematkan
            </label>
          </div>
          <div style="background:var(--paper-elevated); border:2px solid var(--ink); border-radius:12px; padding:9px 11px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:0.84rem; font-weight:700;">Total Terhitung: <strong id="noteLiveTotal" class="stabilo-mark">${window.Uwang.Finance.formatRupiah(extractNoteAmount({ type: noteType, title: titleVal, body: bodyVal, items }), false)}</strong></span>
              <button type="button" id="btnToggleNoteCalc" class="sketch-btn" style="min-height:30px; padding:3px 9px; font-size:0.78rem;">Kalkulator</button>
            </div>
            <div id="noteMiniCalcBox" style="display:none; margin-top:8px; padding-top:8px; border-top:1.5px dashed var(--line-color);">
              <div style="display:flex; gap:6px; margin-bottom:6px;">
                <input id="inpNoteCalcExpr" type="text" class="sketch-input" style="min-height:34px; padding:5px 9px; font-size:0.86rem;" placeholder="cth: 10000+5000*2"/>
                <button type="button" id="btnNoteCalcEval" class="sketch-btn sketch-btn-primary" style="min-height:34px; padding:4px 11px; font-size:0.88rem;">=</button>
              </div>
              <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
                ${['+', '-', '*', '/'].map((op) => `<button type="button" class="sketch-btn note-calc-op" data-op="${op}" style="min-height:28px; min-width:34px; padding:2px 8px; font-weight:900;">${op === '*' ? '×' : op === '/' ? '÷' : op}</button>`).join('')}
                <button type="button" id="btnNoteCalcInsert" class="sketch-btn" style="margin-left:auto; min-height:28px; padding:3px 9px; font-size:0.78rem;">Sisipkan Hasil</button>
              </div>
            </div>
          </div>
          <button type="submit" id="btnSaveNote" class="sketch-btn sketch-btn-primary" style="width:100%;">Simpan Catatan</button>
        </form>
      `;

      const syncDraftFields = () => {
        if ($('#inpNoteTitle')) titleVal = $('#inpNoteTitle').value;
        if ($('#inpNoteBody')) bodyVal = $('#inpNoteBody').value;
        if ($('#chkNotePinned')) pinnedVal = $('#chkNotePinned').checked;
        $$('.note-modal-item').forEach((inp) => {
          const i = Number(inp.getAttribute('data-idx'));
          if (items[i]) items[i].text = inp.value;
        });
        $$('.note-modal-chk').forEach((chk) => {
          const i = Number(chk.getAttribute('data-idx'));
          if (items[i]) items[i].done = chk.checked;
        });
      };

      $$('.note-type-tab').forEach((b) => {
        b.onclick = () => {
          syncDraftFields();
          noteType = b.getAttribute('data-ntype');
          if (noteType === 'checklist' && items.length === 0) items.push({ id: `ni_${Date.now()}`, text: '', done: false });
          draw();
        };
      });
      $$('.note-color-dot').forEach((b) => {
        b.onclick = () => {
          syncDraftFields();
          noteColor = b.getAttribute('data-ncolor');
          draw();
        };
      });
      if ($('#btnAddNoteItem')) {
        $('#btnAddNoteItem').onclick = () => {
          syncDraftFields();
          items.push({ id: `ni_${Date.now()}_${items.length}`, text: '', done: false });
          draw();
          const allInputs = $$('.note-modal-item');
          if (allInputs.length) allInputs[allInputs.length - 1].focus();
        };
      }
      $$('.note-modal-del').forEach((b) => {
        b.onclick = () => {
          syncDraftFields();
          const idx = Number(b.getAttribute('data-idx'));
          items.splice(idx, 1);
          if (items.length === 0) items.push({ id: `ni_${Date.now()}`, text: '', done: false });
          draw();
        };
      });
      const updateNoteLiveTotal = () => {
        syncDraftFields();
        const t = extractNoteAmount({ type: noteType, title: titleVal, body: bodyVal, items });
        const el = $('#noteLiveTotal');
        if (el) el.textContent = window.Uwang.Finance.formatRupiah(t, false);
      };
      if ($('#inpNoteTitle')) $('#inpNoteTitle').oninput = updateNoteLiveTotal;
      if ($('#inpNoteBody')) $('#inpNoteBody').oninput = updateNoteLiveTotal;
      $$('.note-modal-item').forEach((inp) => { inp.oninput = updateNoteLiveTotal; });
      if ($('#btnToggleNoteCalc')) {
        $('#btnToggleNoteCalc').onclick = () => {
          const box = $('#noteMiniCalcBox');
          if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
        };
      }
      $$('.note-calc-op').forEach((b) => {
        b.onclick = () => {
          const inp = $('#inpNoteCalcExpr');
          if (inp) { inp.value = (inp.value || '') + b.getAttribute('data-op'); inp.focus(); }
        };
      });
      if ($('#btnNoteCalcEval')) {
        $('#btnNoteCalcEval').onclick = () => {
          const inp = $('#inpNoteCalcExpr');
          if (!inp) return;
          const res = window.Uwang.Finance.evalMiniCalc(inp.value);
          inp.value = String(res);
          showToast(`Hasil: ${window.Uwang.Finance.formatRupiah(res, false)}`);
        };
      }
      if ($('#btnNoteCalcInsert')) {
        $('#btnNoteCalcInsert').onclick = () => {
          const inp = $('#inpNoteCalcExpr');
          const res = window.Uwang.Finance.evalMiniCalc(inp ? inp.value : '');
          if (res <= 0) { showToast('Masukkan perhitungan dulu!', true); return; }
          syncDraftFields();
          const formatted = window.Uwang.Finance.formatRupiah(res, false);
          if (noteType === 'checklist') {
            items.push({ id: `ni_${Date.now()}`, text: `Hitung ${formatted}`, done: false });
          } else {
            bodyVal = bodyVal ? `${bodyVal}\nTotal hitung: ${formatted}` : `Total hitung: ${formatted}`;
          }
          draw();
        };
      }

      $('#noteForm').onsubmit = (e) => {
        e.preventDefault();
        syncDraftFields();
        const cleanTitle = (titleVal || '').trim();
        if (!cleanTitle) {
          showToast('Masukkan judul catatan dulu!', true);
          return;
        }
        const cleanItems = items.map((it) => ({
          id: it.id || `ni_${Date.now()}`,
          text: String(it.text || '').trim(),
          done: Boolean(it.done)
        })).filter((it) => it.text);
        if (isEdit) {
          const idx = state.notes.findIndex((x) => x.id === editNote.id);
          if (idx >= 0) {
            state.notes[idx] = Object.assign({}, state.notes[idx], {
              title: cleanTitle,
              type: noteType,
              body: noteType === 'text' ? bodyVal : '',
              items: noteType === 'checklist' ? cleanItems : [],
              color: noteColor,
              pinned: pinnedVal,
              updatedAt: Date.now()
            });
          }
        } else {
          state.notes.unshift({
            id: `note_${Date.now()}`,
            title: cleanTitle,
            type: noteType,
            body: noteType === 'text' ? bodyVal : '',
            items: noteType === 'checklist' ? cleanItems : [],
            color: noteColor,
            pinned: pinnedVal,
            createdAt: Date.now(),
            updatedAt: Date.now()
          });
        }
        triggerPrimarySlashFX($('#btnSaveNote'), 'ズバッ! Tersimpan!');
        triggerCoinBurst(true);
        persistState();
        modal.classList.remove('active');
        showToast(isEdit ? 'Catatan diperbarui!' : 'Catatan disimpan!');
        renderView();
      };
    }

    draw();
    modal.classList.add('active');
  }

  function openCatatModal(defaultType = 'expense', editTx = null, autoOpenScan = false, prefill = null) {
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    const cats = (type) => state.categories.filter((c) => c.type === type);
    const isEdit = Boolean(editTx);

    function renderForm(type) {
      const catList = cats(type);
      const initAmt = isEdit ? editTx.amount : (prefill && prefill.amount ? prefill.amount : '');
      const initWallet = isEdit ? editTx.walletId : (state.wallets[0] ? state.wallets[0].id : '');
      const initToWallet = isEdit && editTx.toWalletId ? editTx.toWalletId : (state.wallets[1] ? state.wallets[1].id : '');
      const initCat = isEdit ? editTx.categoryId : (catList[0] ? catList[0].id : '');
      const initGoal = isEdit ? editTx.goalId : (prefill && prefill.goalId ? prefill.goalId : '');
      const initDate = isEdit ? editTx.date : getLocalDateStr();
      const initNote = isEdit ? (editTx.note || '') : (prefill && prefill.note ? prefill.note : '');

      body.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:8px;">
          <h3 class="font-hand" style="margin:0; font-size:1.45rem;">${isEdit ? 'Edit Catatan' : 'Catat Keuangan'}</h3>
          <div style="display:flex; gap:6px; align-items:center;">
            ${!isEdit ? `
              <button type="button" id="btnVoiceInput" class="sketch-btn" style="min-height:34px; padding:4px 9px; font-size:0.82rem; background:#FFF3BF; color:#1E1E24;" title="Input Cepat Pakai Suara">${ic('mic', 15)} Suara</button>
              <button type="button" id="btnScanCameraLive" class="sketch-btn" style="min-height:34px; padding:4px 9px; font-size:0.82rem;" title="Kamera Langsung">${ic('camera', 15)} Kamera</button>
              <label class="sketch-btn" style="min-height:34px; padding:4px 9px; font-size:0.82rem; cursor:pointer;" title="Pilih dari Galeri">
                ${ic('upload', 15)} Galeri
                <input type="file" id="inpScanGallery" accept="image/*" style="display:none;"/>
              </label>
              <input type="file" id="inpScanCameraFallback" accept="image/*" capture="environment" style="display:none;"/>
            ` : ''}
            <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
          </div>
        </div>
        <div id="scanReceiptStatus" style="display:none; font-size:0.82rem; font-weight:700; background:var(--stabilo); color:#1E1E24; border:2px solid var(--ink); border-radius:8px; padding:6px 10px; margin-bottom:10px;"></div>
        <div id="liveCameraBox" style="display:none; margin-bottom:10px; border:2.5px solid var(--ink); border-radius:12px; overflow:hidden; background:#111;">
          <video id="liveCameraVideo" autoplay playsinline style="width:100%; max-height:220px; object-fit:cover; display:block;"></video>
          <div style="display:flex; gap:8px; padding:8px; background:var(--paper);">
            <button type="button" id="btnSnapReceipt" class="sketch-btn sketch-btn-primary" style="flex:1; min-height:36px;">Jepret &amp; Baca Struk</button>
            <button type="button" id="btnStopCamera" class="sketch-btn" style="min-height:36px;">Tutup</button>
          </div>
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
              <input id="inpTxAmount" class="sketch-input" placeholder="cth: 25000+15000" value="${initAmt}" required/>
              <button type="button" id="btnEvalCalc" class="sketch-btn" style="padding:6px 12px;">=</button>
            </div>
            <div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap;">
              ${['+', '-', '*', '/', '000'].map((op) => `<button type="button" class="sketch-btn calc-op-btn" data-op="${op}" style="min-height:32px; padding:3px 10px; font-size:0.9rem;">${op}</button>`).join('')}
            </div>
          </div>

          <div>
            <label style="font-size:0.85rem; font-weight:700;">${type === 'transfer' ? 'Dari Dompet Asal' : 'Dompet'}</label>
            <select id="selTxWallet" class="sketch-input">
              ${state.wallets.map((w) => `<option value="${w.id}" ${w.id === initWallet ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
            </select>
          </div>

          ${type === 'transfer' ? `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Ke Dompet Tujuan</label>
              <select id="selTxToWallet" class="sketch-input">
                ${state.wallets.map((w) => `<option value="${w.id}" ${w.id === initToWallet ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
              </select>
            </div>
          ` : `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Kategori</label>
              <select id="selTxCat" class="sketch-input">
                ${catList.map((c) => `<option value="${c.id}" ${c.id === initCat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
              </select>
            </div>
          `}

          ${type === 'saving' && state.goals.length > 0 ? `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Target Celengan Impian</label>
              <select id="selTxGoal" class="sketch-input">
                <option value="">-- Umum (Saldo) --</option>
                ${state.goals.map((g) => `<option value="${g.id}" ${g.id === initGoal ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          <div>
            <label style="font-size:0.85rem; font-weight:700;">Tanggal & Catatan</label>
            <div style="display:flex; gap:8px;">
              <input id="inpTxDate" type="hidden" value="${initDate}"/><button type="button" id="btnTxDatePicker" class="sketch-input uwang-dp-trigger" style="max-width:160px; flex-shrink:0;"><span>${formatDateIDShort(initDate)}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
              <input id="inpTxNote" class="sketch-input" placeholder="Catatan singkat..." value="${esc(initNote)}"/>
            </div>
          </div>

          <button type="submit" id="btnSubmitTx" class="sketch-btn sketch-btn-primary" style="margin-top:6px;">${isEdit ? 'Simpan Perubahan' : 'Simpan Catatan'}</button>
        </form>
      `;

      $$('.modal-type-btn').forEach((b) => { b.onclick = () => renderForm(b.getAttribute('data-mtype')); });
      if ($('#btnTxDatePicker')) {
        $('#btnTxDatePicker').onclick = () => {
          openSketchDatePicker({
            value: $('#inpTxDate') ? $('#inpTxDate').value : initDate,
            onSelect: (iso) => {
              if ($('#inpTxDate')) $('#inpTxDate').value = iso;
              const lbl = $('#btnTxDatePicker span');
              if (lbl) lbl.textContent = formatDateIDShort(iso);
            }
          });
        };
      }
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

      let activeCamStream = null;
      const stopLiveCamera = () => {
        if (activeCamStream) {
          activeCamStream.getTracks().forEach((tr) => tr.stop());
          activeCamStream = null;
        }
        if ($('#liveCameraBox')) $('#liveCameraBox').style.display = 'none';
      };

      async function runReceiptOCR(source) {
        const stBox = $('#scanReceiptStatus');
        stBox.style.display = 'block';
        stBox.textContent = 'Membaca struk belanja secara otomatis...';
        try {
          if (!window.Tesseract) {
            stBox.textContent = 'Mengunduh mesin OCR struk (sekali saja)...';
            const loadScript = (url) => new Promise((resolve, reject) => {
              const sc = document.createElement('script');
              sc.src = url;
              sc.async = true;
              sc.onload = () => resolve(true);
              sc.onerror = () => reject(new Error('load failed'));
              document.head.appendChild(sc);
            });
            try {
              await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
            } catch (_) {
              await loadScript('https://unpkg.com/tesseract.js@5/dist/tesseract.min.js').catch(() => {});
            }
          }
          if (!window.Tesseract) {
            stBox.textContent = 'Gagal memuat mesin OCR. Pastikan koneksi internet aktif & tidak diblokir.';
            return;
          }
          const res = await window.Tesseract.recognize(source, 'ind+eng').catch(() => window.Tesseract.recognize(source, 'eng'));
          const parsed = parseReceiptText(res && res.data ? res.data.text : '');
          if (parsed.amount > 0) {
            $('#inpTxAmount').value = parsed.amount;
            $('#inpTxDate').value = parsed.date; if ($('#btnTxDatePicker span')) $('#btnTxDatePicker span').textContent = formatDateIDShort(parsed.date);
            $('#inpTxNote').value = parsed.note;
            stBox.textContent = `Struk terbaca: ${window.Uwang.Finance.formatRupiah(parsed.amount, false)} (${parsed.note})`;
            showToast('Struk berhasil dibaca!');
          } else {
            stBox.textContent = 'Nominal struk tidak terdeteksi jelas — silakan ketik manual.';
          }
        } catch (_) {
          stBox.textContent = 'Gagal memindai struk. Pastikan foto terang & jelas.';
        }
      }

      if ($('#inpScanGallery')) {
        $('#inpScanGallery').onchange = (e) => { if (e.target.files[0]) runReceiptOCR(e.target.files[0]); };
      }
      if ($('#inpScanCameraFallback')) {
        $('#inpScanCameraFallback').onchange = (e) => { if (e.target.files[0]) runReceiptOCR(e.target.files[0]); };
      }
      if ($('#btnScanCameraLive')) {
        $('#btnScanCameraLive').onclick = async () => {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            if ($('#inpScanCameraFallback')) $('#inpScanCameraFallback').click();
            return;
          }
          try {
            activeCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            const vid = $('#liveCameraVideo');
            vid.srcObject = activeCamStream;
            $('#liveCameraBox').style.display = 'block';
          } catch (_) {
            if ($('#inpScanCameraFallback')) $('#inpScanCameraFallback').click();
          }
        };
      }
      if ($('#btnSnapReceipt')) {
        $('#btnSnapReceipt').onclick = () => {
          const vid = $('#liveCameraVideo');
          if (!vid || !vid.videoWidth) return;
          const c = document.createElement('canvas');
          c.width = vid.videoWidth;
          c.height = vid.videoHeight;
          c.getContext('2d').drawImage(vid, 0, 0);
          stopLiveCamera();
          runReceiptOCR(c);
        };
      }
      if ($('#btnStopCamera')) $('#btnStopCamera').onclick = stopLiveCamera;

      if ($('#btnVoiceInput')) {
        $('#btnVoiceInput').onclick = () => {
          const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
          const stBox = $('#scanReceiptStatus');
          if (!SR) {
            if (stBox) {
              stBox.style.display = 'block';
              stBox.textContent = 'Browser/pratinjau ini belum mendukung input suara. Coba langsung di Chrome HP saat sudah online.';
            }
            showToast('Input suara butuh Chrome / Safari yang mendukung mikrofon.', true);
            return;
          }
          try {
            const rec = new SR();
            rec.lang = 'id-ID';
            rec.interimResults = false;
            rec.maxAlternatives = 1;
            if (stBox) {
              stBox.style.display = 'block';
              stBox.textContent = 'Mendengarkan... Ucapkan misal: "Makan siang 35 ribu pakai GoPay"';
            }
            rec.onresult = (ev) => {
              const spoken = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
              const parsed = window.Uwang.Finance.parseVoiceTransaction(spoken, state);
              if (parsed.type !== type) {
                renderForm(parsed.type);
              }
              if (parsed.amount > 0 && $('#inpTxAmount')) $('#inpTxAmount').value = String(parsed.amount);
              if (parsed.walletId && $('#selTxWallet')) $('#selTxWallet').value = parsed.walletId;
              if (parsed.categoryId && $('#selTxCat')) $('#selTxCat').value = parsed.categoryId;
              if (parsed.note && $('#inpTxNote')) $('#inpTxNote').value = parsed.note;
              const sb = $('#scanReceiptStatus');
              if (sb) {
                sb.style.display = 'block';
                sb.textContent = `Suara terbaca: "${spoken}"`;
              }
              showToast('Catatan suara berhasil diisi!');
            };
            rec.onerror = () => {
              if (stBox) {
                stBox.style.display = 'block';
                stBox.textContent = 'Mikrofon tidak diizinkan atau tidak terdengar. Silakan ketik manual.';
              }
            };
            rec.start();
          } catch (_) {
            showToast('Gagal mengaktifkan mikrofon.', true);
          }
        };
      }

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
        const res = isEdit
          ? window.Uwang.Finance.editTransaction(state, editTx.id, txData)
          : window.Uwang.Finance.applyTransaction(state, txData);
        if (!res) {
          showToast('Pastikan dompet asal & tujuan berbeda!', true);
          return;
        }
        triggerPrimarySlashFX($('#btnSubmitTx'), isEdit ? 'Diperbarui!' : (type === 'income' ? 'CHA-CHING!' : 'ズバッ! Tercatat!'));
        if (!isEdit) triggerCoinBurst(type === 'income' || type === 'saving');
        persistState();
        modal.classList.remove('active', 'open');
        let toastMsg = isEdit ? 'Catatan berhasil diperbarui!' : 'Transaksi berhasil dicatat!';
        let toastErr = false;
        if (txData.type === 'expense' && txData.categoryId) {
          const catObj = state.categories.find((c) => c.id === txData.categoryId);
          if (catObj && catObj.limit > 0) {
            const mSum = window.Uwang.Finance.getMonthlySummary(state, txData.date.slice(0, 7));
            const bSt = window.Uwang.Finance.getBudgetStatus(mSum.byCategory[catObj.id] || 0, catObj.limit);
            if (bSt.cls === 'status-danger') {
              toastMsg = `Peringatan Tuan Krabs! ${catObj.name} sudah ${bSt.pct}% (melebihi batas)!`;
              toastErr = true;
            } else if (bSt.cls === 'status-warn') {
              toastMsg = `Waspada! Anggaran ${catObj.name} sudah mencapai ${bSt.pct}%.`;
            }
          }
        }
        showToast(toastMsg, toastErr);
        const mood = window.Uwang.Mascot.getOverallMood(state, currentYearMonth);
        window.Uwang.Mascot.triggerKrabsReaction(
          $('#mobileMascot') || $('#sidebarMascot'),
          type === 'income' ? 'happy' : mood,
          isEdit ? 'Catatan sudah dirapikan!' : (type === 'income' ? 'Uang masuk! Mantap!' : 'Tercatat! Jaga anggaranmu ya!')
        );
        renderView();
      };
      $('#btnCloseModal').onclick = () => { stopLiveCamera(); modal.classList.remove('active'); };
    }

    renderForm(isEdit ? editTx.type : defaultType);
    modal.classList.add('active');
    if (autoOpenScan && $('#btnScanCameraLive')) {
      setTimeout(() => $('#btnScanCameraLive').click(), 120);
    }
  }

  function openQuickTapModal() {
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');

    function draw() {
      body.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 class="font-hand" style="margin:0; font-size:1.45rem;">Edit Quick-Tap Favorit</h3>
          <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
        </div>
        <div style="display:grid; gap:10px; max-height:55vh; overflow-y:auto; padding-right:4px;">
          ${state.favorites.map((fav, idx) => `
            <div class="sketch-card" style="padding:10px; display:grid; gap:6px; background:var(--paper-elevated);">
              <div style="display:flex; gap:6px;">
                <input class="sketch-input qt-label" data-idx="${idx}" value="${esc(fav.label)}" placeholder="Nama tombol"/>
                <input type="number" class="sketch-input qt-amt" data-idx="${idx}" value="${fav.amount}" style="max-width:120px;" placeholder="Nominal"/>
                <button type="button" class="sketch-btn sketch-btn-danger qt-del" data-idx="${idx}" style="min-height:34px; padding:4px 9px;">✕</button>
              </div>
              <div style="display:flex; gap:6px;">
                <select class="sketch-input qt-wallet" data-idx="${idx}">
                  ${state.wallets.map((w) => `<option value="${w.id}" ${w.id === fav.walletId ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
                </select>
                <select class="sketch-input qt-cat" data-idx="${idx}">
                  ${state.categories.map((c) => `<option value="${c.id}" ${c.id === fav.categoryId ? 'selected' : ''}>${esc(c.name)} (${c.type})</option>`).join('')}
                </select>
              </div>
            </div>
          `).join('')}
        </div>
        <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
          <button type="button" id="btnAddQuickTapRow" class="sketch-btn">${ic('plus', 15)} Tambah Tombol</button>
          <button type="button" id="btnSaveQuickTap" class="sketch-btn sketch-btn-primary" style="flex:1;">Simpan Quick-Tap</button>
        </div>
      `;
      $('#btnCloseModal').onclick = () => modal.classList.remove('active');
      $$('.qt-del').forEach((b) => {
        b.onclick = () => {
          state.favorites.splice(Number(b.getAttribute('data-idx')), 1);
          draw();
        };
      });
      $('#btnAddQuickTapRow').onclick = () => {
        const defW = state.wallets[0] ? state.wallets[0].id : '';
        const defC = state.categories.find((c) => c.type === 'expense') || state.categories[0];
        state.favorites.push({
          id: `f_${Date.now()}`,
          label: 'Jajan Baru',
          amount: 15000,
          type: defC ? defC.type : 'expense',
          categoryId: defC ? defC.id : '',
          walletId: defW,
          icon: ''
        });
        draw();
      };
      $('#btnSaveQuickTap').onclick = () => {
        const labels = $$('.qt-label');
        const amts = $$('.qt-amt');
        const wallets = $$('.qt-wallet');
        const cats = $$('.qt-cat');
        state.favorites = state.favorites.map((fav, idx) => {
          const catObj = state.categories.find((c) => c.id === cats[idx].value);
          return {
            ...fav,
            label: (labels[idx].value || '').trim() || 'Favorit',
            amount: Math.max(1, Number(amts[idx].value) || 0),
            walletId: wallets[idx].value,
            categoryId: cats[idx].value,
            type: catObj ? catObj.type : 'expense'
          };
        });
        persistState();
        modal.classList.remove('active');
        showToast('Quick-Tap Favorit diperbarui!');
        renderView();
      };
    }

    draw();
    if ($('#btnEnableSystemNotif')) {
      $('#btnEnableSystemNotif').onclick = async () => {
        if (typeof Notification === 'undefined') {
          showToast('Browser tidak mendukung notifikasi sistem', true);
          return;
        }
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          await sendSystemNotification('Uwang Harianku', 'Notifikasi panel HP / browser aktif! Tuan Krabs akan mengingatkanmu jika 1x24 jam belum mencatat.');
          showToast('Notifikasi panel diaktifkan!');
          openNotifModal();
        } else {
          showToast('Izin notifikasi ditolak browser', true);
        }
      };
    }
    modal.classList.add('active');
  }

  async function sendSystemNotification(title, bodyText) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body: bodyText,
            icon: './icons/icon-192.png',
            badge: './icons/badge-96.png',
            tag: 'uwang-24h-reminder'
          });
          return true;
        }
      }
      new Notification(title, { body: bodyText, icon: './icons/icon-192.png' });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function ensureDefaultSystemNotification() {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        return perm;
      } catch (_) {
        return Notification.permission;
      }
    }
    return Notification.permission;
  }

  function check24HourReminder() {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      ensureDefaultSystemNotification();
    }
    if (window.Uwang.DriveSync.isAdmin() && adminRequestsCache.length === 0) {
      window.Uwang.DriveSync.listAccessRequests().then((list) => {
        adminRequestsCache = list || [];
        renderNavChrome();
      }).catch(() => {});
    }
    if (notifShownSession || !state) return;
    const info = window.Uwang.Finance.hasTxInLast24Hours(state);
    if (info.needsReminder) {
      notifShownSession = true;
      setTimeout(() => {
        window.Uwang.Mascot.triggerKrabsReaction(
          $('#mobileMascot') || $('#sidebarMascot'),
          'worried',
          'Belum ada catatan 1x24 jam! Yuk catat pengeluaran atau pemasukan hari ini!'
        );
      }, 650);
      try {
        const remHour = state.profile.reminderHour !== undefined ? Number(state.profile.reminderHour) : 20;
        const nowD = new Date();
        const todayStr = getLocalDateStr(nowD);
        const lastPushDate = localStorage.getItem('uwang_last_sys_notif_date') || '';
        if (remHour >= 0 && nowD.getHours() >= remHour && lastPushDate !== todayStr && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          localStorage.setItem('uwang_last_sys_notif_date', todayStr);
          sendSystemNotification('Uwang Harianku — Pengingat Tuan Krabs', 'Sudah 1x24 jam belum ada catatan keuangan! Yuk catat transaksi hari ini.');
        }
      } catch (_) {}
    }
  }

  async function openNotifModal() {
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    const fin = window.Uwang.Finance;
    const notifInfo = fin.hasTxInLast24Hours(state);
    const payday = fin.getPaydayInfo(state, currentYearMonth);
    const isAdmin = window.Uwang.DriveSync.isAdmin();

    if (isAdmin) {
      try {
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        renderNavChrome();
      } catch (_) {}
    }
    const pendingReqs = isAdmin ? adminRequestsCache.filter((r) => r.status === 'pending') : [];
    const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    const permLabel = perm === 'granted' ? 'Aktif di Status Bar' : (perm === 'denied' ? 'Diblokir Browser' : (perm === 'default' ? 'Menunggu Izin' : 'Tidak Didukung'));

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 class="font-hand" style="margin:0; font-size:1.45rem;">Notifikasi Tuan Krabs</h3>
        <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
      </div>
      <div style="display:grid; gap:10px;">
        ${isAdmin ? `
          <div class="sketch-card" style="padding:12px; background:var(--stabilo-soft);">
            <div style="font-weight:900; margin-bottom:6px;">Permintaan Akses Masuk (Email)</div>
            ${pendingReqs.length === 0 ? `<p style="margin:0; font-size:0.84rem; color:var(--ink-muted);">Tidak ada permintaan email login yang menunggu persetujuan.</p>` : pendingReqs.map((req) => `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 0; border-top:1px dashed var(--ink-muted);">
                <div style="min-width:0;">
                  <div style="font-weight:800; font-size:0.86rem; overflow:hidden; text-overflow:ellipsis;">${esc(req.email)}</div>
                  <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(req.name || 'Pengguna Baru')}</div>
                </div>
                <div style="display:flex; gap:5px; flex-shrink:0;">
                  <button class="sketch-btn sketch-btn-primary admin-approve-btn" data-uid="${esc(req.id)}" data-email="${esc(req.email)}" data-name="${esc(req.name || '')}" style="min-height:30px; padding:3px 9px; font-size:0.8rem;">Setujui</button>
                  <button class="sketch-btn sketch-btn-danger admin-reject-btn" data-uid="${esc(req.id)}" data-email="${esc(req.email)}" style="min-height:30px; padding:3px 9px; font-size:0.8rem;">Tolak</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${notifInfo.needsReminder ? `
          <div class="sketch-card" style="padding:12px; background:var(--stabilo); color:#1E1E24;">
            <div style="font-weight:900;">Pengingat Harian (1x24 Jam)</div>
            <p style="margin:4px 0 8px; font-size:0.9rem;">Sudah lebih dari 1x24 jam belum ada transaksi baru yang tercatat. Jangan sampai uang keluar lupa dicatat!</p>
            <button id="btnNotifCatatNow" class="sketch-btn sketch-btn-primary" style="min-height:34px; padding:4px 12px;">Catat Sekarang</button>
          </div>
        ` : `
          <div class="sketch-card" style="padding:12px; background:#D8F3DC; color:#1E1E24;">
            <div style="font-weight:900;">Catatan Hari Ini Aktif</div>
            <p style="margin:4px 0 0; font-size:0.88rem;">Mantap! Kamu sudah mencatat transaksi dalam 24 jam terakhir.</p>
          </div>
        `}
        <div class="sketch-card" style="padding:12px;">
          <div style="font-weight:800;">Siklus Gajian</div>
          <p style="margin:4px 0 0; font-size:0.88rem;">${payday.daysLeft} hari lagi gajian! Jatah aman harian: <strong>${fin.formatRupiah(payday.safeDaily, state.profile.privacyMode)}/hari</strong></p>
        </div>
        <div class="sketch-card" style="padding:12px;">
          <div style="font-weight:800;">Notifikasi Panel HP / Browser</div>
          <p style="margin:4px 0 8px; font-size:0.84rem; color:var(--ink-muted);">Status: <strong id="sysNotifStatusLabel">${permLabel}</strong> • Jadwal: <strong>${Number(state.profile.reminderHour) === -1 ? "Nonaktif" : ("Pukul " + String(state.profile.reminderHour !== undefined ? state.profile.reminderHour : 20).padStart(2, "0") + ":00")}</strong></p>
          <button id="btnEnableSystemNotif" class="sketch-btn" style="min-height:34px; padding:4px 12px; font-size:0.86rem;">Aktifkan &amp; Tes Notifikasi Panel</button>
        </div>
      </div>
    `;
    $('#btnCloseModal').onclick = () => modal.classList.remove('active');
    if ($('#btnNotifCatatNow')) {
      $('#btnNotifCatatNow').onclick = () => {
        modal.classList.remove('active');
        openCatatModal('expense');
      };
    }
    if ($('#btnEnableSystemNotif')) {
      $('#btnEnableSystemNotif').onclick = async () => {
        const resPerm = await ensureDefaultSystemNotification();
        if (resPerm === 'granted') {
          await sendSystemNotification('Uwang Harianku', 'Notifikasi status bar aktif! Pengingat Tuan Krabs siap menjaga keuanganmu.');
          if ($('#sysNotifStatusLabel')) $('#sysNotifStatusLabel').textContent = 'Aktif di Status Bar';
          showToast('Notifikasi status bar aktif!');
        } else {
          if ($('#sysNotifStatusLabel')) $('#sysNotifStatusLabel').textContent = resPerm === 'denied' ? 'Diblokir Browser' : 'Menunggu Izin';
          showToast('Izinkan notifikasi di pengaturan browser agar muncul di status bar.', true);
        }
      };
    }
    modal.classList.add('active');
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
        <input id="inpWBal" type="number" step="any" class="sketch-input" placeholder="Saldo Awal" value="${existing ? existing.balance : 0}" required/>
        <button type="submit" class="sketch-btn sketch-btn-primary">Simpan Dompet</button>
      </form>
    `;
    modal.classList.add('active');

    $('#walletForm').onsubmit = (e) => {
      e.preventDefault();
      const name = $('#inpWName').value.trim();
      const balance = Number($('#inpWBal').value) || 0;
      if (!name) {
        showToast('Nama dompet tidak boleh kosong!', true);
        return;
      }
      const dup = state.wallets.find((w) => w.name.toLowerCase() === name.toLowerCase() && (!existing || w.id !== existing.id));
      if (dup) {
        showToast(`Dompet "${name}" sudah ada!`, true);
        return;
      }
      if (existing) {
        existing.name = name;
        existing.balance = balance;
      } else {
        state.wallets.push({ id: `w_${Date.now()}`, name, icon: '', balance });
      }
      persistState();
      modal.classList.remove('active', 'open');
      showToast('Dompet diperbarui!');
      renderView();
    };
  }

  function openBudgetCatModal(editId = null) {
    const existing = editId ? state.categories.find((c) => c.id === editId) : null;
    const cur = window.Uwang.Finance.getCurrencyInfo(state);
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 class="font-hand" style="margin:0; font-size:1.4rem;">${existing ? 'Edit Kategori Anggaran' : 'Tambah Kategori Anggaran'}</h3>
        <button type="button" id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
      </div>
      <form id="budgetCatForm" style="display:grid; gap:10px;">
        <div>
          <label style="font-size:0.84rem; font-weight:700;">Nama Kategori</label>
          <input id="inpBCatName" class="sketch-input" placeholder="mis. Kopi, Parkir, Belanja" value="${existing ? esc(existing.name) : ''}" required/>
        </div>
        <div>
          <label style="font-size:0.84rem; font-weight:700;">Batas Anggaran Bulanan (${esc(cur.symbol)})</label>
          <input id="inpBCatLimit" type="number" step="any" min="0" class="sketch-input" placeholder="0" value="${existing ? (existing.limit || 0) : 500000}" required/>
        </div>
        <button type="submit" class="sketch-btn sketch-btn-primary">${existing ? 'Simpan Perubahan' : 'Tambah Kategori'}</button>
      </form>
    `;
    modal.classList.add('active');
    $('#budgetCatForm').onsubmit = (e) => {
      e.preventDefault();
      const name = $('#inpBCatName').value.trim();
      if (!name) { showToast('Nama kategori tidak boleh kosong!', true); return; }
      const limit = Math.max(0, Number($('#inpBCatLimit').value) || 0);
      if (existing) {
        existing.name = name;
        existing.limit = limit;
        showToast(`Kategori "${name}" diperbarui!`);
      } else {
        state.categories.push({ id: `c_${Date.now()}`, name, type: 'expense', icon: '', limit });
        showToast(`Kategori "${name}" ditambahkan!`);
      }
      persistState();
      modal.classList.remove('active', 'open');
      renderView();
    };
  }

  function openGoalModal(editId = null) {
    const existing = editId ? state.goals.find((g) => g.id === editId) : null;
    const cur = window.Uwang.Finance.getCurrencyInfo(state);
    const modal = $('#modalBackdrop');
    const body = $('#modalBody');
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 class="font-hand" style="margin:0; font-size:1.4rem;">${existing ? 'Edit Celengan Impian' : 'Celengan Impian Baru'}</h3>
        <button id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
      </div>
      <form id="goalForm" style="display:grid; gap:10px;">
        <input id="inpGName" class="sketch-input" placeholder="Nama Impian (mis. Liburan Bali)" value="${existing ? esc(existing.name) : ''}" required/>
        <input id="inpGTarget" type="number" step="any" min="1" class="sketch-input" placeholder="Target Nominal (${esc(cur.symbol)})" value="${existing ? existing.target : ''}" required/>
        <button type="submit" class="sketch-btn sketch-btn-primary">${existing ? 'Simpan Perubahan' : 'Buat Celengan'}</button>
      </form>
    `;
    modal.classList.add('active');

    $('#goalForm').onsubmit = (e) => {
      e.preventDefault();
      const name = $('#inpGName').value.trim();
      if (!name) { showToast('Nama impian tidak boleh kosong!', true); return; }
      const target = Math.max(1, Number($('#inpGTarget').value) || 0);
      if (existing) {
        existing.name = name;
        existing.target = target;
        showToast('Celengan impian diperbarui!');
      } else {
        state.goals.push({ id: `g_${Date.now()}`, name, icon: '', target, saved: 0 });
        showToast('Celengan impian dibuat!');
      }
      persistState();
      modal.classList.remove('active', 'open');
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
          date: getLocalDateStr(),
          note: `${fav.label} (Quick-Tap)`
        });
        triggerPrimarySlashFX(btn, 'ズバッ! Mantap!');
        triggerCoinBurst(false);
        persistState();
        let qtMsg = `${fav.label} tercatat!`;
        let qtErr = false;
        if (fav.type === 'expense') {
          const catObj = state.categories.find((c) => c.id === fav.categoryId);
          if (catObj && catObj.limit > 0) {
            const sumNow = window.Uwang.Finance.getMonthlySummary(state, currentYearMonth);
            const stNow = window.Uwang.Finance.getBudgetStatus(sumNow.byCategory[catObj.id] || 0, catObj.limit);
            if (stNow.pct >= 100) { qtMsg = `AWAS! Budget ${catObj.name} jebol (${stNow.pct}%)!`; qtErr = true; }
            else if (stNow.pct >= 80) { qtMsg = `Waspada! Budget ${catObj.name} sudah ${stNow.pct}%!`; }
          }
        }
        showToast(qtMsg, qtErr);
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
        const target = state.wallets.find((w) => w.id === wid);
        if (!target) return;
        const usedTx = state.transactions.filter((t) => t.walletId === wid || t.toWalletId === wid).length;
        const warnExtra = usedTx > 0 ? ` Dompet ini dipakai di ${usedTx} transaksi riwayat.` : '';
        openConfirmModal(
          `Hapus Dompet "${target.name}"?`,
          `Saldo saat ini: ${window.Uwang.Finance.formatRupiah(target.balance, false)}.${warnExtra} Lanjutkan hapus?`,
          'Ya, Hapus',
          () => {
            state.wallets = state.wallets.filter((w) => w.id !== wid);
            persistState();
            showToast('Dompet dihapus.');
            renderView();
          }
        );
      };
    });

    $$('.budget-slider').forEach((sl) => {
      sl.oninput = () => {
        const cid = sl.getAttribute('data-cid');
        const cat = state.categories.find((c) => c.id === cid);
        if (cat) {
          cat.limit = Number(sl.value);
          const pair = document.querySelector(`.budget-num-input[data-cid="${cid}"]`);
          if (pair) pair.value = String(cat.limit);
        }
      };
      sl.onchange = () => { persistState(); renderView(); };
    });
    $$('.budget-num-input').forEach((inp) => {
      inp.onchange = (e) => {
        const cid = e.target.getAttribute('data-cid');
        const cat = state.categories.find((c) => c.id === cid);
        if (cat) {
          cat.limit = Math.max(0, Number(e.target.value) || 0);
          persistState();
          showToast(`Batas ${cat.name} disimpan!`);
          renderView();
        }
      };
    });

    if ($('#btnAddBudgetCat')) $('#btnAddBudgetCat').onclick = () => openBudgetCatModal(null);
    $$('.edit-cat-btn').forEach((b) => { b.onclick = () => openBudgetCatModal(b.getAttribute('data-cid')); });
    $$('.del-cat-btn').forEach((b) => {
      b.onclick = () => {
        const cid = b.getAttribute('data-cid');
        const cat = state.categories.find((c) => c.id === cid);
        if (!cat) return;
        openConfirmModal(`Hapus Kategori "${cat.name}"?`, 'Kategori ini akan dihapus dari batas anggaran bulanan.', 'Ya, Hapus', () => {
          state.categories = state.categories.filter((c) => c.id !== cid);
          persistState();
          showToast(`Kategori "${cat.name}" dihapus.`);
          renderView();
        });
      };
    });
    if ($('#btnAddGoal')) $('#btnAddGoal').onclick = () => openGoalModal();
    $$('.add-saving-goal-btn').forEach((b) => {
      b.onclick = () => {
        const gid = b.getAttribute('data-gid');
        openCatatModal('saving', null, false, { goalId: gid });
      };
    });
    $$('.edit-goal-btn').forEach((b) => {
      b.onclick = () => openGoalModal(b.getAttribute('data-gid'));
    });
    $$('.del-goal-btn').forEach((b) => {
      b.onclick = () => {
        const gid = b.getAttribute('data-gid');
        const g = state.goals.find((x) => x.id === gid);
        if (!g) return;
        openConfirmModal(`Hapus Celengan "${g.name}"?`, 'Target celengan ini akan dihapus dari daftar (saldo dompet tidak berubah).', 'Ya, Hapus', () => {
          state.goals = state.goals.filter((x) => x.id !== gid);
          persistState();
          showToast('Celengan dihapus.');
          renderView();
        });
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
      $('#txSearchInput').oninput = (e) => {
        txSearch = e.target.value;
        renderView();
        const el = $('#txSearchInput');
        if (el) { el.focus(); el.setSelectionRange(txSearch.length, txSearch.length); }
      };
    }
    $$('.del-tx-btn').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-txid');
        const tx = state.transactions.find((x) => x.id === id);
        if (!tx) return;
        openConfirmModal('Hapus Transaksi?', `Hapus catatan "${tx.note || 'Transaksi'}" sebesar ${window.Uwang.Finance.formatRupiah(tx.amount, false)}? Saldo dompet akan dikembalikan.`, 'Ya, Hapus', () => {
          const row = document.querySelector(`.tx-row[data-txid="${id}"]`);
          if (row) row.classList.add('tx-deleting');
          setTimeout(() => {
            window.Uwang.Finance.deleteTransaction(state, id);
            persistState();
            showToast('Transaksi dicoret & dihapus');
            renderView();
          }, 260);
        });
      };
    });

    if ($('#btnExportPDF')) $('#btnExportPDF').onclick = () => {
      triggerPrimarySlashFX($('#btnExportPDF'), 'ズバッ! Mantap!');
      triggerCoinBurst(true);
      window.Uwang.Export.exportPDFReport();
    };
    if ($('#btnExportExcel')) $('#btnExportExcel').onclick = () => {
      triggerPrimarySlashFX($('#btnExportExcel'), 'ズバッ! Mantap!');
      triggerCoinBurst(true);
      window.Uwang.Export.exportExcel(state, currentYearMonth);
      showToast('Laporan Excel (.xls) diunduh!');
    };
    if ($('#btnExportPNG')) $('#btnExportPNG').onclick = async () => {
      const btn = $('#btnExportPNG');
      if (btn.disabled) return;
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Membuat struk...';
      try {
        triggerPrimarySlashFX(btn, 'ズバッ! Mantap!');
        triggerCoinBurst(true);
        await window.Uwang.Export.exportReceiptPNG(state, currentYearMonth);
        showToast('Struk Ultra-HD PNG diunduh!');
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    };
    if ($('#btnExportJSON')) $('#btnExportJSON').onclick = () => {
      triggerPrimarySlashFX($('#btnExportJSON'), 'ズバッ! Mantap!');
      triggerCoinBurst(true);
      window.Uwang.Export.exportJSON(state);
      showToast('Backup JSON diunduh!');
    };
    if ($('#btnExportJSONSettings')) $('#btnExportJSONSettings').onclick = () => {
      triggerPrimarySlashFX($('#btnExportJSONSettings'), 'ズバッ! Mantap!');
      triggerCoinBurst(true);
      window.Uwang.Export.exportJSON(state);
      showToast('Backup JSON diunduh!');
    };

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
          if (!state.profile.pinHash) {
            e.target.checked = false;
            showToast('Buat PIN 6 digit terlebih dahulu sebelum mengaktifkan Biometrik!', true);
            return;
          }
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
    $$('.chart-hit').forEach((el) => {
      const showTip = () => {
        const box = $('#chartTooltip');
        if (box) { box.style.display = 'block'; box.textContent = el.getAttribute('data-tip') || ''; }
      };
      el.onmouseenter = showTip;
    });
    if ($('#selReminderHour')) {
      $('#selReminderHour').onchange = async (e) => {
        state.profile.reminderHour = Number(e.target.value);
        persistState();
        if (state.profile.reminderHour !== -1 && typeof ensureDefaultSystemNotification === 'function') {
          await ensureDefaultSystemNotification();
        }
        showToast(state.profile.reminderHour === -1 ? 'Pengingat otomatis dinonaktifkan.' : `Pengingat diatur pukul ${String(state.profile.reminderHour).padStart(2, '0')}:00!`);
      };
    }
    if ($('#selCurrency')) {
      $('#selCurrency').onchange = (e) => {
        state.profile.currency = e.target.value || 'IDR';
        persistState();
        showToast(`Mata uang diubah ke ${state.profile.currency}!`);
        renderView();
      };
    }
    if ($('#btnSavePin')) {
      $('#btnSavePin').onclick = async () => {
        const val = ($('#inpNewPin').value || '').trim();
        if (state.profile.pinHash) {
          const oldVal = ($('#inpOldPin') ? $('#inpOldPin').value : '').trim();
          if (!/^\d{6}$/.test(oldVal)) {
            showToast('Masukkan PIN sebelumnya (6 angka)!', true);
            return;
          }
          const okOld = await window.Uwang.DB.verifyPin(oldVal, state.profile);
          if (!okOld) {
            showToast('PIN sebelumnya salah!', true);
            return;
          }
        }
        if (!/^\d{6}$/.test(val)) {
          showToast('PIN harus tepat 6 angka!', true);
          return;
        }
        state.profile.pinHash = await window.Uwang.DB.hashPin(val);
        state.profile.pinUserSet = true;
        state.profile.pinLength = 6;
        state.profile.pinEnabled = true;
        delete state.profile.pinCode;
        pinUnlockedThisSession = true;
        persistState();
        showToast('PIN 6 digit berhasil disimpan & diaktifkan!');
        renderView();
      };
    }
    if ($('#btnDeletePin')) {
      $('#btnDeletePin').onclick = () => {
        openConfirmModal('Hapus PIN Keamanan?', 'PIN 6 digit dan kunci biometrik akan dinonaktifkan dari perangkat ini.', 'Ya, Hapus PIN', () => {
          state.profile.pinHash = '';
          state.profile.pinEnabled = false;
          state.profile.pinUserSet = false;
          state.profile.biometricEnabled = false;
          state.profile.biometricCredId = '';
          delete state.profile.pinCode;
          pinUnlockedThisSession = true;
          persistState();
          showToast('PIN berhasil dihapus. Kunci layar dinonaktifkan.');
          renderView();
        });
      };
    }
    if ($('#btnLoadDailyBackups')) {
      $('#btnLoadDailyBackups').onclick = async () => {
        const list = await window.Uwang.DriveSync.listDailyBackups();
        dailyBackupsCache = list || [];
        showToast(dailyBackupsCache.length ? `${dailyBackupsCache.length} cadangan harian dimuat.` : 'Belum ada cadangan harian tersimpan.');
        renderView();
      };
    }
    $$('.restore-daily-btn').forEach((b) => {
      b.onclick = () => {
        const dKey = b.getAttribute('data-bdate');
        openConfirmModal(`Pulihkan Backup ${dKey}?`, 'Data saat ini akan diganti dengan kondisi cadangan tanggal tersebut.', 'Ya, Pulihkan', async () => {
          const restored = await window.Uwang.DriveSync.restoreDailyBackup(dKey);
          if (restored && window.Uwang.DB.validateImportedState(restored)) {
            state = restored;
            persistState();
            showToast(`Data berhasil dipulihkan ke ${dKey}!`);
            renderView();
          } else {
            showToast('Gagal memulihkan cadangan harian.', true);
          }
        });
      };
    });
    if ($('#btnResetAllData')) {
      $('#btnResetAllData').onclick = () => {
        const modal = $('#modalBackdrop');
        const body = $('#modalBody');
        body.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 class="font-hand" style="margin:0; font-size:1.4rem;">Mulai Catatan dari Nol?</h3>
            <button type="button" id="btnCloseModal" class="sketch-btn" style="min-height:34px; padding:4px 10px;">✕</button>
          </div>
          <p style="font-size:0.9rem; margin:0 0 14px;">Semua transaksi contoh &amp; saldo dompet akan dikosongkan ke 0 agar kamu bisa mulai bersih dari awal. Akun Google &amp; PIN kamu tetap aman.</p>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button type="button" id="btnCancelResetData" class="sketch-btn">Batal</button>
            <button type="button" id="btnConfirmResetData" class="sketch-btn sketch-btn-danger">Ya, Kosongkan Data</button>
          </div>
        `;
        $('#btnCancelResetData').onclick = () => modal.classList.remove('active', 'open');
        $('#btnConfirmResetData').onclick = () => {
          state.transactions = [];
          state.wallets = (state.wallets || []).map((w) => Object.assign({}, w, { balance: 0 }));
          state.goals = (state.goals || []).map((g) => Object.assign({}, g, { saved: 0 }));
          persistState();
          modal.classList.remove('active', 'open');
          showToast('Data berhasil dikosongkan! Siap mulai dari nol.');
          renderView();
        };
        modal.classList.add('active');
      };
    }
    if ($('#btnAdminRefresh')) {
      $('#btnAdminRefresh').onclick = async () => {
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        renderView();
      };
    }
    $$('.admin-approve-btn').forEach((b) => {
      b.onclick = async () => {
        await window.Uwang.DriveSync.approveUser(b.getAttribute('data-uid'), b.getAttribute('data-email'), b.getAttribute('data-name'));
        showToast(`Disetujui: ${b.getAttribute('data-email')}`);
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        renderView();
      };
    });
    $$('.admin-reject-btn').forEach((b) => {
      b.onclick = async () => {
        await window.Uwang.DriveSync.rejectUser(b.getAttribute('data-uid'), b.getAttribute('data-email'));
        showToast(`Ditolak: ${b.getAttribute('data-email')}`);
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        renderView();
      };
    });
    if ($('#btnNewNote')) $('#btnNewNote').onclick = () => openNoteModal();
    if ($('#btnNewNoteEmpty')) $('#btnNewNoteEmpty').onclick = () => openNoteModal();
    if ($('#inpNoteSearch')) {
      $('#inpNoteSearch').oninput = (e) => {
        noteSearch = e.target.value;
        renderView();
        const el = $('#inpNoteSearch');
        if (el) { el.focus(); el.setSelectionRange(noteSearch.length, noteSearch.length); }
      };
    }
    $$('.note-filter-btn').forEach((b) => {
      b.onclick = () => {
        noteFilter = b.getAttribute('data-nfilter') || 'all';
        renderView();
      };
    });
    $$('.note-pin-btn').forEach((b) => {
      b.onclick = () => {
        const nid = b.getAttribute('data-noteid');
        const note = (state.notes || []).find((x) => x.id === nid);
        if (note) {
          note.pinned = !note.pinned;
          note.updatedAt = Date.now();
          persistState();
          renderView();
        }
      };
    });
    $$('.note-edit-btn').forEach((b) => {
      b.onclick = () => {
        const nid = b.getAttribute('data-noteid');
        const note = (state.notes || []).find((x) => x.id === nid);
        if (note) openNoteModal(note);
      };
    });
    $$('.note-del-btn').forEach((b) => {
      b.onclick = () => {
        const nid = b.getAttribute('data-noteid');
        const note = (state.notes || []).find((x) => x.id === nid);
        if (!note) return;
        openConfirmModal(`Hapus Catatan "${note.title || 'Tanpa Judul'}"?`, 'Catatan yang dihapus tidak dapat dikembalikan.', 'Ya, Hapus', () => {
          state.notes = (state.notes || []).filter((x) => x.id !== nid);
          persistState();
          showToast('Catatan dihapus!');
          renderView();
        });
      };
    });
    $$('.note-check-toggle').forEach((chk) => {
      chk.onchange = () => {
        const nid = chk.getAttribute('data-noteid');
        const idx = Number(chk.getAttribute('data-idx'));
        const note = (state.notes || []).find((x) => x.id === nid);
        if (note && note.items && note.items[idx]) {
          note.items[idx].done = chk.checked;
          note.updatedAt = Date.now();
          persistState();
          renderView();
        }
      };
    });
    $$('.note-to-tx-btn').forEach((b) => {
      b.onclick = () => {
        const nid = b.getAttribute('data-noteid');
        const note = (state.notes || []).find((x) => x.id === nid);
        if (note) {
          openCatatModal('expense', null, false, {
            amount: extractNoteAmount(note),
            note: note.title || ''
          });
        }
      };
    });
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

    if ($('#btnDriveSignIn')) {
      $('#btnDriveSignIn').onclick = () => {
        justSignedInViaGoogle = true;
        window.Uwang.DriveSync.signIn(state).then((ok) => {
          if (!ok) justSignedInViaGoogle = false;
        });
      };
    }
    if ($('#btnDriveSignOut')) {
      $('#btnDriveSignOut').onclick = async () => {
        sessionEntered = false;
        pinUnlockedThisSession = false;
        justSignedInViaGoogle = false;
        await window.Uwang.DriveSync.signOut();
        updateAuthOverlay();
        renderView();
      };
    }
    if ($('#btnDriveSyncNow')) $('#btnDriveSyncNow').onclick = () => { window.Uwang._manualSyncToast = true; window.Uwang.DriveSync.syncWithDrive(state, true); };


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
        e.target.value = '';
      };
    }
  }

  async function init() {
    if (location.protocol.startsWith('http')) {
      try {
        const mRes = await fetch('./manifest.json', { cache: 'no-cache' });
        if (mRes && mRes.ok) {
          const mJson = await mRes.json();
          const lmRaw = mRes.headers.get('last-modified') || document.lastModified;
          let stamp = '';
          if (lmRaw) {
            const d = new Date(lmRaw);
            if (!isNaN(d.getTime())) {
              const tgl = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
              const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
              stamp = ` • ${tgl} ${jam}`;
            }
          }
          if (mJson && mJson.version) {
            APP_VERSION = 'v' + String(mJson.version).replace(/^v/i, '') + stamp;
            window.Uwang.APP_VERSION = APP_VERSION;
          }
        }
      } catch (_) {}
    }
    document.querySelectorAll('.app-version-text').forEach((el) => {
      el.innerHTML = `${APP_VERSION} &bull; &copy; ${new Date().getFullYear()} Uwang Harianku`;
    });
    state = await window.Uwang.DB.loadState();
    window.Uwang.AppState = state;
    updateThemeAndScroll();

    updateAuthOverlay();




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
        else { window.Uwang._manualSyncToast = true; window.Uwang.DriveSync.syncWithDrive(state, true); }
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
    if ($('#btnHeaderNotes')) {
      $('#btnHeaderNotes').onclick = () => {
        currentTab = 'catatan';
        renderView();
      };
    }
    if ($('#btnHeaderBell')) {
      $('#btnHeaderBell').onclick = () => openNotifModal();
    }

    window.Uwang.DriveSync.setStatusListener((status, label) => {
      window.Uwang._cloudSyncing = (status === 'syncing');
      if ((status === 'pulled' || status === 'disconnected' || status === 'account_reset') && window.Uwang.AppState) {
        state = window.Uwang.AppState;
      }
      const overlayOpen = $('#pinOverlay') && $('#pinOverlay').classList.contains('active');
      const isAlertStatus = status === 'need_client_id' || status === 'error' || status === 'offline' || status === 'access_update';
      const shouldToast = isAlertStatus || status === 'pulled' || status === 'disconnected' || (window.Uwang._manualSyncToast && status === 'connected');
      if (shouldToast && (!overlayOpen || isAlertStatus)) {
        showToast(label, status === 'need_client_id' || status === 'error');
        if (window.Uwang._manualSyncToast && (status === 'connected' || status === 'pulled' || status === 'error')) {
          window.Uwang._manualSyncToast = false;
        }
      }
      if (justSignedInViaGoogle && (status === 'connected' || status === 'pulled')) {
        const remoteHasPin = Boolean(state && state.profile && state.profile.pinEnabled && state.profile.pinHash);
        if (!remoteHasPin) {
          pinUnlockedThisSession = true;
          sessionEntered = true;
        }
        if (status === 'pulled' || status === 'connected') justSignedInViaGoogle = false;
      } else if (status === 'error' || status === 'disconnected' || status === 'offline') {
        justSignedInViaGoogle = false;
      }
      updateAuthOverlay();
      renderNavChrome();
      if (status === 'pulled' || status === 'connected') renderView();
    });
    window.Uwang.DriveSync.initGoogleAuth(state);
    setTimeout(() => {
      if (window.Uwang.DriveSync.isAuthReady && !window.Uwang.DriveSync.isAuthReady()) {
        authCheckTimedOut = true;
        updateAuthOverlay();
      }
    }, 2500);

    window.addEventListener('scroll', updateThemeAndScroll, { passive: true });
    setupPWABanner();
    renderView();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !$('#pinOverlay').classList.contains('active')) {
        check24HourReminder();
      }
    });

    document.addEventListener('click', (e) => {
      const target = e.target;
      if (target && target.tagName === 'INPUT' && target.type === 'date') {
        e.preventDefault();
        openSketchDatePicker({
          value: target.value,
          onSelect: (iso) => {
            target.value = iso;
            target.dispatchEvent(new Event('change', { bubbles: true }));
            target.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      }
    }, true);

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }
  }


  // Global Event Delegation: guarantees every button stays clickable across re-renders
  document.addEventListener('keydown', (e) => {
    const pinOverlay = $('#pinOverlay');
    const pinBox = $('#authPinBox');
    if (!pinOverlay || !pinBox || !pinOverlay.classList.contains('active') || getComputedStyle(pinBox).display === 'none') return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      handlePinKey(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handlePinKey('back');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handlePinKey('clear');
    }
  });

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
    if (t.closest('#btnOpenScanStruk')) {
      openCatatModal('expense', null, true);
      return;
    }
    if (t.closest('#btnEditQuickTap')) {
      openQuickTapModal();
      return;
    }
    const cmBtn = t.closest('.chart-mode-btn');
    if (cmBtn) {
      chartMode = cmBtn.getAttribute('data-cmode') || '6m';
      renderView();
      return;
    }
    const chHit = t.closest('.chart-hit');
    if (chHit) {
      const box = $('#chartTooltip');
      if (box) { box.style.display = 'block'; box.textContent = chHit.getAttribute('data-tip') || ''; }
      return;
    }
    const editTxBtn = t.closest('.edit-tx-btn');
    if (editTxBtn) {
      const id = editTxBtn.getAttribute('data-txid');
      const tx = state.transactions.find((x) => x.id === id);
      if (tx) openCatatModal(tx.type, tx);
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
    if (t.closest('#btnWelcomeGoogleLogin')) {
      justSignedInViaGoogle = true;
      window.Uwang.DriveSync.signIn(state).then((ok) => {
        if (!ok) justSignedInViaGoogle = false;
      });
      return;
    }
    if (t.closest('#btnEnterApp')) {
      sessionEntered = true;
      updateAuthOverlay();
      return;
    }
    if (t.closest('#btnPreviewBypass')) {
      previewUnlocked = true;
      updateAuthOverlay();
      return;
    }
    if (t.closest('#btnRecheckAccess')) {
      (async () => {
        const st = await window.Uwang.DriveSync.recheckAccess();
        updateAuthOverlay();
        if (st === 'approved') renderView();
      })();
      return;
    }
    if (t.closest('#btnPendingSignOut') || t.closest('#btnEnterSwitchAccount') || t.closest('#btnPinSwitchAccount')) {
      sessionEntered = false;
      pinUnlockedThisSession = false;
      justSignedInViaGoogle = false;
      window.Uwang.DriveSync.signOut().then(() => updateAuthOverlay());
      return;
    }
    if (t.closest('#btnForgotPin')) {
      (async () => {
        showToast('Membuka verifikasi email Google terhubung...');
        const res = await window.Uwang.DriveSync.verifyEmailForPinReset(state);
        if (res && res.ok) {
          state.profile.pinEnabled = false;
          state.profile.pinHash = '';
          state.profile.pinUserSet = false;
          state.profile.biometricEnabled = false;
          state.profile.biometricCredId = '';
          delete state.profile.pinCode;
          pinUnlockedThisSession = true;
          sessionEntered = true;
          persistState();
          pinBuffer = '';
          renderPinDots();
          updateAuthOverlay();
          currentTab = 'pengaturan';
          renderView();
          showToast(`Email ${res.email || ''} terverifikasi! PIN lama dihapus — silakan buat PIN baru di Pengaturan.`);
        } else {
          showToast((res && res.reason) || 'Verifikasi email gagal', true);
        }
      })();
      return;
    }
    if (t.closest('#btnHeaderBell')) {
      openNotifModal();
      return;
    }
    if (t.closest('#btnAdminRefresh')) {
      (async () => {
        showToast('Memuat daftar permintaan...');
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        showToast(adminRequestsCache.length ? `Ditemukan ${adminRequestsCache.length} permintaan akses` : 'Belum ada permintaan akses baru.');
        renderView();
      })();
      return;
    }
    const appBtn = t.closest('.admin-approve-btn');
    if (appBtn) {
      (async () => {
        await window.Uwang.DriveSync.approveUser(appBtn.getAttribute('data-uid'), appBtn.getAttribute('data-email'), appBtn.getAttribute('data-name'));
        showToast(`Disetujui: ${appBtn.getAttribute('data-email')}`);
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        renderView();
      })();
      return;
    }
    const rejBtn = t.closest('.admin-reject-btn');
    if (rejBtn) {
      (async () => {
        await window.Uwang.DriveSync.rejectUser(rejBtn.getAttribute('data-uid'), rejBtn.getAttribute('data-email'));
        showToast(`Ditolak: ${rejBtn.getAttribute('data-email')}`);
        adminRequestsCache = await window.Uwang.DriveSync.listAccessRequests();
        renderView();
      })();
      return;
    }
    if (t.closest('#btnCloseModal') || t === $('#modalBackdrop')) {
      const m = $('#modalBackdrop');
      if (m) m.classList.remove('active', 'open');
      return;
    }
  });

  async function safeInit() {
    try {
      await init();
    } catch (err) {
      document.body.classList.add('uwang-locked');
      if ($('#pinOverlay')) $('#pinOverlay').classList.add('active');
    }
  }
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', safeInit);
  } else {
    safeInit();
  }
})();
