(function () {
  window.Uwang = window.Uwang || {};

  const ADMIN_EMAIL = 'imammamim06@gmail.com';
  const ADMIN_WA = '6281776372342';

  const FIREBASE_CONFIG = {
    apiKey: ['AIza', 'SyBRBXq3uQw3noZv', 'Kj1cPMymaRxtdKqA76s'].join(''),
    authDomain: 'uwangapp.firebaseapp.com',
    projectId: 'uwangapp',
    storageBucket: 'uwangapp.firebasestorage.app',
    messagingSenderId: '995191021048',
    appId: '1:995191021048:web:24b94ef181543c26c28a0d'
  };

  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;
  let accessStatus = 'guest';
  let authReady = false; // 'guest' | 'approved' | 'pending' | 'rejected'
  let syncTimer = null;
  let onStatusChange = () => {};

  function setStatusListener(cb) {
    onStatusChange = cb;
  }

  function isAdmin() {
    return Boolean(currentUser && (currentUser.email || '').toLowerCase() === ADMIN_EMAIL);
  }

  function getCachedAccess(email) {
    try {
      return email ? localStorage.getItem(`uwang_access_cache_${email}`) : null;
    } catch (_) {
      return null;
    }
  }

  function setCachedAccess(email, status) {
    try {
      if (email && status) localStorage.setItem(`uwang_access_cache_${email}`, status);
    } catch (_) {}
  }

  async function checkUserAccess(user) {
    if (!user || !fbDb) return { status: 'guest', isAdmin: false };
    const email = (user.email || '').toLowerCase();
    if (email === ADMIN_EMAIL) {
      setCachedAccess(email, 'approved');
      return { status: 'approved', isAdmin: true };
    }
    try {
      const allowSnap = await fbDb.collection('allowed_users').doc(email).get();
      if (allowSnap.exists) {
        const d = allowSnap.data() || {};
        const st = d.active === true ? 'approved' : 'rejected';
        setCachedAccess(email, st);
        return { status: st, isAdmin: false };
      }
      await fbDb.collection('access_requests').doc(user.uid).set({
        uid: user.uid,
        email,
        name: user.displayName || 'Pengguna Baru',
        status: 'pending',
        requestedAt: Date.now()
      }, { merge: true });
      setCachedAccess(email, 'pending');
      return { status: 'pending', isAdmin: false };
    } catch (_) {
      const cached = getCachedAccess(email);
      if (cached === 'approved') return { status: 'approved', isAdmin: false };
      return { status: cached === 'rejected' ? 'rejected' : 'pending', isAdmin: false };
    }
  }

  function getWhatsAppApprovalUrl() {
    const email = (currentUser && currentUser.email) || '-';
    const name = (currentUser && currentUser.displayName) || 'Pengguna Baru';
    const text = `Halo Admin Uwang Harianku, saya ingin mengajukan izin akses aplikasi.\nNama: ${name}\nEmail: ${email}`;
    return `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(text)}`;
  }

  async function listAccessRequests() {
    if (!isAdmin() || !fbDb) return [];
    try {
      const snap = await fbDb.collection('access_requests').orderBy('requestedAt', 'desc').limit(50).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (_) {
      return [];
    }
  }

  async function approveUser(uid, email, name) {
    if (!isAdmin() || !fbDb || !email) return false;
    const cleanEmail = email.toLowerCase();
    await fbDb.collection('allowed_users').doc(cleanEmail).set({
      active: true,
      uid: uid || '',
      email: cleanEmail,
      name: name || '',
      approvedAt: Date.now()
    }, { merge: true });
    if (uid) {
      await fbDb.collection('access_requests').doc(uid).set({
        status: 'approved',
        updatedAt: Date.now()
      }, { merge: true });
    }
    return true;
  }

  async function rejectUser(uid, email) {
    if (!isAdmin() || !fbDb || !email) return false;
    const cleanEmail = email.toLowerCase();
    await fbDb.collection('allowed_users').doc(cleanEmail).set({
      active: false,
      uid: uid || '',
      email: cleanEmail,
      updatedAt: Date.now()
    }, { merge: true });
    if (uid) {
      await fbDb.collection('access_requests').doc(uid).set({
        status: 'rejected',
        updatedAt: Date.now()
      }, { merge: true });
    }
    return true;
  }

  function initGoogleAuth(state) {
    if (!window.firebase || !window.firebase.auth || !window.firebase.firestore) {
      return false;
    }
    try {
      if (!fbApp) {
        fbApp = window.firebase.apps && window.firebase.apps.length
          ? window.firebase.app()
          : window.firebase.initializeApp(FIREBASE_CONFIG);
        fbAuth = window.firebase.auth();
        fbDb = window.firebase.firestore();

        fbAuth.onAuthStateChanged(async (user) => {
          authReady = true;
          currentUser = user || null;
          if (user) {
            try { localStorage.setItem('uwang_google_connected', '1'); } catch (_) {}
            const access = await checkUserAccess(user);
            accessStatus = access.status;
            if (access.status === 'approved') {
              if (window.Uwang.AppState && window.Uwang.AppState.profile) {
                window.Uwang.AppState.profile.name = (user.displayName || '').split(' ')[0] || window.Uwang.AppState.profile.name;
                window.Uwang.AppState.profile.email = user.email || '';
                window.Uwang.DB.saveState(window.Uwang.AppState);
              }
              onStatusChange('connected', 'Cloud Terhubung');
              await syncWithDrive(window.Uwang.AppState, true);
            } else {
              onStatusChange('access_update', access.status === 'rejected' ? 'Akses ditolak Admin' : 'Menunggu persetujuan Admin');
            }
          } else {
            accessStatus = 'guest';
            try { localStorage.removeItem('uwang_google_connected'); } catch (_) {}
            onStatusChange('disconnected', 'Belum Login');
          }
        });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function recheckAccess() {
    if (!currentUser) return 'guest';
    const access = await checkUserAccess(currentUser);
    accessStatus = access.status;
    if (access.status === 'approved') {
      onStatusChange('connected', 'Akses disetujui! Selamat datang!');
      await syncWithDrive(window.Uwang.AppState, true);
    } else {
      onStatusChange('access_update', access.status === 'rejected' ? 'Akses ditolak Admin' : 'Masih menunggu persetujuan Admin');
    }
    return accessStatus;
  }

  async function signIn(state) {
    if (!fbAuth && !initGoogleAuth(state)) {
      onStatusChange('offline', 'Sinkronisasi Google Drive aktif saat dibuka di HTTPS (GitHub Pages)');
      return false;
    }
    try {
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await fbAuth.signInWithPopup(provider);
      return true;
    } catch (err) {
      if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
        try {
          const provider = new window.firebase.auth.GoogleAuthProvider();
          await fbAuth.signInWithRedirect(provider);
          return true;
        } catch (_) {}
      }
      onStatusChange('error', 'Login Google dibatalkan atau domain belum diizinkan');
      return false;
    }
  }

  function getLocalDateKey(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  async function saveDailySnapshot(payload) {
    if (!currentUser || accessStatus !== 'approved' || !fbDb || !payload) return false;
    const dateKey = getLocalDateKey();
    const cacheKey = `uwang_last_daily_backup_${currentUser.uid}`;
    try {
      if (localStorage.getItem(cacheKey) === dateKey) return false;
    } catch (_) {}
    try {
      const dailyCol = fbDb.collection('users').doc(currentUser.uid).collection('daily_backups');
      await dailyCol.doc(dateKey).set({
        date: dateKey,
        savedAt: Date.now(),
        data: payload
      });
      try { localStorage.setItem(cacheKey, dateKey); } catch (_) {}
      // Trim older snapshots beyond 30 days
      const snap = await dailyCol.orderBy('date', 'desc').get();
      if (snap.docs.length > 30) {
        const toDelete = snap.docs.slice(30);
        await Promise.all(toDelete.map((d) => d.ref.delete().catch(() => {})));
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function listDailyBackups() {
    if (!currentUser || accessStatus !== 'approved' || !fbDb) return [];
    try {
      const snap = await fbDb.collection('users').doc(currentUser.uid).collection('daily_backups')
        .orderBy('date', 'desc').limit(30).get();
      return snap.docs.map((d) => {
        const v = d.data() || {};
        return {
          date: v.date || d.id,
          savedAt: v.savedAt || 0,
          txCount: (v.data && Array.isArray(v.data.transactions)) ? v.data.transactions.length : 0,
          walletCount: (v.data && Array.isArray(v.data.wallets)) ? v.data.wallets.length : 0
        };
      });
    } catch (_) {
      return [];
    }
  }

  async function restoreDailyBackup(dateKey) {
    if (!currentUser || accessStatus !== 'approved' || !fbDb || !dateKey) return null;
    try {
      const doc = await fbDb.collection('users').doc(currentUser.uid).collection('daily_backups').doc(dateKey).get();
      if (!doc.exists) return null;
      const v = doc.data() || {};
      return v.data || null;
    } catch (_) {
      return null;
    }
  }

  async function signOut() {
    const prevEmail = currentUser && currentUser.email ? currentUser.email.toLowerCase() : '';
    try {
      if (fbAuth) await fbAuth.signOut();
    } catch (_) {}
    currentUser = null;
    accessStatus = 'guest';
    try {
      localStorage.removeItem('uwang_google_connected');
      if (prevEmail) localStorage.removeItem(`uwang_access_cache_${prevEmail}`);
    } catch (_) {}
    onStatusChange('disconnected', 'Keluar dari akun Google');
  }

  async function verifyEmailForPinReset(state) {
    if (!fbAuth && !initGoogleAuth(state)) {
      return { ok: false, reason: 'Sinkronisasi Google Drive aktif saat dibuka di HTTPS (GitHub Pages).' };
    }
    try {
      const provider = new window.firebase.auth.GoogleAuthProvider();
      const targetEmail = (currentUser && currentUser.email) || (state && state.profile && state.profile.email) || '';
      if (targetEmail) {
        provider.setCustomParameters({ login_hint: targetEmail, prompt: 'select_account' });
      } else {
        provider.setCustomParameters({ prompt: 'select_account' });
      }
      let verifiedEmail = '';
      if (currentUser) {
        const res = await currentUser.reauthenticateWithPopup(provider);
        verifiedEmail = (res && res.user && res.user.email) || currentUser.email || '';
      } else {
        const res = await fbAuth.signInWithPopup(provider);
        verifiedEmail = (res && res.user && res.user.email) || '';
      }
      if (targetEmail && verifiedEmail && verifiedEmail.toLowerCase() !== targetEmail.toLowerCase()) {
        return { ok: false, reason: `Email harus sama dengan akun terhubung (${targetEmail}).` };
      }
      return { ok: true, email: verifiedEmail };
    } catch (_) {
      return { ok: false, reason: 'Verifikasi email Google dibatalkan atau domain belum diizinkan.' };
    }
  }

  async function syncWithDrive(state, checkRemoteFirst = false) {
    if (!currentUser || accessStatus !== 'approved' || !fbDb || !navigator.onLine || !state) return false;
    onStatusChange('syncing', 'Menyinkronkan...');
    try {
      const docRef = fbDb.collection('users').doc(currentUser.uid).collection('uwang').doc('backup');
      if (checkRemoteFirst) {
        const snap = await docRef.get();
        if (snap.exists) {
          const remoteState = snap.data();
          if (remoteState && remoteState.updatedAt && remoteState.updatedAt > (state.updatedAt || 0)) {
            window.Uwang.AppState = remoteState;
            await window.Uwang.DB.saveState(remoteState);
            onStatusChange('pulled', 'Data Cloud dipulihkan!');
            return 'pulled';
          }
        }
      }
      const payload = JSON.parse(JSON.stringify(state));
      await docRef.set(payload, { merge: true });
      await saveDailySnapshot(payload);
      onStatusChange('connected', 'Cloud Terhubung');
      return 'pushed';
    } catch (_) {
      onStatusChange('error', 'Sync Tertunda');
      return false;
    }
  }

  function scheduleBackgroundSync(state) {
    if (!currentUser || accessStatus !== 'approved' || !fbDb) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncWithDrive(state, false);
    }, 1200);
  }

  window.Uwang.DriveSync = {
    isConnected: () => Boolean(currentUser),
    isAuthReady: () => authReady,
    isAdmin,
    getAccessStatus: () => accessStatus,
    getCurrentUser: () => currentUser,
    getConnectedEmail: () => (currentUser && currentUser.email) || '',
    getWhatsAppApprovalUrl,
    listAccessRequests,
    approveUser,
    rejectUser,
    recheckAccess,
    setStatusListener,
    initGoogleAuth,
    signIn,
    signOut,
    verifyEmailForPinReset,
    syncWithDrive,
    listDailyBackups,
    restoreDailyBackup,
    scheduleBackgroundSync
  };
})();
