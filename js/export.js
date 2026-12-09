(function () {
  window.Uwang = window.Uwang || {};

  function exportJSON(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uwang-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPDFReport() {
    window.print();
  }

  function drawWalletMark(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y - 18, 24, 18);
    ctx.beginPath();
    ctx.moveTo(x + 16, y - 9);
    ctx.lineTo(x + 24, y - 9);
    ctx.stroke();
    ctx.restore();
  }

  function exportReceiptPNG(state, yearMonth) {
    const fin = window.Uwang.Finance;
    const summary = fin.getMonthlySummary(state, yearMonth);
    const totalAsset = fin.getTotalAsset(state);

    const W = 900;
    const H = 1120;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FDF9EC';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#E5DEC9';
    ctx.lineWidth = 2;
    for (let y = 70; y < H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#F28B82';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(78, H);
    ctx.stroke();

    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    ctx.fillStyle = '#FFE64D';
    ctx.fillRect(105, 58, 505, 52);
    ctx.fillStyle = '#1E1E24';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('UWANG — STRUK BULANAN', 115, 98);

    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#5C5952';
    ctx.fillText(`Periode: ${yearMonth}  |  Pemilik: ${state.profile.name}`, 110, 148);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(105, 178, W - 165, 130);
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 4;
    ctx.strokeRect(105, 178, W - 165, 130);

    ctx.fillStyle = '#5C5952';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('TOTAL ASET SAAT INI', 130, 218);
    ctx.fillStyle = '#FFE64D';
    ctx.fillRect(128, 232, 380, 48);
    ctx.fillStyle = '#1E1E24';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(fin.formatRupiah(totalAsset, false), 134, 270);

    let y = 360;
    const rows = [
      ['Total Pemasukan', fin.formatRupiah(summary.income, false), '#2A9D8F'],
      ['Total Pengeluaran', fin.formatRupiah(summary.expense, false), '#E63946'],
      ['Total Saving / Tabungan', fin.formatRupiah(summary.saving, false), '#3A86FF']
    ];
    for (const [label, val, col] of rows) {
      ctx.fillStyle = '#1E1E24';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(label, 110, y);
      ctx.fillStyle = col;
      ctx.fillText(val, 520, y);
      y += 54;
    }

    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(105, y);
    ctx.lineTo(W - 60, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 50;

    ctx.fillStyle = '#1E1E24';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Rincian Dompet:', 110, y);
    y += 48;
    for (const w of state.wallets.slice(0, 8)) {
      drawWalletMark(ctx, 118, y);
      ctx.fillStyle = '#1E1E24';
      ctx.font = '24px sans-serif';
      ctx.fillText(w.name, 154, y);
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(fin.formatRupiah(w.balance, false), 520, y);
      y += 44;
    }

    ctx.fillStyle = '#E63946';
    ctx.font = 'italic bold 24px sans-serif';
    ctx.fillText('Catatan Tuan Krabs: "Jangan boros, jaga uangmu!"', 110, H - 84);
    ctx.fillStyle = '#5C5952';
    ctx.font = '18px sans-serif';
    ctx.fillText('Uwang v1.0.0 • © 2026 Uwang — Buku Catatan Keuangan', 110, H - 52);

    const link = document.createElement('a');
    link.download = `uwang-struk-${yearMonth}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  window.Uwang.Export = {
    exportJSON,
    exportPDFReport,
    exportReceiptPNG
  };
})();
