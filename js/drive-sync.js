(function () {
  window.Uwang = window.Uwang || {};

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBRBXq3uQw3noZvKj1cPMymaRxtdKqA76s',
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
  let syncTimer = null;
  let onStatusChange = () => {};

  function setStatusListener(cb) {
    onStatusChange = cb;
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
          currentUser = user || null;
          if (user) {
            if (window.Uwang.AppState && window.Uwang.AppState.profile) {
              window.Uwang.AppState.profile.name = (user.displayName || '').split(' ')[0] || window.Uwang.AppState.profile.name;
              window.Uwang.AppState.profile.email = user.email || '';
              window.Uwang.DB.saveState(window.Uwang.AppState);
            }
            onStatusChange('connected', 'Cloud Terhubung');
            await syncWithDrive(window.Uwang.AppState, true);
          } else {
            onStatusChange('disconnected', 'Mode Lokal');
          }
        });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function signIn(state) {
    if (!fbAuth && !initGoogleAuth(state)) {
      onStatusChange('offline', 'Mode Lokal (Firebase aktif di HTTPS / online)');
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

  async function signOut() {
    try {
      if (fbAuth) await fbAuth.signOut();
    } catch (_) {}
    currentUser = null;
    onStatusChange('disconnected', 'Mode Offline (Lokal)');
  }

  async function syncWithDrive(state, checkRemoteFirst = false) {
    if (!currentUser || !fbDb || !navigator.onLine || !state) return false;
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
      onStatusChange('connected', 'Cloud Terhubung');
      return 'pushed';
    } catch (_) {
      onStatusChange('error', 'Sync Tertunda');
      return false;
    }
  }

  function scheduleBackgroundSync(state) {
    if (!currentUser || !fbDb) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncWithDrive(state, false);
    }, 1200);
  }

  window.Uwang.DriveSync = {
    isConnected: () => Boolean(currentUser),
    setStatusListener,
    initGoogleAuth,
    signIn,
    signOut,
    syncWithDrive,
    scheduleBackgroundSync
  };
})();
