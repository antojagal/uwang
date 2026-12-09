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

  function showToast(msg, shake = false) {
    const old = $('.uwang-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'uwang-toast';
    el.innerHTML = `${ic('check', 18)}<span>${msg}</span>`;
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

  function handlePinKey(val) {
    if (val === 'clear') pinBuffer = '';
    else if (val === 'back') pinBuffer = pinBuffer.slice(0, -1);
    else if (pinBuffer.length < 5) pinBuffer += val;
    renderPinDots();
    if (pinBuffer.length === 5) {
      const expected = state.profile.pinCode || '12345';
      if (pinBuffer === expected) {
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

  function updateThemeAndScroll() {
    document.body.classList.toggle('dark-notebook', Boolean(state.profile.darkMode));
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(1, Math.max(0, window.scrollY / docH)) : 0;
    const track = $('.crab-scroll-track');
    const thumb = $('.crab-scroll-thumb');
    if (track && thumb) {
      const maxTop = Math.max(0, track.clientHeight - 44);
      thumb.style.top = `${pct * maxTop}px`;
    }
    const topBtn = $('#btnScrollTop');
    if (topBtn) topBtn.classList.toggle('visible', window.scrollY > 240);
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
          <button class="sidebar-nav-btn ${isActive ? 'active' : ''}" data-nav="${id}" style="${isActive ? 'background:var(--stabilo);border:none;box-shadow:none;' : ''}">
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
        <button class="fnav-item ${currentTab === 'anggaran' ? 'active' : ''}" data-nav="anggaran">${ic('chart', 20)}<span>Anggaran</span></button>
        <button class="fnav-item ${currentTab === 'pengaturan' ? 'active' : ''}" data-nav="pengaturan">${ic('user', 20)}<span>Akun</span></button>
      `;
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
      driveBtn.innerHTML = conn ? `${ic('cloud', 16)} Drive Terhubung ✓` : `${ic('cloud', 16)} Masuk Google`;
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

          <!-- 4 Circular Quick Actions matching Tablet/Mobile reference -->
          <div style="display:flex; justify-content:space-around; align-items:center; gap:10px; padding:4px 0;">
            <div style="text-align:center;">
              <button id="btnCircleCatat" class="sketch-btn sketch-btn-primary" style="width:52px; height:52px; border-radius:50%; padding:0;">${ic('plus', 22)}</button>
              <div class="font-hand" style="font-size:0.9rem; margin-top:4px;">Catat</div>
            </div>
            <div style="text-align:center;">
              <button id="btnCircleTransfer" class="sketch-btn" style="width:52px; height:52px; border-radius:50%; padding:0;">${ic('transfer', 20)}</button>
              <div class="font-hand" style="font-size:0.9rem; margin-top:4px;">Pindah Akun</div>
            </div>
            <div style="text-align:center;">
              <button class="sketch-btn" data-nav="anggaran" style="width:52px; height:52px; border-radius:50%; padding:0;">${ic('chart', 20)}</button>
              <div class="font-hand" style="font-size:0.9rem; margin-top:4px;">Anggaran</div>
            </div>
            <div style="text-align:center;">
              <button class="sketch-btn" data-nav="transaksi" style="width:52px; height:52px; border-radius:50%; padding:0;">${ic('history', 20)}</button>
              <div class="font-hand" style="font-size:0.9rem; margin-top:4px;">Riwayat</div>
            </div>
          </div>

          <!-- Quick-Tap Favorit Strip -->
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <span class="font-hand" style="font-size:1rem; color:var(--ink-muted);">Quick-Tap:</span>
            ${state.favorites.map((fav) => `
              <button class="sketch-btn quick-fav-btn" data-fav-id="${fav.id}" style="min-height:34px; padding:4px 11px; font-size:0.9rem;">
                <span>${fav.label} (${fin.formatRupiah(fav.amount, priv)})</span>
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
                    <div style="font-size:0.85rem; color:var(--ink-muted); font-weight:700;">${w.name}</div>
                    <div class="font-hand" style="font-size:1.25rem; font-weight:900; margin-top:4px;">${fin.formatRupiah(w.balance, priv)}</div>
                  </div>
                `).join('')}
              </div>
              <button id="btnWalletRight" class="scroll-arrow-btn" aria-label="Geser kanan">›</button>
            </div>
          </div>

          <!-- Grafik Ringkasan Keuangan di Dashboard -->
          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
              <span class="font-hand" style="font-size:1.25rem; font-weight:700;">Grafik Arus Kas (${currentYearMonth})</span>
              <span style="font-size:0.82rem; color:var(--ink-muted);">Pemasukan vs Pengeluaran vs Saving</span>
            </div>
            ${(() => {
              const maxVal = Math.max(1, summary.income, summary.expense, summary.saving);
              const bars = [
                { label: 'Pemasukan', val: summary.income, color: '#2A9D8F' },
                { label: 'Pengeluaran', val: summary.expense, color: '#E63946' },
                { label: 'Saving', val: summary.saving, color: '#FF8FA3' }
              ];
              return `
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:14px; align-items:end; height:148px; padding:12px 8px 4px; border-bottom:2px solid var(--ink);">
                  ${bars.map((b) => {
                    const hPct = Math.max(8, Math.round((b.val / maxVal) * 100));
                    return `
                      <div style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; gap:4px;">
                        <span class="font-mono-num" style="font-size:0.75rem; font-weight:700;">${fin.formatRupiah(b.val, priv)}</span>
                        <div style="width:62%; max-width:68px; height:${hPct}%; background:${b.color}; border:2px solid var(--ink); border-radius:8px 8px 0 0; box-shadow:2px 0 0 var(--ink); transition:height 0.45s ease;"></div>
                      </div>
                    `;
                  }).join('')}
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:14px; text-align:center; margin-top:6px;">
                  ${bars.map((b) => `<span class="font-hand" style="font-size:1rem; font-weight:700;">${b.label}</span>`).join('')}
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
                      <strong>${cat.name}</strong>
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
                  <div style="font-size:1.15rem; font-weight:700; display:flex; align-items:center; gap:8px;">${ic('wallet', 19)} ${w.name}</div>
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
                    <span><strong>${cat.name}</strong> <span style="font-size:0.82rem; padding:2px 8px; border:1.5px solid var(--ink); border-radius:99px;">${st.label} (${st.pct}%)</span></span>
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
                      <strong>${g.name}</strong>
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
            <input id="txSearchInput" class="sketch-input" placeholder="Cari catatan transaksi..." value="${txSearch}"/>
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
                      <span>${c.name} (${pct}%)</span>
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
        </div>
      `;
    } else if (currentTab === 'pengaturan') {
      const driveConn = window.Uwang.DriveSync.isConnected();
      root.innerHTML = `
        <div class="dashboard-grid">
          <div class="sketch-card anim-stagger-pop" style="padding:18px;">
            <h2 class="font-hand" style="margin:0 0 14px; font-size:1.5rem;">Akun Google & Pengaturan</h2>

            <div style="display:grid; gap:14px;">
              <!-- Per-User Google Account Sign-In -->
              <div class="sketch-card" style="padding:14px; background:var(--paper-elevated);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                  <div>
                    <strong style="display:flex; align-items:center; gap:6px;">${ic('cloud', 18)} Akun Google Pribadi (Folder: <code>Data_Uwang_App</code>)</strong>
                    <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:2px;">
                      ${driveConn
                        ? `Terhubung sebagai <strong>${state.profile.email || state.profile.name}</strong> • Cadangan otomatis aktif`
                        : 'Masuk dengan akun Google Anda agar data otomatis dicadangkan ke Google Drive pribadi.'}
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
                  <div style="font-size:0.82rem; color:var(--ink-muted);">PIN aktif saat ini: <code>${state.profile.pinCode}</code></div>
                </div>
                <label class="sketch-switch">
                  <input type="checkbox" id="chkPinEnabled" ${state.profile.pinEnabled ? 'checked' : ''}/>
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
                  <input id="inpProfileName" class="sketch-input" value="${state.profile.name || ''}" placeholder="Nama kamu"/>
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
    let sub = `${tx.date} • ${w ? w.name : ''}`;
    let amtTxt = fin.formatRupiah(tx.amount, priv);
    let amtColor = 'var(--ink)';
    let rowIcon = ic(tx.type === 'transfer' ? 'transfer' : tx.type === 'income' ? 'plus' : 'wallet', 16);

    if (tx.type === 'income') {
      amtTxt = `+${amtTxt}`;
      amtColor = 'var(--safe-green)';
    } else if (tx.type === 'expense') {
      amtTxt = `-${amtTxt}`;
      amtColor = 'var(--krabs-red)';
    } else if (tx.type === 'transfer') {
      title = tx.note || 'Pindah Akun';
      sub = `${tx.date} • ${w ? w.name : '?'} → ${toW ? toW.name : '?'}`;
      amtColor = '#3A86FF';
    } else if (tx.type === 'saving') {
      amtColor = '#3A86FF';
    }

    return `
      <div class="tx-row" data-txid="${tx.id}" style="display:flex; justify-content:space-between; align-items:center; padding:9px 4px; border-bottom:1.5px dashed var(--line-color); gap:10px;">
        <div style="min-width:0; display:flex; align-items:center; gap:9px;">
          <span style="opacity:0.75;">${rowIcon}</span>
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
              ${state.wallets.map((w) => `<option value="${w.id}">${w.name}</option>`).join('')}
            </select>
          </div>

          ${type === 'transfer' ? `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Ke Dompet Tujuan</label>
              <select id="selTxToWallet" class="sketch-input">
                ${state.wallets.map((w, i) => `<option value="${w.id}" ${i === 1 ? 'selected' : ''}>${w.name}</option>`).join('')}
              </select>
            </div>
          ` : `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Kategori</label>
              <select id="selTxCat" class="sketch-input">
                ${catList.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}
              </select>
            </div>
          `}

          ${type === 'saving' && state.goals.length > 0 ? `
            <div>
              <label style="font-size:0.85rem; font-weight:700;">Target Celengan Impian</label>
              <select id="selTxGoal" class="sketch-input">
                <option value="">-- Umum (Saldo) --</option>
                ${state.goals.map((g) => `<option value="${g.id}">${g.name}</option>`).join('')}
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

      $('#btnCloseModal').onclick = () => modal.classList.remove('open');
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
        <input id="inpWName" class="sketch-input" placeholder="Nama Dompet (mis. Dana, OVO)" value="${existing ? existing.name : ''}" required/>
        <input id="inpWBal" type="number" class="sketch-input" placeholder="Saldo Awal" value="${existing ? existing.balance : 0}" required/>
        <button type="submit" class="sketch-btn sketch-btn-primary">Simpan Dompet</button>
      </form>
    `;
    modal.classList.add('open');
    $('#btnCloseModal').onclick = () => modal.classList.remove('open');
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
    $('#btnCloseModal').onclick = () => modal.classList.remove('open');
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
    $$('[data-nav]').forEach((b) => {
      b.onclick = () => {
        currentTab = b.getAttribute('data-nav');
        renderView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });

    if ($('#fabCatat')) $('#fabCatat').onclick = () => openCatatModal('expense');
    if ($('#btnCircleCatat')) $('#btnCircleCatat').onclick = () => openCatatModal('expense');
    if ($('#btnCircleTransfer')) $('#btnCircleTransfer').onclick = () => openCatatModal('transfer');
    if ($('#btnOpenTransferDompet')) $('#btnOpenTransferDompet').onclick = () => openCatatModal('transfer');
    if ($('#btnOpenCatatTx')) $('#btnOpenCatatTx').onclick = () => openCatatModal('expense');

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
          note: `${fav.label} (Quick-Tap)`
        });
        triggerPrimarySlashFX(btn, 'ピタッ! 1-Tap!');
        persistState();
        showToast(`${fav.label} tercatat!`);
        renderView();
      };
    });

    if ($('#btnWalletLeft')) $('#btnWalletLeft').onclick = () => $('#walletStrip').scrollBy({ left: -180, behavior: 'smooth' });
    if ($('#btnWalletRight')) $('#btnWalletRight').onclick = () => $('#walletStrip').scrollBy({ left: 180, behavior: 'smooth' });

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
    if ($('#btnSavePin')) {
      $('#btnSavePin').onclick = () => {
        const val = ($('#inpNewPin').value || '').trim();
        if (!/^\d{5}$/.test(val)) {
          showToast('PIN harus tepat 5 angka!', true);
          return;
        }
        state.profile.pinCode = val;
        persistState();
        showToast('PIN baru berhasil disimpan!');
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
    if ($('#btnSaveClientId')) {
      $('#btnSaveClientId').onclick = () => {
        state.profile.oauthClientId = ($('#inpClientId').value || '').trim();
        persistState();
        window.Uwang.DriveSync.initGoogleAuth(state);
        showToast('Client ID disimpan!');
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
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (parsed && parsed.wallets) {
              state = parsed;
              persistState();
              showToast('Data JSON berhasil dipulihkan!');
              renderView();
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
    $$('.pin-key').forEach((k) => { k.onclick = () => handlePinKey(k.getAttribute('data-key')); });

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
      if (status === 'need_client_id') { currentTab = 'pengaturan'; renderView();
        showToast(label, true);
      } else {
        showToast(label);
      }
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

  window.addEventListener('DOMContentLoaded', init);
})();
