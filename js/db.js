(function () {
  window.Uwang = window.Uwang || {};

  const DB_NAME = 'uwang_app_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'uwang_store';
  const STATE_KEY = 'main_state_v1';
  const PIN_SALT = 'uwang_salt_2026_';

  const DEFAULT_STATE = {
    version: 1,
    updatedAt: 0,
    profile: {
      name: 'Sobat Uwang',
      email: '',
      pinEnabled: false,
      pinLength: 6,
      currency: 'IDR',
      pinHash: '',
      biometricEnabled: false,
      biometricCredId: '',
      darkMode: false,
      privacyMode: false,
      paydayDay: 25,
      paydayEndOfMonth: false,
      reminderHour: 20
    },
    wallets: [
      { id: 'w_cash', name: 'CASH', icon: '', balance: 850000 },
      { id: 'w_bca', name: 'BCA', icon: '', balance: 5200000 },
      { id: 'w_seabank', name: 'Seabank', icon: '', balance: 3500000 },
      { id: 'w_bni', name: 'BNI', icon: '', balance: 1900000 },
      { id: 'w_gopay', name: 'GOPAY', icon: '', balance: 1000000 }
    ],
    categories: [
      { id: 'c_gaji', name: 'Gaji', type: 'income', icon: '', limit: 0 },
      { id: 'c_bonus', name: 'Bonus', type: 'income', icon: '', limit: 0 },
      { id: 'c_saku', name: 'Uang Saku', type: 'expense', icon: '', limit: 1000000 },
      { id: 'c_keluarga', name: 'Keluarga', type: 'expense', icon: '', limit: 2000000 },
      { id: 'c_transport', name: 'Transportasi', type: 'expense', icon: '', limit: 900000 },
      { id: 'c_tagihan', name: 'Tagihan Bulanan', type: 'expense', icon: '', limit: 2500000 },
      { id: 'c_makan', name: 'Biaya Makan', type: 'expense', icon: '', limit: 1500000 },
      { id: 'c_care', name: 'Personal Care', type: 'expense', icon: '', limit: 600000 },
      { id: 'c_saldo', name: 'Saldo', type: 'saving', icon: '', limit: 0 }
    ],
    goals: [
      { id: 'g_1', name: 'Dana Darurat', target: 15000000, saved: 6500000, icon: '' },
      { id: 'g_2', name: 'Laptop Baru', target: 12000000, saved: 4200000, icon: '' }
    ],
    notes: [],
    favorites: [
      { id: 'f_1', label: 'Kopi Pagi', amount: 18000, type: 'expense', categoryId: 'c_makan', walletId: 'w_gopay', icon: '' },
      { id: 'f_2', label: 'Makan Siang', amount: 35000, type: 'expense', categoryId: 'c_makan', walletId: 'w_cash', icon: '' },
      { id: 'f_3', label: 'Parkir / Tol', amount: 10000, type: 'expense', categoryId: 'c_transport', walletId: 'w_gopay', icon: '' },
      { id: 'f_4', label: 'Nabung Harian', amount: 50000, type: 'saving', categoryId: 'c_saldo', walletId: 'w_seabank', icon: '' }
    ],
    transactions: []
  };

  async function hashPin(pin) {
    const raw = `${PIN_SALT}${String(pin || '')}`;
    try {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv_${(h >>> 0).toString(16)}`;
  }

  async function verifyPin(inputPin, profile) {
    if (!profile || !profile.pinHash) return false;
    const candidateHash = await hashPin(inputPin);
    return candidateHash === profile.pinHash;
  }

  function validateImportedState(parsed) {
    if (!parsed || typeof parsed !== 'object') return false;
    if (!Array.isArray(parsed.wallets) || !Array.isArray(parsed.categories) || !Array.isArray(parsed.transactions)) {
      return false;
    }
    parsed.profile = Object.assign({}, DEFAULT_STATE.profile, parsed.profile || {});
    parsed.goals = Array.isArray(parsed.goals) ? parsed.goals : [];
    parsed.favorites = Array.isArray(parsed.favorites) ? parsed.favorites : [];
    parsed.notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    return true;
  }

  function seedSampleTransactions() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return [
      { id: 'tx_1', date: `${y}-${m}-01`, type: 'income', categoryId: 'c_gaji', walletId: 'w_bca', amount: 7500000, note: 'Gaji Bulanan' },
      { id: 'tx_2', date: `${y}-${m}-03`, type: 'expense', categoryId: 'c_tagihan', walletId: 'w_bca', amount: 2000000, note: 'Listrik, Air & Internet' },
      { id: 'tx_3', date: `${y}-${m}-05`, type: 'transfer', walletId: 'w_bca', toWalletId: 'w_gopay', amount: 500000, note: 'Top up GOPAY' },
      { id: 'tx_4', date: `${y}-${m}-06`, type: 'expense', categoryId: 'c_makan', walletId: 'w_gopay', amount: 850000, note: 'Belanja & Makan Minggu 1' },
      { id: 'tx_5', date: `${y}-${m}-07`, type: 'expense', categoryId: 'c_transport', walletId: 'w_cash', amount: 600000, note: 'BBM & Servis Motor' },
      { id: 'tx_6', date: `${y}-${m}-08`, type: 'saving', categoryId: 'c_saldo', goalId: 'g_1', walletId: 'w_seabank', amount: 1000000, note: 'Sisihan Dana Darurat' }
    ];
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) { settled = true; reject(new Error('IndexedDB timeout')); }
      }, 400);
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(req.result); } };
        req.onerror = () => { if (!settled) { settled = true; clearTimeout(timer); reject(req.error); } };
        req.onblocked = () => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('IndexedDB blocked')); } };
      } catch (err) {
        if (!settled) { settled = true; clearTimeout(timer); reject(err); }
      }
    });
  }

  async function loadState() {
    let loaded = null;
    try {
      const db = await openDB();
      const val = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      if (val && val.wallets) loaded = val;
    } catch (_) {}

    if (!loaded) {
      try {
        const ls = localStorage.getItem('uwang_fallback_state');
        if (ls) {
          const parsed = JSON.parse(ls);
          if (parsed && parsed.wallets) loaded = parsed;
        }
      } catch (_) {}
    }

    if (!loaded) {
      loaded = JSON.parse(JSON.stringify(DEFAULT_STATE));
      loaded.transactions = seedSampleTransactions();
    }

    loaded.profile = Object.assign({}, DEFAULT_STATE.profile, loaded.profile || {});
    if (!Array.isArray(loaded.notes)) loaded.notes = [];
    if (!Array.isArray(loaded.goals)) loaded.goals = [];
    if (!Array.isArray(loaded.favorites)) loaded.favorites = [];
    if (loaded.profile.pinCode) {
      delete loaded.profile.pinCode;
    }
    if (!loaded.profile.pinEnabled && !loaded.profile.pinUserSet) {
      const defHash5 = await hashPin('12345');
      const defHash6 = await hashPin('123456');
      if (loaded.profile.pinHash === defHash5 || loaded.profile.pinHash === defHash6) {
        loaded.profile.pinHash = '';
      }
    }
    if (typeof loaded.updatedAt !== 'number') loaded.updatedAt = 0;
    await saveState(loaded, true);
    return loaded;
  }

  async function saveState(state, preserveTimestamp = false) {
    if (!preserveTimestamp || !state.updatedAt) {
      if (!preserveTimestamp) state.updatedAt = Date.now();
      else if (typeof state.updatedAt !== 'number') state.updatedAt = 0;
    }
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(state, STATE_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (_) {}
    try {
      localStorage.setItem('uwang_fallback_state', JSON.stringify(state));
    } catch (_) {}
  }

  function createFreshUserState(name = 'Sobat Uwang', email = '') {
    const fresh = JSON.parse(JSON.stringify(DEFAULT_STATE));
    fresh.updatedAt = 0;
    fresh.profile.name = name || 'Sobat Uwang';
    fresh.profile.email = (email || '').toLowerCase();
    fresh.wallets = fresh.wallets.map((w) => ({ ...w, balance: 0 }));
    fresh.goals = [];
    fresh.notes = [];
    fresh.transactions = [];
    return fresh;
  }

  async function clearLocalState() {
    try {
      const db = await openDB();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(STATE_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      });
    } catch (_) {}
    try {
      localStorage.removeItem('uwang_fallback_state');
    } catch (_) {}
  }

  window.Uwang.DB = {
    DEFAULT_STATE,
    createFreshUserState,
    clearLocalState,
    hashPin,
    verifyPin,
    validateImportedState,
    loadState,
    saveState
  };
})();
