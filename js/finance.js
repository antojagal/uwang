(function () {
  window.Uwang = window.Uwang || {};

  const CURRENCIES = {
    IDR: { code: 'IDR', symbol: 'Rp', locale: 'id-ID', decimals: 0, label: 'Rupiah (Rp)' },
    USD: { code: 'USD', symbol: '$', locale: 'en-US', decimals: 2, label: 'US Dollar ($)' },
    SGD: { code: 'SGD', symbol: 'S$', locale: 'en-SG', decimals: 2, label: 'Singapore Dollar (S$)' },
    MYR: { code: 'MYR', symbol: 'RM', locale: 'ms-MY', decimals: 2, label: 'Ringgit (RM)' },
    JPY: { code: 'JPY', symbol: '¥', locale: 'ja-JP', decimals: 0, label: 'Yen (¥)' },
    EUR: { code: 'EUR', symbol: '€', locale: 'de-DE', decimals: 2, label: 'Euro (€)' }
  };

  function getCurrencyInfo(state, overrideCode) {
    const code = overrideCode || (state && state.profile && state.profile.currency) || (window.Uwang.AppState && window.Uwang.AppState.profile && window.Uwang.AppState.profile.currency) || 'IDR';
    return CURRENCIES[code] || CURRENCIES.IDR;
  }

  function formatRupiah(amount, privacyMode = false, currencyCode) {
    const cur = getCurrencyInfo(null, currencyCode);
    if (privacyMode) return `${cur.symbol} •••••••`;
    const num = Number(amount) || 0;
    const sign = num < 0 ? '-' : '';
    const absVal = Math.abs(num);
    const formatted = cur.decimals === 0
      ? Math.round(absVal).toLocaleString(cur.locale)
      : absVal.toLocaleString(cur.locale, { minimumFractionDigits: 0, maximumFractionDigits: cur.decimals });
    return cur.symbol === '$' || cur.symbol === '¥' || cur.symbol === '€'
      ? `${sign}${cur.symbol}${formatted}`
      : `${sign}${cur.symbol} ${formatted}`;
  }

  function formatCompact(amount, currencyCode) {
    const cur = getCurrencyInfo(null, currencyCode);
    const val = Math.abs(Number(amount) || 0);
    if (val === 0) return `${cur.symbol} 0`;
    if (cur.code === 'IDR') {
      if (val >= 1e9) return `Rp ${(val / 1e9).toFixed(1).replace('.0', '')}M`;
      if (val >= 1e6) return `Rp ${(val / 1e6).toFixed(1).replace('.0', '')}jt`;
      if (val >= 1e3) return `Rp ${Math.round(val / 1e3)}rb`;
      return `Rp ${Math.round(val)}`;
    }
    if (val >= 1e6) return `${cur.symbol}${(val / 1e6).toFixed(1).replace('.0', '')}M`;
    if (val >= 1e3) return `${cur.symbol}${(val / 1e3).toFixed(1).replace('.0', '')}k`;
    return `${cur.symbol}${Math.round(val)}`;
  }

  function evalMiniCalc(expr) {
    const cleaned = String(expr || '').replace(/[^0-9+\-*/.()]/g, '');
    if (!cleaned) return 0;
    try {
      const tokens = cleaned.match(/(\d+(\.\d+)?|[+\-*/()])/g);
      if (!tokens) return 0;
      let pos = 0;
      function parseExpr() {
        let left = parseTerm();
        while (tokens[pos] === '+' || tokens[pos] === '-') {
          const op = tokens[pos++];
          const right = parseTerm();
          left = op === '+' ? left + right : left - right;
        }
        return left;
      }
      function parseTerm() {
        let left = parseFactor();
        while (tokens[pos] === '*' || tokens[pos] === '/') {
          const op = tokens[pos++];
          const right = parseFactor();
          left = op === '*' ? left * right : (right === 0 ? 0 : left / right);
        }
        return left;
      }
      function parseFactor() {
        if (tokens[pos] === '(') {
          pos++;
          const val = parseExpr();
          if (tokens[pos] === ')') pos++;
          return val;
        }
        if (tokens[pos] === '-') {
          pos++;
          return -parseFactor();
        }
        return parseFloat(tokens[pos++]) || 0;
      }
      const result = parseExpr();
      return Number.isFinite(result) ? Math.max(0, Math.round(result)) : 0;
    } catch (_) {
      return 0;
    }
  }

  function getTotalAsset(state) {
    return (state.wallets || []).reduce((sum, w) => sum + (Number(w.balance) || 0), 0);
  }

  function getMonthTransactions(state, yearMonth) {
    return (state.transactions || []).filter((t) => (t.date || '').startsWith(yearMonth));
  }

  function getMonthlySummary(state, yearMonth) {
    const list = getMonthTransactions(state, yearMonth);
    let income = 0;
    let expense = 0;
    let saving = 0;
    const byCategory = {};

    for (const tx of list) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') income += amt;
      else if (tx.type === 'expense') {
        expense += amt;
        byCategory[tx.categoryId] = (byCategory[tx.categoryId] || 0) + amt;
      } else if (tx.type === 'saving') {
        saving += amt;
      }
    }
    return { income, expense, saving, byCategory, list };
  }

  function getDailySeries(state, yearMonth) {
    const [yr, mo] = yearMonth.split('-').map(Number);
    const daysInMonth = new Date(yr, mo, 0).getDate();
    const list = getMonthTransactions(state, yearMonth);
    const buckets = [
      { label: '1-5', start: 1, end: 5 },
      { label: '6-10', start: 6, end: 10 },
      { label: '11-15', start: 11, end: 15 },
      { label: '16-20', start: 16, end: 20 },
      { label: '21-25', start: 21, end: 25 },
      { label: `26-${daysInMonth}`, start: 26, end: daysInMonth }
    ];
    return buckets.map((b) => {
      let income = 0;
      let expense = 0;
      let saving = 0;
      for (const tx of list) {
        const day = Number((tx.date || '').split('-')[2]) || 1;
        if (day >= b.start && day <= b.end) {
          const amt = Number(tx.amount) || 0;
          if (tx.type === 'income') income += amt;
          else if (tx.type === 'expense') expense += amt;
          else if (tx.type === 'saving') saving += amt;
        }
      }
      return { label: b.label, income, expense, saving };
    });
  }

  function getPaydayInfo(state, yearMonth) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const targetDay = state.profile.paydayEndOfMonth
      ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
      : Math.min(31, Math.max(1, Number(state.profile.paydayDay) || 25));

    let nextPayday = new Date(now.getFullYear(), now.getMonth(), Math.min(targetDay, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()));
    if (nextPayday <= today) {
      const nextM = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const maxD = new Date(nextM.getFullYear(), nextM.getMonth() + 1, 0).getDate();
      nextPayday = new Date(nextM.getFullYear(), nextM.getMonth(), state.profile.paydayEndOfMonth ? maxD : Math.min(targetDay, maxD));
    }
    const daysLeft = Math.max(1, Math.ceil((nextPayday - today) / (1000 * 60 * 60 * 24)));

    const summary = getMonthlySummary(state, yearMonth);
    const totalBudgetLimit = state.categories
      .filter((c) => c.type === 'expense')
      .reduce((s, c) => s + (Number(c.limit) || 0), 0);
    const remainingBudget = Math.max(0, totalBudgetLimit - summary.expense);
    const safeDaily = Math.floor(remainingBudget / daysLeft);

    return { daysLeft, nextPayday, totalBudgetLimit, remainingBudget, safeDaily };
  }

  function getBudgetStatus(spent, limit) {
    if (!limit || limit <= 0) return { pct: 0, label: 'Aman', cls: 'status-safe' };
    const pct = Math.round((spent / limit) * 100);
    if (pct >= 100) return { pct, label: 'Overbudget', cls: 'status-over' };
    if (pct >= 76) return { pct, label: 'Waspada', cls: 'status-warn' };
    return { pct, label: 'Aman', cls: 'status-safe' };
  }

  function applyTransaction(state, tx) {
    const amt = Math.max(0, Math.round(Number(tx.amount) || 0));
    if (amt <= 0) return false;
    const newTx = {
      id: tx.id || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: tx.date || new Date().toISOString().slice(0, 10),
      createdAt: tx.createdAt || Date.now(),
      type: tx.type,
      categoryId: tx.categoryId || '',
      walletId: tx.walletId,
      toWalletId: tx.toWalletId || '',
      goalId: tx.goalId || '',
      amount: amt,
      note: tx.note || ''
    };

    const srcWallet = state.wallets.find((w) => w.id === newTx.walletId);
    if (!srcWallet) return false;

    if (newTx.type === 'income') {
      srcWallet.balance += amt;
    } else if (newTx.type === 'expense') {
      srcWallet.balance -= amt;
    } else if (newTx.type === 'saving') {
      srcWallet.balance -= amt;
      if (newTx.goalId) {
        const g = state.goals.find((x) => x.id === newTx.goalId);
        if (g) g.saved += amt;
      }
    } else if (newTx.type === 'transfer') {
      const dstWallet = state.wallets.find((w) => w.id === newTx.toWalletId);
      if (!dstWallet || dstWallet.id === srcWallet.id) return false;
      srcWallet.balance -= amt;
      dstWallet.balance += amt;
    }

    state.transactions.unshift(newTx);
    return newTx;
  }

  function deleteTransaction(state, txId) {
    const idx = state.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) return false;
    const tx = state.transactions[idx];
    const amt = Number(tx.amount) || 0;
    const srcWallet = state.wallets.find((w) => w.id === tx.walletId);

    if (srcWallet) {
      if (tx.type === 'income') srcWallet.balance -= amt;
      else if (tx.type === 'expense') srcWallet.balance += amt;
      else if (tx.type === 'saving') {
        srcWallet.balance += amt;
        if (tx.goalId) {
          const g = state.goals.find((x) => x.id === tx.goalId);
          if (g) g.saved = Math.max(0, g.saved - amt);
        }
      } else if (tx.type === 'transfer') {
        const dstWallet = state.wallets.find((w) => w.id === tx.toWalletId);
        srcWallet.balance += amt;
        if (dstWallet) dstWallet.balance -= amt;
      }
    }
    state.transactions.splice(idx, 1);
    return true;
  }

  function editTransaction(state, txId, updates) {
    const idx = state.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) return false;
    const oldTx = { ...state.transactions[idx] };
    // Reverse old effect
    deleteTransaction(state, txId);
    // Apply updated transaction preserving id & createdAt
    const merged = {
      ...oldTx,
      ...updates,
      id: oldTx.id,
      createdAt: oldTx.createdAt || Date.now()
    };
    const res = applyTransaction(state, merged);
    if (!res) {
      // Rollback if invalid
      applyTransaction(state, oldTx);
      return false;
    }
    return res;
  }

  function hasTxInLast24Hours(state) {
    const txs = state.transactions || [];
    if (txs.length === 0) return { needsReminder: true, hoursSinceLast: 24 };
    const now = Date.now();
    let latestMs = 0;
    for (const tx of txs) {
      let ms = Number(tx.createdAt) || 0;
      if (!ms && tx.date) {
        const parsed = Date.parse(`${tx.date}T12:00:00`);
        if (!Number.isNaN(parsed)) ms = parsed;
      }
      if (ms > latestMs) latestMs = ms;
    }
    if (!latestMs) return { needsReminder: true, hoursSinceLast: 24 };
    const diffHours = (now - latestMs) / (1000 * 60 * 60);
    return { needsReminder: diffHours >= 24, hoursSinceLast: Math.floor(diffHours) };
  }

  window.Uwang.Finance = {
    CURRENCIES,
    getCurrencyInfo,
    formatRupiah,
    formatCompact,
    evalMiniCalc,
    getTotalAsset,
    getMonthTransactions,
    getMonthlySummary,
    getDailySeries,
    getPaydayInfo,
    getBudgetStatus,
    applyTransaction,
    deleteTransaction,
    editTransaction,
    hasTxInLast24Hours
  };
})();
