(function () {
  window.Uwang = window.Uwang || {};

  function formatRupiah(amount, privacyMode = false) {
    if (privacyMode) return 'Rp •••••••';
    const num = Math.round(Number(amount) || 0);
    const sign = num < 0 ? '-' : '';
    return `${sign}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
  }

  function evalMiniCalc(expr) {
    const cleaned = String(expr || '').replace(/[^0-9+\-*/.()]/g, '');
    if (!cleaned) return 0;
    try {
      // Safe arithmetic evaluator without eval()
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
      // tx.type === 'transfer' sengaja TIDAK dihitung ke income/expense!
    }
    return { income, expense, saving, byCategory, list };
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

  window.Uwang.Finance = {
    formatRupiah,
    evalMiniCalc,
    getTotalAsset,
    getMonthTransactions,
    getMonthlySummary,
    getPaydayInfo,
    getBudgetStatus,
    applyTransaction,
    deleteTransaction
  };
})();
