(function () {
  window.Uwang = window.Uwang || {};

  function exportJSON(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const _now = new Date();
    const _localDate = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}-${String(_now.getDate()).padStart(2, '0')}`;
    a.download = `uwang-backup-${_localDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPDFReport() {
    window.print();
  }

  function loadSvgAsImage(svgString) {
    return new Promise((resolve) => {
      try {
        let fixed = svgString;
        if (!fixed.includes('xmlns=')) {
          fixed = fixed.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
        }
        const blob = new Blob([fixed], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          // Fallback to data URI
          const img2 = new Image();
          img2.onload = () => resolve(img2);
          img2.onerror = () => resolve(null);
          img2.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fixed);
        };
        img.src = url;
      } catch (e) {
        resolve(null);
      }
    });
  }

  function loadImageSrc(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawFallbackWalletMark(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y - 22, 26, 22);
    ctx.beginPath();
    ctx.moveTo(x + 17, y - 11);
    ctx.lineTo(x + 26, y - 11);
    ctx.stroke();
    ctx.restore();
  }

  async function exportReceiptPNG(state, yearMonth) {
    const fin = window.Uwang.Finance;
    const summary = fin.getMonthlySummary(state, yearMonth);
    const totalAsset = fin.getTotalAsset(state);
    const walletsToShow = state.wallets.slice(0, 14);
    const SCALE = 3;
    const krabsSrc = window.Uwang.Mascot && window.Uwang.Mascot.getKrabsDataUri
      ? window.Uwang.Mascot.getKrabsDataUri()
      : '';
    const [krabsImg, ...badgeImgs] = await Promise.all([
      loadImageSrc(krabsSrc),
      ...walletsToShow.map((w) => {
        const svg = window.Uwang.Icons && window.Uwang.Icons.getWalletBadge
          ? window.Uwang.Icons.getWalletBadge(w.name, 30 * SCALE)
          : '';
        return svg ? loadSvgAsImage(svg) : Promise.resolve(null);
      })
    ]);

    const W = 900;
    const extraH = Math.max(0, walletsToShow.length - 8) * 46;
    const H = 1200 + extraH;
    const canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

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

    if (krabsImg) {
      ctx.save();
      ctx.globalAlpha = 0.085;
      const wmSize = 390;
      ctx.drawImage(krabsImg, (W - wmSize) / 2 + 12, (H - wmSize) / 2 - 20, wmSize, wmSize);
      ctx.restore();
    }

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

    walletsToShow.forEach((w, idx) => {
      const img = badgeImgs[idx];
      if (img) {
        ctx.drawImage(img, 114, y - 24, 30, 30);
      } else {
        drawFallbackWalletMark(ctx, 116, y);
      }
      ctx.fillStyle = '#1E1E24';
      ctx.font = '24px sans-serif';
      ctx.fillText(w.name, 158, y);
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(fin.formatRupiah(w.balance, false), 520, y);
      y += 46;
    });

    // Tuan Krabs mascot + seamless speech bubble matching dashboard (#FFE64D)
    const bY = H - 162;
    if (krabsImg) {
      ctx.drawImage(krabsImg, 108, bY, 78, 78);
    }
    const bx = 208;
    const by = bY + 7;
    const bw = W - 270;
    const bh = 64;
    const br = 16;

    const brIos = 22;
    function traceSpeechBubble(ox, oy) {
      const x = bx + ox;
      const y = by + oy;
      ctx.beginPath();
      ctx.moveTo(x + brIos, y);
      ctx.lineTo(x + bw - brIos, y);
      ctx.quadraticCurveTo(x + bw, y, x + bw, y + brIos);
      ctx.lineTo(x + bw, y + bh - brIos);
      ctx.quadraticCurveTo(x + bw, y + bh, x + bw - brIos, y + bh);
      ctx.lineTo(x + 26, y + bh);
      // Authentic iOS curved sweeping bottom-left tail
      ctx.bezierCurveTo(x + 12, y + bh + 2, x - 4, y + bh + 4, x - 16, y + bh - 2);
      ctx.bezierCurveTo(x - 4, y + bh - 10, x, y + bh - 18, x, y + bh - 28);
      ctx.lineTo(x, y + brIos);
      ctx.quadraticCurveTo(x, y, x + brIos, y);
      ctx.closePath();
    }

    // Hard offset shadow (#1E1E24)
    traceSpeechBubble(4, 4);
    ctx.fillStyle = '#1E1E24';
    ctx.fill();

    // Dashboard stabilo yellow fill (#FFE64D) + crisp ink border
    traceSpeechBubble(0, 0);
    ctx.fillStyle = '#FFE64D';
    ctx.fill();
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#1E1E24';
    ctx.font = 'bold 23px sans-serif';
    ctx.fillText('Tuan Krabs: "Jangan boros, jaga uangmu!"', bx + 22, by + 40);

    ctx.fillStyle = '#5C5952';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Uwang ${window.Uwang.APP_VERSION || 'v1.1.0'} • © ${new Date().getFullYear()} Uwang Harianku`, 110, H - 52);

    const link = document.createElement('a');
    link.download = `uwang-struk-${yearMonth}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function exportExcel(state, yearMonth) {
    const fin = window.Uwang.Finance;
    const summary = fin.getMonthlySummary(state, yearMonth);
    const totalAsset = fin.getTotalAsset(state);
    const cur = fin.getCurrencyInfo(state);
    const monthTxs = fin.getMonthTransactions(state, yearMonth);
    const walletMap = Object.fromEntries((state.wallets || []).map((w) => [w.id, w.name]));
    const catMap = Object.fromEntries((state.categories || []).map((c) => [c.id, c.name]));

    const txRows = monthTxs.map((t) => `
      <tr>
        <td>${escHtml(t.date)}</td>
        <td>${escHtml(t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : t.type === 'saving' ? 'Saving' : 'Transfer')}</td>
        <td>${escHtml(walletMap[t.walletId] || '-')}</td>
        <td>${escHtml(t.type === 'transfer' ? (walletMap[t.toWalletId] || '-') : (catMap[t.categoryId] || 'Umum'))}</td>
        <td>${escHtml(t.note || '-')}</td>
        <td style="mso-number-format:'#,##0';">${Number(t.amount) || 0}</td>
      </tr>
    `).join('');

    const walletRows = (state.wallets || []).map((w) => `
      <tr>
        <td>${escHtml(w.name)}</td>
        <td style="mso-number-format:'#,##0';">${Number(w.balance) || 0}</td>
      </tr>
    `).join('');

    const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<style>
  body { font-family: Arial, sans-serif; }
  table { border-collapse: collapse; margin-bottom: 18px; }
  th, td { border: 1px solid #333; padding: 6px 10px; font-size: 11pt; }
  th { background: #FFD166; font-weight: bold; }
  h2 { margin: 10px 0 6px; }
</style>
</head>
<body>
  <h2>Laporan Keuangan Uwang Harianku (${escHtml(yearMonth)}) - Mata Uang: ${escHtml(cur.code)}</h2>
  <table>
    <tr><th>Ringkasan</th><th>Nilai (${escHtml(cur.symbol)})</th></tr>
    <tr><td>Total Aset</td><td style="mso-number-format:'#,##0';">${totalAsset}</td></tr>
    <tr><td>Pemasukan Bulan Ini</td><td style="mso-number-format:'#,##0';">${summary.income}</td></tr>
    <tr><td>Pengeluaran Bulan Ini</td><td style="mso-number-format:'#,##0';">${summary.expense}</td></tr>
    <tr><td>Tabungan / Saving</td><td style="mso-number-format:'#,##0';">${summary.saving}</td></tr>
    <tr><td>Arus Bersih</td><td style="mso-number-format:'#,##0';">${summary.net}</td></tr>
  </table>
  <h2>Saldo Dompet</h2>
  <table>
    <tr><th>Nama Dompet</th><th>Saldo (${escHtml(cur.symbol)})</th></tr>
    ${walletRows}
  </table>
  <h2>Daftar Transaksi (${escHtml(yearMonth)})</h2>
  <table>
    <tr><th>Tanggal</th><th>Jenis</th><th>Dompet</th><th>Kategori / Tujuan</th><th>Catatan</th><th>Nominal (${escHtml(cur.symbol)})</th></tr>
    ${txRows || '<tr><td colspan="6">Belum ada transaksi di bulan ini</td></tr>'}
  </table>
</body>
</html>`;

    const blob = new Blob(['﻿' + htmlDoc], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uwang-laporan-${yearMonth}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  window.Uwang.Export = {
    exportJSON,
    exportExcel,
    exportPDFReport,
    exportReceiptPNG
  };
})();
