(function () {
  window.Uwang = window.Uwang || {};

  const QUOTES_BY_MOOD = {
    happy: [
      'Argh! Uang aman, dompet pun senang!',
      'Hemat pangkal kaya! Pertahankan!',
      'Setiap rupiah yang disimpan bikin aku tersenyum!'
    ],
    worried: [
      'Awas! Anggaranmu mulai menipis, tahan jajan!',
      'Hmm... jangan boros dulu sampai gajian ya!',
      'Ingat, cek jatah aman harianmu sebelum jajan!'
    ],
    panicked: [
      'TIDAAAK! Anggaranmu jebol! Rem pengeluaran sekarang!',
      'Dompetku menjerit! Stop belanja impulsif!',
      'Waktunya mode hemat ekstrem sampai tanggal gajian!'
    ]
  };

  function svgIcon(name, size = 18) {
    const p = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;flex-shrink:0;"`;
    const icons = {
      home: `<svg ${p}><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
      wallet: `<svg ${p}><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M16 12h6"/><circle cx="16.5" cy="12" r="1"/></svg>`,
      chart: `<svg ${p}><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>`,
      transfer: `<svg ${p}><path d="M17 3l4 4-4 4"/><path d="M21 7H7"/><path d="M7 21l-4-4 4-4"/><path d="M3 17h14"/></svg>`,
      report: `<svg ${p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>`,
      settings: `<svg ${p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>`,
      search: `<svg ${p}><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>`,
      bell: `<svg ${p}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
      plus: `<svg ${p}><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
      history: `<svg ${p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
      user: `<svg ${p}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
      eye: `<svg ${p}><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>`,
      eyeOff: `<svg ${p}><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>`,
      cloud: `<svg ${p}><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>`,
      lock: `<svg ${p}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
      trash: `<svg ${p}><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
      edit: `<svg ${p}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
      print: `<svg ${p}><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
      download: `<svg ${p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
      upload: `<svg ${p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
      check: `<svg ${p}><polyline points="20 6 9 17 4 12"/></svg>`,
      sparkle: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#FFE64D" stroke="#1E1E24" stroke-width="1.6"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg>`,
      crabClaw: `<svg width="34" height="42" viewBox="0 0 36 44" fill="none"><circle cx="18" cy="12" r="10" fill="#FFE64D" stroke="#1E1E24" stroke-width="2.4"/><text x="18" y="16" text-anchor="middle" font-size="9" font-weight="900" fill="#1E1E24" stroke="none">Rp</text><path d="M7 22 C3 30 9 41 18 41 C27 41 33 30 29 22 C25 27 21 26 18 22 C15 26 11 27 7 22 Z" fill="#E63946" stroke="#1E1E24" stroke-width="2.4" stroke-linejoin="round"/></svg>`
    };
    return icons[name] || icons.wallet;
  }

  function getKrabsSVG(mood = 'happy', size = 84) {
    const eyeFill = mood === 'happy' ? '#D5F5A8' : mood === 'worried' ? '#FFF3B0' : '#FFD6D6';
    const mouthPath =
      mood === 'happy'
        ? '<path d="M40 68 Q60 85 80 68 Z" fill="#7A1C24" stroke="#1E1E24" stroke-width="3"/>'
        : mood === 'worried'
        ? '<path d="M44 74 Q60 66 76 74" fill="none" stroke="#1E1E24" stroke-width="3.5" stroke-linecap="round"/>'
        : '<ellipse cx="60" cy="74" rx="13" ry="9" fill="#7A1C24" stroke="#1E1E24" stroke-width="3"/>';

    const sweat =
      mood === 'worried' || mood === 'panicked'
        ? '<path d="M92 38 Q98 46 92 52 Q86 46 92 38 Z" fill="#72DDF7" stroke="#1E1E24" stroke-width="2"/>'
        : '';

    const cashInClaw =
      mood === 'happy'
        ? '<rect x="92" y="34" width="22" height="14" rx="2" transform="rotate(-14 92 34)" fill="#70E000" stroke="#1E1E24" stroke-width="2.5"/><text x="99" y="44" font-size="9" font-weight="900" fill="#1E1E24">$</text>'
        : '';

    return `
      <svg width="${size}" height="${size}" viewBox="0 0 120 120" class="krabs-svg" aria-label="Maskot Tuan Krabs">
        <rect x="44" y="14" width="11" height="32" rx="5.5" fill="${eyeFill}" stroke="#1E1E24" stroke-width="3"/>
        <rect x="65" y="14" width="11" height="32" rx="5.5" fill="${eyeFill}" stroke="#1E1E24" stroke-width="3"/>
        <ellipse cx="49.5" cy="31" rx="2.8" ry="5" fill="#1E1E24"/>
        <ellipse cx="70.5" cy="31" rx="2.8" ry="5" fill="#1E1E24"/>
        <path d="M40 16 L45 10 M52 15 L54 9" stroke="#5C2A1E" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M66 15 L68 9 M78 16 L82 11" stroke="#5C2A1E" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M30 62 Q60 32 90 62 L94 88 Q60 100 26 88 Z" fill="#E63946" stroke="#1E1E24" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M58 46 L63 40 L60 49 L65 44" fill="none" stroke="#7A1C24" stroke-width="3" stroke-linecap="round"/>
        <path d="M32 82 L88 82 L92 98 Q60 108 28 98 Z" fill="#A8DADC" stroke="#1E1E24" stroke-width="3"/>
        <path d="M29 94 L91 94 L89 106 Q60 114 31 106 Z" fill="#5C4D7D" stroke="#1E1E24" stroke-width="3"/>
        <rect x="52" y="93" width="16" height="12" rx="2" fill="#FFE64D" stroke="#1E1E24" stroke-width="2.5"/>
        <circle cx="20" cy="64" r="13" fill="#E63946" stroke="#1E1E24" stroke-width="3"/>
        ${cashInClaw}
        <circle cx="100" cy="64" r="13" fill="#E63946" stroke="#1E1E24" stroke-width="3"/>
        ${mouthPath}
        ${sweat}
      </svg>
    `;
  }

  function getOverallMood(state, yearMonth) {
    const summary = window.Uwang.Finance.getMonthlySummary(state, yearMonth);
    const expenseCats = state.categories.filter((c) => c.type === 'expense' && c.limit > 0);
    let maxPct = 0;
    for (const c of expenseCats) {
      const spent = summary.byCategory[c.id] || 0;
      const pct = (spent / c.limit) * 100;
      if (pct > maxPct) maxPct = pct;
    }
    if (maxPct >= 100) return 'panicked';
    if (maxPct >= 76) return 'worried';
    return 'happy';
  }

  function triggerKrabsReaction(el, mood = 'happy') {
    if (!el) return;
    el.classList.remove('krabs-jelly');
    void el.offsetWidth;
    el.classList.add('krabs-jelly');

    const pool = QUOTES_BY_MOOD[mood] || QUOTES_BY_MOOD.happy;
    const msg = pool[Math.floor(Math.random() * pool.length)];

    const existing = el.querySelector('.krabs-bubble');
    if (existing) existing.remove();

    const bubble = document.createElement('div');
    bubble.className = 'krabs-bubble anime-tooltip';
    bubble.style.whiteSpace = 'normal';
    bubble.style.width = '200px';
    bubble.style.textAlign = 'center';
    bubble.textContent = msg;
    el.style.position = 'relative';
    el.appendChild(bubble);
    setTimeout(() => bubble.remove(), 2600);
  }

  window.Uwang.Icons = { svgIcon };
  window.Uwang.Mascot = {
    getKrabsSVG,
    getOverallMood,
    triggerKrabsReaction
  };
})();
