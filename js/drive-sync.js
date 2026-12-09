(function () {
  window.Uwang = window.Uwang || {};

  const GOOGLE_CLIENT_ID = 'YOUR_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com';
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file openid profile email';
  const FOLDER_NAME = 'Data_Uwang_App';
  const FILE_NAME = 'uwang_backup.json';

  let accessToken = null;
  let tokenClient = null;
  let syncTimer = null;
  let onStatusChange = () => {};

  function getClientId() {
    return GOOGLE_CLIENT_ID && !GOOGLE_CLIENT_ID.startsWith('YOUR_GOOGLE') ? GOOGLE_CLIENT_ID : '';
  }

  function setStatusListener(cb) {
    onStatusChange = cb;
  }

  function initGoogleAuth(state) {
    const cid = getClientId();
    if (!cid || !window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      return false;
    }
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: DRIVE_SCOPE,
      callback: async (resp) => {
        if (resp && resp.access_token) {
          accessToken = resp.access_token;
          await fetchUserProfile();
          onStatusChange('connected', 'Drive Terhubung');
          await syncWithDrive(window.Uwang.AppState, true);
        } else {
          onStatusChange('error', 'Izin Google dibatalkan');
        }
      }
    });
    return true;
  }

  async function fetchUserProfile() {
    if (!accessToken) return;
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.ok) {
        const info = await res.json();
        if (window.Uwang.AppState && window.Uwang.AppState.profile) {
          window.Uwang.AppState.profile.name = info.given_name || info.name || window.Uwang.AppState.profile.name;
          window.Uwang.AppState.profile.email = info.email || '';
          window.Uwang.DB.saveState(window.Uwang.AppState);
        }
      }
    } catch (_) {}
  }

  function signIn(state) {
    const cid = getClientId();
    if (!cid) {
      onStatusChange('need_client_id', 'Isi GOOGLE_CLIENT_ID di js/drive-sync.js sebelum deploy ke GitHub Pages.');
      return false;
    }
    if (!tokenClient) {
      const ok = initGoogleAuth(state);
      if (!ok) {
        onStatusChange('offline', 'Offline / Google Auth belum termuat');
        return false;
      }
    }
    tokenClient.requestAccessToken({ prompt: 'select_account consent' });
    return true;
  }

  function signOut() {
    if (accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    }
    accessToken = null;
    onStatusChange('disconnected', 'Mode Offline (Lokal)');
  }

  async function driveFetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(options.headers || {})
      }
    });
    if (!res.ok) throw new Error(`Drive HTTP ${res.status}`);
    return res;
  }

  async function ensureAppFolder() {
    const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`);
    const data = await res.json();
    if (data.files && data.files.length > 0) return data.files[0].id;

    const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder'
      })
    });
    const created = await createRes.json();
    return created.id;
  }

  async function findBackupFile(folderId) {
    const q = encodeURIComponent(`name='${FILE_NAME}' and '${folderId}' in parents and trashed=false`);
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)`);
    const data = await res.json();
    return data.files && data.files.length > 0 ? data.files[0] : null;
  }

  async function uploadBackup(folderId, existingFileId, state) {
    const metadata = existingFileId
      ? { name: FILE_NAME }
      : { name: FILE_NAME, parents: [folderId] };

    const boundary = 'uwang_sync_boundary_2026';
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
      `${JSON.stringify(state)}\r\n--${boundary}--`;

    const url = existingFileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

    await driveFetch(url, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    });
  }

  async function syncWithDrive(state, checkRemoteFirst = false) {
    if (!accessToken || !navigator.onLine) return false;
    onStatusChange('syncing', 'Menyinkronkan...');
    try {
      const folderId = await ensureAppFolder();
      const remoteFile = await findBackupFile(folderId);
      if (checkRemoteFirst && remoteFile) {
        const dl = await driveFetch(`https://www.googleapis.com/drive/v3/files/${remoteFile.id}?alt=media`);
        const remoteState = await dl.json();
        if (remoteState && remoteState.updatedAt && remoteState.updatedAt > (state.updatedAt || 0)) {
          window.Uwang.AppState = remoteState;
          await window.Uwang.DB.saveState(remoteState);
          onStatusChange('connected', 'Drive Terhubung');
          return 'pulled';
        }
      }
      await uploadBackup(folderId, remoteFile ? remoteFile.id : null, state);
      onStatusChange('connected', 'Drive Terhubung');
      return 'pushed';
    } catch (_) {
      onStatusChange('error', 'Sync Tertunda');
      return false;
    }
  }

  function scheduleBackgroundSync(state) {
    if (!accessToken) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncWithDrive(state, false);
    }, 1500);
  }

  window.Uwang.DriveSync = {
    isConnected: () => Boolean(accessToken),
    setStatusListener,
    initGoogleAuth,
    signIn,
    signOut,
    syncWithDrive,
    scheduleBackgroundSync
  };
})();
