// Chay trong moi frame cua https://ngt.his.medicalsaigon.com/* (bao gom SearchMedicalRecord va iframe HTMLTicket).
// Ho tro 2 chieu: Doc du lieu LIVE tu HIS -> viewer.html va Day du lieu da sua nguoc lai vao form HIS.
(function () {
  const SLOTS = 12;

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return true;
    const st = window.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden';
  }

  function isGmhsTable(tbl) {
    if (!tbl) return false;
    const txt = (tbl.textContent || '') + ' ' + (document.body ? document.body.textContent.slice(0, 1500) : '');
    return /phiếu\s*gây\s*mê\s*hồi\s*sức/i.test(txt) || (/đánh\s*giá\s*trước\s*mổ/i.test(txt) && /nhiệt\s*độ/i.test(txt));
  }

  function findGmhsTable() {
    const tables = [...document.querySelectorAll('table.data-table')];
    for (const t of tables) {
      if (isGmhsTable(t)) return t;
    }
    if (/\/file\/HTMLTicket/i.test(location.pathname) && tables[0]) return tables[0];
    return null;
  }

  // Doc gia tri LIVE cua mot cell/node (giu nguyen cung dong cho .body-row.flex / display:flex row)
  function readLiveText(node, skipEl) {
    if (!node || node === skipEl) return '';
    if (node.nodeType === 3) return node.nodeValue || '';
    if (node.nodeType !== 1) return '';
    const tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BUTTON' || tag === 'NOSCRIPT') return '';
    if (!isVisible(node)) return '';
    if (tag === 'TEXTAREA') return ' ' + (node.value || '').trim() + ' ';
    if (tag === 'INPUT') {
      const type = (node.type || 'text').toLowerCase();
      if (type === 'hidden' || type === 'button' || type === 'submit') return '';
      if (type === 'checkbox' || type === 'radio') return node.checked ? ' [x] ' : ' ';
      return ' ' + (node.value || '').trim() + ' ';
    }
    if (tag === 'SELECT') {
      const opt = node.options[node.selectedIndex];
      return ' ' + (opt ? opt.textContent.trim() : (node.value || '').trim()) + ' ';
    }
    if (tag === 'BR') return '\n';

    const st = window.getComputedStyle(node);
    const isRowFlex = (st.display === 'flex' || st.display === 'inline-flex') && !/^column/.test(st.flexDirection || '');
    const isGrid = st.display === 'grid' || st.display === 'inline-grid';
    const isHorizontalContainer = isRowFlex || isGrid || tag === 'TR';

    let out = '';
    for (const child of node.childNodes) {
      let piece = readLiveText(child, skipEl);
      if (!piece) continue;
      if (isHorizontalContainer && child.nodeType === 1) {
        // Trong hang ngang (flex row / grid / tr), giu cac o con tren cung 1 dong de khong tach Nhan : Gia tri
        piece = piece.replace(/\s*\n+\s*/g, ' ').trim();
        if (piece) out += (out ? ' ' : '') + piece;
      } else {
        out += piece;
      }
    }

    const isBlock = /^(DIV|P|TR|LI|H[1-6]|SECTION|HEADER|FOOTER|TABLE)$/.test(tag) && st.display !== 'inline' && st.display !== 'inline-block';
    return isBlock ? '\n' + out + '\n' : out;
  }

  // Tach toan bo text truoc bang (header) va sau bang (footer) khong phu thuoc cau truc long nhau cua DOM
  function splitBeforeAfterTable(root, tbl) {
    const before = [];
    const after = [];
    let state = 'before';

    function walk(node) {
      if (!node) return;
      if (node === tbl) {
        state = 'after';
        return;
      }
      if (node.nodeType === 1 && node.contains(tbl)) {
        for (const child of node.childNodes) walk(child);
        return;
      }
      const txt = readLiveText(node, tbl);
      const lines = txt.split('\n').map((s) => s.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
      if (state === 'before') before.push(...lines);
      else after.push(...lines);
    }

    walk(root);
    return { before, after };
  }

  function getSingleEditable(td) {
    if (!td) return null;
    const controls = [...td.querySelectorAll('textarea, input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio])')];
    if (controls.length === 1) return controls[0];
    const ta = td.querySelector('textarea');
    if (ta) return ta;
    return controls[0] || null;
  }

  function cellLiveValue(td) {
    if (!td) return '';
    const controls = [...td.querySelectorAll('textarea, input:not([type=hidden]):not([type=button]), select')];
    if (controls.length === 1 && controls[0].type !== 'checkbox' && controls[0].type !== 'radio') {
      const c = controls[0];
      if (c.tagName === 'SELECT') {
        const opt = c.options[c.selectedIndex];
        return (opt ? opt.textContent : c.value || '').trim();
      }
      return (c.value || '').trim();
    }
    return readLiveText(td).replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
  }

  function hasEditableControl(td) {
    return !!td.querySelector('textarea, input:not([type=hidden]):not([type=button]), select');
  }

  // Ghi gia tri vao input/textarea bang native setter + phat su kien de framework HIS nhan biet
  function setControlValue(el, value) {
    if (!el) return false;
    const valStr = value == null ? '' : String(value);
    if (el.disabled || el.readOnly) return false;
    if (el.value === valStr) return false;
    const proto = el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) desc.set.call(el, valStr);
    else el.value = valStr;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
  }

  function imgToDataUrl(img) {
    try {
      if (!img || !img.complete || !img.naturalWidth) return '';
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/png');
    } catch {
      return img && img.src ? img.src : '';
    }
  }

  function buildTableMatrix(tbl) {
    const matrix = [];
    const rows = [...tbl.rows];
    rows.forEach((tr, rIdx) => {
      if (!matrix[rIdx]) matrix[rIdx] = [];
      let cIdx = 0;
      for (const td of tr.cells) {
        while (matrix[rIdx][cIdx]) cIdx++;
        const rs = Math.max(1, td.rowSpan || 1);
        const cs = Math.max(1, td.colSpan || 1);
        const entry = {
          td,
          r: rIdx,
          c: cIdx,
          rs,
          cs,
          text: cellLiveValue(td),
          editable: hasEditableControl(td)
        };
        for (let dr = 0; dr < rs; dr++) {
          if (!matrix[rIdx + dr]) matrix[rIdx + dr] = [];
          for (let dc = 0; dc < cs; dc++) {
            matrix[rIdx + dr][cIdx + dc] = { ...entry, isOrigin: dr === 0 && dc === 0 };
          }
        }
        cIdx += cs;
      }
    });
    const maxCols = matrix.reduce((m, row) => Math.max(m, row.length), 0);
    return { matrix, rowCount: rows.length, colCount: maxCols };
  }

  function findVitalEndRow(matrix, rowCount) {
    for (let r = 1; r < rowCount; r++) {
      const row = matrix[r] || [];
      const rowText = row.filter((c) => c && c.isOrigin).map((c) => c.text).join(' ');
      if (/nhiệt\s*độ/i.test(rowText)) return r;
    }
    return rowCount;
  }

  function detectSlotStart(matrix, rowCount, colCount, vitalEndRow) {
    for (let r = 0; r < Math.min(3, rowCount); r++) {
      const row = matrix[r] || [];
      for (let c = 0; c <= colCount - SLOTS; c++) {
        const cell = row[c];
        if (cell && cell.isOrigin && /10\s+20\s+30\s+40\s+50/.test(cell.text) && cell.cs >= 5) {
          return c;
        }
        const vals = [];
        for (let k = 0; k < 5; k++) vals.push((row[c + k]?.text || '').trim());
        if (vals.join(',') === '10,20,30,40,50') return c;
      }
    }

    const freq = new Array(colCount).fill(0);
    const limitR = Math.max(2, vitalEndRow);
    for (let r = 1; r < limitR; r++) {
      const row = matrix[r] || [];
      for (let c = 0; c < colCount; c++) {
        const cell = row[c];
        if (cell && cell.isOrigin && cell.cs === 1 && cell.rs === 1 && cell.editable) {
          freq[c]++;
        }
      }
    }
    let bestStart = -1;
    let bestScore = 0;
    for (let c = 0; c <= colCount - SLOTS; c++) {
      let score = 0;
      let nonZero = 0;
      for (let k = 0; k < SLOTS; k++) {
        score += freq[c + k];
        if (freq[c + k] > 0) nonZero++;
      }
      if (nonZero >= 6 && score > bestScore) {
        bestScore = score;
        bestStart = c;
      }
    }
    if (bestStart >= 0) return bestStart;

    const lastColHeader = ((matrix[0] && matrix[0][colCount - 1]?.text) || '').toLowerCase();
    const hasRightCol = /nhận xét|kết luận|tổng cộng|ghi chú/i.test(lastColHeader);
    if (hasRightCol && colCount - 1 >= SLOTS) return colCount - 1 - SLOTS;
    return Math.max(0, colCount - SLOTS);
  }

  // ==================== 1. DOC DU LIEU TU HIS ====================
  function extract() {
    const tbl = findGmhsTable();
    if (!tbl) return null;

    const formRoot = tbl.closest('.body-content') || tbl.closest('.body-wrapper') || document.body;
    const { before: rawBefore, after: rawAfter } = splitBeforeAfterTable(formRoot, tbl);

    // Neu header-wrapper / footer-content nam ngoai formRoot, doc bo sung
    if (formRoot !== document.body) {
      const hw = document.querySelector('.header-wrapper');
      if (hw && !formRoot.contains(hw)) {
        const hwLines = readLiveText(hw).split('\n').map((s) => s.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
        rawBefore.unshift(...hwLines);
      }
      const fc = document.querySelector('.footer-content');
      if (fc && !formRoot.contains(fc)) {
        const fcLines = readLiveText(fc).split('\n').map((s) => s.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
        rawAfter.push(...fcLines);
      }
    }

    // Doc anh QR tu .header-right-qr img (theo CSS HIS) hoac fallback
    let qrSrc = '';
    const qrEl = document.querySelector('.header-right-qr img');
    if (qrEl && isVisible(qrEl)) {
      qrSrc = imgToDataUrl(qrEl);
    } else {
      document.querySelectorAll('img').forEach((img) => {
        if (!isVisible(img) || tbl.contains(img)) return;
        const rect = img.getBoundingClientRect();
        if (rect.width >= 35 && rect.width <= 140 && Math.abs(rect.width - rect.height) < 20 && rect.left > window.innerWidth * 0.5) {
          if (!qrSrc) qrSrc = imgToDataUrl(img);
        }
      });
    }

    const { matrix, rowCount, colCount } = buildTableMatrix(tbl);
    const vitalEndRow = findVitalEndRow(matrix, rowCount);
    const slotStart = detectSlotStart(matrix, rowCount, colCount, vitalEndRow);
    const slotEnd = slotStart + SLOTS;

    const preOpParts = [];
    const rightNoteParts = [];
    const seenOrigin = new Set();

    const slotsRaw = Array.from({ length: SLOTS }, () => []);
    const lower = [];
    const rawTableDebug = [];
    let currentGroup = '';

    for (let r = 0; r < rowCount; r++) {
      const row = matrix[r] || [];
      const debugCells = [];
      for (let c = 0; c < colCount; c++) {
        const cell = row[c];
        if (cell && cell.isOrigin) debugCells.push(`[c${c}${cell.cs > 1 ? 'x' + cell.cs : ''}${cell.rs > 1 ? 'r' + cell.rs : ''}] ${cell.text}`);
      }
      rawTableDebug.push(`R${r}: ${debugCells.join(' | ')}`);

      for (let c = 0; c < slotStart; c++) {
        const cell = row[c];
        if (cell && cell.isOrigin && cell.rs >= 3 && r < vitalEndRow) {
          const key = `${cell.r}:${cell.c}`;
          if (!seenOrigin.has(key) && cell.text) {
            seenOrigin.add(key);
            if (!/ha\s*v\s*mx|\^\s*mn\s*\^/i.test(cell.text)) preOpParts.push(cell.text);
          }
        }
      }
      for (let c = slotEnd; c < colCount; c++) {
        const cell = row[c];
        if (cell && cell.isOrigin && cell.rs >= 3) {
          const key = `${cell.r}:${cell.c}`;
          if (!seenOrigin.has(key) && cell.text) {
            seenOrigin.add(key);
            if (!/^nhận\s*xét\s*và\s*kết\s*luận$/i.test(cell.text)) rightNoteParts.push(cell.text);
          }
        }
      }

      if (r === 0) continue;

      if (r < vitalEndRow) {
        for (let k = 0; k < SLOTS; k++) {
          const cell = row[slotStart + k];
          if (cell && cell.isOrigin && cell.text) {
            // Gop dang "m\n70" hoac "M\n70" trong cung 1 o thanh "m 70" truoc khi tach dong
            const normalized = cell.text.replace(/\b(mạch|mach|m)\s*[:=]?\s*\n+\s*(\d{2,3})\b/gi, 'm $2');
            normalized.split(/\n+/).forEach((line) => {
              const v = line.trim();
              if (v) slotsRaw[k].push(v);
            });
          }
        }
      } else {
        const c0 = row[0];
        if (c0 && c0.text) {
          const g = c0.text.replace(/\s+/g, ' ').trim();
          if (/^hô\s*hấp$/i.test(g)) currentGroup = 'HO_HAP';
          else if (/^thuốc$/i.test(g)) currentGroup = 'THUOC';
          else if (/^dịch\s*truyền$/i.test(g)) currentGroup = 'DICH_TRUYEN';
          else if (/^quan\s*sát$/i.test(g)) currentGroup = 'QUAN_SAT';
        }

        const leftLabels = [];
        let unit = '';
        for (let c = 0; c < slotStart; c++) {
          const cell = row[c];
          if (!cell || !cell.isOrigin) continue;
          const t = cell.text.trim();
          if (!t) continue;
          if (c === 0 && /^(hô\s*hấp|thuốc|dịch\s*truyền|quan\s*sát)$/i.test(t.replace(/\s+/g, ' '))) {
            continue;
          }
          if (c === slotStart - 1 && (leftLabels.length > 0 || currentGroup === 'THUOC' || currentGroup === 'DICH_TRUYEN' || currentGroup === 'HO_HAP')) {
            unit = t;
          } else {
            leftLabels.push(t);
          }
        }

        if (currentGroup === 'QUAN_SAT') {
          let obsText = '';
          for (let c = 1; c < slotEnd; c++) {
            const cell = row[c];
            if (cell && cell.isOrigin && cell.text) obsText += (obsText ? ' ' : '') + cell.text;
          }
          let totalAnes = '';
          for (let c = slotEnd; c < colCount; c++) {
            const cell = row[c];
            if (cell && cell.isOrigin && cell.text) totalAnes += (totalAnes ? ' ' : '') + cell.text;
          }
          lower.push({ group: 'QUAN_SAT', label: 'QUAN SÁT', unit: '', values: [], extra: obsText.trim(), total: totalAnes.trim() });
          continue;
        }

        const values = [];
        let hasSlotVal = false;
        for (let k = 0; k < SLOTS; k++) {
          const cell = row[slotStart + k];
          const v = (cell && cell.isOrigin) ? cell.text.trim() : '';
          values.push(v);
          if (v) hasSlotVal = true;
        }

        const rightVals = [];
        for (let c = slotEnd; c < colCount; c++) {
          const cell = row[c];
          if (cell && cell.isOrigin && cell.rs < 3 && cell.text.trim()) {
            rightVals.push(cell.text.trim());
          }
        }

        const label = leftLabels.join(' ').trim();
        const total = rightVals.join(' ').trim();
        if (label || unit || hasSlotVal || total || currentGroup === 'THUOC' || currentGroup === 'DICH_TRUYEN') {
          lower.push({ group: currentGroup, label, unit, values, total });
        }
      }
    }

    const editableCount = tbl.querySelectorAll('textarea:not([disabled]):not([readonly]), input:not([type=hidden]):not([disabled]):not([readonly])').length;

    return {
      source: 'his-dom',
      url: location.href,
      extractedAt: new Date().toISOString(),
      editableCount,
      slotStart,
      colCount,
      vitalEndRow,
      qrSrc,
      headerText: rawBefore,
      footerText: rawAfter,
      preOpText: preOpParts.join('\n').trim(),
      rightNotesText: rightNoteParts.join('\n').trim(),
      slotsRaw,
      lower,
      rawTableDebug
    };
  }

  // ==================== 2. GHI DU LIEU NGUOC LAI VAO HIS ====================
  function showToast(msg, isError) {
    let el = document.getElementById('gmhs-his-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gmhs-his-toast';
      el.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:999999;max-width:420px;padding:10px 14px;border-radius:7px;font:600 13px/1.4 system-ui,sans-serif;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.3)';
      document.body.appendChild(el);
    }
    el.style.background = isError ? '#b91c1c' : '#008641';
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = 'none'; }, 7000);
  }

  function findAndClickSaveButton() {
    const candidates = [...document.querySelectorAll('button, input[type=button], input[type=submit], a.btn, [role=button]')];
    for (const el of candidates) {
      if (!isVisible(el) || el.disabled || el.id === 'gmhs-draw-btn') continue;
      const txt = (el.tagName === 'INPUT' ? el.value : el.textContent || '').replace(/\s+/g, ' ').trim();
      const title = (el.getAttribute('title') || '').trim();
      const label = txt || title;
      if (/^(lưu|lưu\s*phiếu|lưu\s*lại|cập\s*nhật|save)$/i.test(label) || /btn[-_]?save/i.test(el.id + ' ' + el.className)) {
        el.click();
        return { clickedSave: true, saveButtonLabel: label || el.id || 'Lưu' };
      }
    }
    return { clickedSave: false, saveButtonLabel: '' };
  }

  function writeRowSlots(matrix, r, slotStart, values, counter) {
    const row = matrix[r] || [];
    for (let k = 0; k < SLOTS; k++) {
      const cell = row[slotStart + k];
      if (!cell || !cell.isOrigin) continue;
      const ctrl = getSingleEditable(cell.td);
      if (ctrl && setControlValue(ctrl, (values && values[k]) || '')) counter.updated++;
    }
  }

  function applyDataToHis(payload) {
    const tbl = findGmhsTable();
    if (!tbl) {
      return { ok: false, message: 'Không tìm thấy bảng phiếu GMHS (table.data-table) trên trang HIS.' };
    }

    const editables = tbl.querySelectorAll('textarea:not([disabled]):not([readonly]), input:not([type=hidden]):not([disabled]):not([readonly])');
    if (editables.length === 0) {
      return {
        ok: false,
        message: 'Phiếu trên HIS hiện đang ở chế độ CHỈ XEM (không có ô nhập liệu). Hãy chuyển phiếu sang chế độ Sửa/Nhập trên HIS rồi thử lại.'
      };
    }

    const { matrix, rowCount, colCount } = buildTableMatrix(tbl);
    const vitalEndRow = findVitalEndRow(matrix, rowCount);
    const slotStart = detectSlotStart(matrix, rowCount, colCount, vitalEndRow);
    const slotEnd = slotStart + SLOTS;
    const counter = { updated: 0 };

    // A. Ghi vung sinh hieu (rows 1 .. vitalEndRow - 1): anh xa gia tri 40..170/180 theo buoc 10
    if (Array.isArray(payload.slots) && vitalEndRow > 2) {
      const minR = 1;
      const maxR = vitalEndRow - 1; // hang 40 ngay tren Nhiet do
      const rowForVal = (v) => {
        const idx = maxR - Math.round((v - 40) / 10);
        return Math.max(minR, Math.min(maxR, idx));
      };

      // Tinh bang gia tri moi cho tung o (r, k)
      const gridVals = Array.from({ length: vitalEndRow }, () => Array(SLOTS).fill(''));
      payload.slots.forEach((s, k) => {
        if (k >= SLOTS || !s) return;
        const addVal = (numStr, prefix) => {
          const n = parseFloat(numStr);
          if (isNaN(n)) return;
          const r = rowForVal(n);
          const txt = prefix ? `${prefix} ${Math.round(n)}` : String(Math.round(n));
          gridVals[r][k] = gridVals[r][k] ? `${gridVals[r][k]}\n${txt}` : txt;
        };
        addVal(s.mx, '');
        addVal(s.mn, '');
        addVal(s.pulse, 'm');
      });

      for (let r = minR; r <= maxR; r++) {
        const row = matrix[r] || [];
        for (let k = 0; k < SLOTS; k++) {
          const cell = row[slotStart + k];
          if (!cell || !cell.isOrigin) continue;
          const ctrl = getSingleEditable(cell.td);
          if (ctrl && setControlValue(ctrl, gridVals[r][k])) counter.updated++;
        }
      }
    }

    // B. Ghi cot phai: Nhan xet va ket luan (cell rowspan >= 3 o ben phai)
    if (typeof payload.notes === 'string') {
      const done = new Set();
      for (let r = 1; r < rowCount; r++) {
        const row = matrix[r] || [];
        for (let c = slotEnd; c < colCount; c++) {
          const cell = row[c];
          if (cell && cell.isOrigin && cell.rs >= 3) {
            const key = `${cell.r}:${cell.c}`;
            if (done.has(key)) continue;
            done.add(key);
            const ctrl = getSingleEditable(cell.td);
            if (ctrl && setControlValue(ctrl, payload.notes)) counter.updated++;
          }
        }
      }
    }

    // C. Ghi bang duoi (Nhiet do -> Ho hap -> Thuoc -> Dich truyen -> Quan sat)
    let currentGroup = '';
    let drugCursor = 0;
    let fluidCursor = 0;

    for (let r = vitalEndRow; r < rowCount; r++) {
      const row = matrix[r] || [];
      const c0 = row[0];
      if (c0 && c0.text) {
        const g = c0.text.replace(/\s+/g, ' ').trim();
        if (/^hô\s*hấp$/i.test(g)) currentGroup = 'HO_HAP';
        else if (/^thuốc$/i.test(g)) currentGroup = 'THUOC';
        else if (/^dịch\s*truyền$/i.test(g)) currentGroup = 'DICH_TRUYEN';
        else if (/^quan\s*sát$/i.test(g)) currentGroup = 'QUAN_SAT';
      }

      const leftText = [];
      for (let c = 0; c < slotStart; c++) {
        const cell = row[c];
        if (cell && cell.isOrigin && cell.text) leftText.push(cell.text);
      }
      const lbl = leftText.join(' ');

      if (currentGroup === 'QUAN_SAT' || /quan\s*sát/i.test(lbl)) {
        for (let c = 1; c < slotEnd; c++) {
          const cell = row[c];
          if (cell && cell.isOrigin) {
            const ctrl = getSingleEditable(cell.td);
            if (ctrl && typeof payload.quanSat === 'string' && setControlValue(ctrl, payload.quanSat)) counter.updated++;
          }
        }
        for (let c = slotEnd; c < colCount; c++) {
          const cell = row[c];
          if (cell && cell.isOrigin) {
            const ctrl = getSingleEditable(cell.td);
            if (ctrl && typeof payload.tongThoiGianMe === 'string' && setControlValue(ctrl, payload.tongThoiGianMe)) counter.updated++;
          }
        }
        continue;
      }

      if (/nhiệt\s*độ/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.temp, counter);
      } else if (/mất\s*máu/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.bloodLoss, counter);
      } else if (/nước\s*tiểu/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.urine, counter);
      } else if (/alđmp|altmtư|cvp/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.almp, counter);
      } else if (/nhịp\s*thở/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.respRate, counter);
      } else if (/ttlt|feco2|etco2/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.ttlt, counter);
      } else if (/spo2|áp\s*lực/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.spo2, counter);
      } else if (/fio2|hal|iso|n2o/i.test(lbl)) {
        writeRowSlots(matrix, r, slotStart, payload.fio2, counter);
      } else if (currentGroup === 'THUOC' && Array.isArray(payload.drugs)) {
        const item = payload.drugs[drugCursor++];
        if (item) {
          // Ghi ten thuoc & don vi neu o do co input/textarea
          if (slotStart >= 2) {
            const nameCell = row[slotStart - 2];
            const unitCell = row[slotStart - 1];
            if (nameCell && nameCell.isOrigin) {
              const ctrl = getSingleEditable(nameCell.td);
              if (ctrl && setControlValue(ctrl, item.name)) counter.updated++;
            }
            if (unitCell && unitCell.isOrigin) {
              const ctrl = getSingleEditable(unitCell.td);
              if (ctrl && setControlValue(ctrl, item.unit)) counter.updated++;
            }
          }
          writeRowSlots(matrix, r, slotStart, item.values, counter);
          const totCell = row[slotEnd];
          if (totCell && totCell.isOrigin && totCell.rs < 3) {
            const ctrl = getSingleEditable(totCell.td);
            if (ctrl && setControlValue(ctrl, item.total)) counter.updated++;
          }
        }
      } else if (currentGroup === 'DICH_TRUYEN' && Array.isArray(payload.fluids)) {
        const item = payload.fluids[fluidCursor++];
        if (item) {
          if (slotStart >= 2) {
            const nameCell = row[slotStart - 2];
            const unitCell = row[slotStart - 1];
            if (nameCell && nameCell.isOrigin) {
              const ctrl = getSingleEditable(nameCell.td);
              if (ctrl && setControlValue(ctrl, item.name)) counter.updated++;
            }
            if (unitCell && unitCell.isOrigin) {
              const ctrl = getSingleEditable(unitCell.td);
              if (ctrl && setControlValue(ctrl, item.unit)) counter.updated++;
            }
          }
          writeRowSlots(matrix, r, slotStart, item.values, counter);
          const totCell = row[slotEnd];
          if (totCell && totCell.isOrigin && totCell.rs < 3) {
            const ctrl = getSingleEditable(totCell.td);
            if (ctrl && setControlValue(ctrl, item.total)) counter.updated++;
          }
        }
      }
    }

    let saveInfo = { clickedSave: false, saveButtonLabel: '' };
    if (payload.autoClickSave) {
      saveInfo = findAndClickSaveButton();
    }

    const msg = saveInfo.clickedSave
      ? `Đã cập nhật ${counter.updated} ô vào HIS và bấm nút "${saveInfo.saveButtonLabel}".`
      : `Đã cập nhật ${counter.updated} ô vào phiếu HIS. Hãy kiểm tra và bấm nút LƯU trên HIS để hoàn tất.`;
    showToast(msg, false);

    return { ok: true, updatedCount: counter.updated, ...saveInfo, message: msg };
  }

  // ==================== 2B. AUTO UPLOAD FILE PDF VAO MUC "PHIEU LAM SANG -> UPLOAD FILE" ====================
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function waitFor(fn, timeoutMs, intervalMs) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const val = fn();
      if (val) return val;
      await sleep(intervalMs || 120);
    }
    return null;
  }

  function base64ToUint8Array(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // Tim nut "Upload file" thuoc muc "Phieu lam sang" (ngay canh nut "Tao BBHC", KHONG phai muc "File dinh kem")
  function findClinicalUploadButton() {
    const clickables = [...document.querySelectorAll('button, a, [role="button"], input[type="button"]')];
    const uploadBtns = clickables.filter((el) => {
      if (!isVisible(el) || el.disabled) return false;
      const txt = (el.tagName === 'INPUT' ? el.value : el.textContent || '').replace(/\s+/g, ' ').trim();
      return /^Upload\s*file$/i.test(txt);
    });

    // Uu tien 1: nut Upload file nam cung nhom voi "Tao BBHC" hoac "Phieu lam sang" va khong nam trong "File dinh kem" / "Dicom"
    for (const btn of uploadBtns) {
      let p = btn.parentElement;
      for (let d = 0; d < 4 && p && p !== document.body; d++, p = p.parentElement) {
        const txt = (p.textContent || '').replace(/\s+/g, ' ');
        const hasClinical = /Phiếu\s*lâm\s*sàng|Tạo\s*BBHC/i.test(txt);
        const hasAttachment = /File\s*đính\s*kèm|Dicom/i.test(txt);
        if (hasClinical && !hasAttachment) return btn;
        if (/Tạo\s*BBHC/i.test(txt)) return btn;
      }
    }

    // Uu tien 2: tim tieu de "Phieu lam sang" roi tim nut Upload file ben trong hang tieu de do
    const allEls = [...document.querySelectorAll('h1,h2,h3,h4,h5,div,span,p,label')];
    for (const el of allEls) {
      if (!isVisible(el)) continue;
      const own = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!/^Phiếu\s*lâm\s*sàng$/i.test(own)) continue;
      let p = el.parentElement;
      for (let d = 0; d < 3 && p && p !== document.body; d++, p = p.parentElement) {
        const btn = [...p.querySelectorAll('button, a, [role="button"]')].find((b) =>
          isVisible(b) && /^Upload\s*file$/i.test((b.textContent || '').replace(/\s+/g, ' ').trim())
        );
        if (btn) return btn;
      }
    }
    return null;
  }

  // Tim modal "Upload File" dang hien thi (chon container nho nhat chua du "Ten file" + "Phan loai phieu lam sang")
  function findUploadModal() {
    const candidates = [...document.querySelectorAll('[role="dialog"], .ant-modal-content, .ant-modal, .modal-content, .modal, .el-dialog, .MuiDialog-paper, .p-dialog, div')];
    let best = null;
    let bestArea = Infinity;
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const txt = el.textContent || '';
      if (!/Tên\s*file/i.test(txt) || !/Phân\s*loại\s*phiếu\s*lâm\s*sàng/i.test(txt)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 220 || rect.height < 180) continue;
      const area = rect.width * rect.height;
      if (area < bestArea) {
        bestArea = area;
        best = el;
      }
    }
    return best;
  }

  function findFieldContainerByLabel(modal, labelRe) {
    const labels = [...modal.querySelectorAll('label, span, div, p')].filter((el) => {
      if (!isVisible(el)) return false;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t.length <= 45 && labelRe.test(t);
    });
    // Chon phan tu sau nhat (la label chinh xac nhat)
    for (let i = labels.length - 1; i >= 0; i--) {
      const lbl = labels[i];
      let p = lbl.parentElement;
      for (let d = 0; d < 3 && p && p !== modal; d++, p = p.parentElement) {
        if (p.querySelector('input, textarea, select, [role="combobox"], [class*="select" i], [class*="dropdown" i]')) {
          return p;
        }
      }
      if (lbl.parentElement && lbl.parentElement !== modal && lbl.parentElement.children.length >= 2) {
        return lbl.parentElement;
      }
    }
    return null;
  }

  async function selectCategoryInModal(modal, categoryText) {
    const target = (categoryText || 'Phiếu khám').trim();
    const targetRe = new RegExp('^' + target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
    const container = findFieldContainerByLabel(modal, /Phân\s*loại\s*phiếu\s*lâm\s*sàng/i);
    if (!container) return false;

    // 1. Truong hop native <select>
    const sel = container.querySelector('select');
    if (sel && !sel.disabled) {
      const opt = [...sel.options].find((o) => targetRe.test(o.textContent.trim()))
        || [...sel.options].find((o) => o.textContent.toLowerCase().includes(target.toLowerCase()));
      if (opt) {
        if (sel.value !== opt.value) {
          sel.value = opt.value;
          sel.dispatchEvent(new Event('input', { bubbles: true }));
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return true;
      }
    }

    // 2. Truong hop custom dropdown (AntD / React / Vue / Kendo / Bootstrap)
    const curText = (container.textContent || '').replace(/Phân\s*loại\s*phiếu\s*lâm\s*sàng\s*\*?/i, '').replace(/\s+/g, ' ').trim();
    if (curText && curText.toLowerCase().includes(target.toLowerCase())) {
      return true; // Da chon san dung "Phieu kham"
    }

    const trigger = container.querySelector('[role="combobox"], .ant-select-selector, .ant-select, .select2-selection, input, button, [tabindex]')
      || container.lastElementChild;
    if (!trigger) return false;

    trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    trigger.click();

    const optEl = await waitFor(() => {
      const items = [...document.querySelectorAll('[role="option"], .ant-select-item-option, .ant-select-item, .el-select-dropdown__item, .dropdown-item, .select2-results__option, li')];
      return items.find((it) => isVisible(it) && !modal.contains(it) && targetRe.test((it.textContent || '').replace(/\s+/g, ' ').trim()))
        || items.find((it) => isVisible(it) && targetRe.test((it.textContent || '').replace(/\s+/g, ' ').trim()));
    }, 1800, 100);

    if (optEl) {
      optEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      optEl.click();
      await sleep(150);
      return true;
    }
    return false;
  }

  async function doClinicalUpload(payload) {
    const docTitle = (payload && payload.docTitle) || 'Phiếu gây mê hồi sức';
    const category = (payload && payload.category) || 'Phiếu khám';
    const note = (payload && payload.note) || '';
    const fileName = (payload && payload.fileName) || 'phieu_gay_me_hoi_suc.pdf';
    const autoSubmit = payload && payload.autoSubmit !== false;

    if (!payload || !payload.pdfBase64) {
      return { ok: false, message: 'Không có dữ liệu file PDF để tải lên.' };
    }

    // Buoc 1: Mo modal Upload File neu chua mo
    let modal = findUploadModal();
    if (!modal) {
      const openBtn = findClinicalUploadButton();
      if (!openBtn) {
        return { ok: false, message: 'Không tìm thấy nút "Upload file" dưới mục "Phiếu lâm sàng".' };
      }
      showToast('Bước 1/4: Đang mở hộp thoại Upload File (Phiếu lâm sàng)...', false);
      openBtn.click();
      modal = await waitFor(() => findUploadModal(), 5000, 120);
      if (!modal) {
        return { ok: false, message: 'Đã bấm "Upload file" nhưng không thấy hộp thoại "Upload File" hiện lên.' };
      }
    }

    await sleep(180);

    // Buoc 2: Dien "Ten file *" = "Phieu gay me hoi suc"
    showToast('Bước 2/4: Đang điền Tên file và Phân loại phiếu lâm sàng...', false);
    const titleBox = findFieldContainerByLabel(modal, /Tên\s*file/i);
    let titleCtrl = titleBox && titleBox.querySelector('textarea, input[type="text"], input:not([type])');
    if (!titleCtrl) {
      titleCtrl = [...modal.querySelectorAll('textarea, input[type="text"], input:not([type])')].find((el) =>
        isVisible(el) && !/ghi\s*chú/i.test((el.placeholder || '') + ' ' + (el.name || ''))
      );
    }
    if (titleCtrl) {
      setControlValue(titleCtrl, docTitle);
    }

    // Buoc 3: Chon "Phan loai phieu lam sang *" = "Phieu kham"
    await selectCategoryInModal(modal, category);

    // Dien Ghi chu neu co
    if (note) {
      const noteBox = findFieldContainerByLabel(modal, /Ghi\s*chú/i);
      const noteCtrl = (noteBox && noteBox.querySelector('textarea, input[type="text"]'))
        || modal.querySelector('textarea[placeholder*="ghi chú" i]');
      if (noteCtrl) setControlValue(noteCtrl, note);
    }

    // Buoc 4: Gan file PDF vao <input type="file"> trong modal bang DataTransfer (khong mo hop thoai Windows)
    showToast(`Bước 3/4: Đang đính kèm file ${fileName}...`, false);
    const bytes = base64ToUint8Array(payload.pdfBase64);
    const pdfFile = new File([bytes], fileName, { type: 'application/pdf', lastModified: Date.now() });
    const dt = new DataTransfer();
    dt.items.add(pdfFile);

    let fileInput = modal.querySelector('input[type="file"]');
    if (!fileInput) {
      const allFileInputs = [...document.querySelectorAll('input[type="file"]')];
      fileInput = allFileInputs.reverse().find((inp) => !inp.disabled);
    }

    if (!fileInput) {
      return {
        ok: false,
        message: 'Đã mở hộp thoại Upload File và điền thông tin, nhưng không tìm thấy thẻ <input type="file"> để đính kèm tự động. Hãy bấm "Upload file" trong hộp thoại để chọn file PDF thủ công.'
      };
    }

    fileInput.files = dt.files;
    fileInput.dispatchEvent(new Event('input', { bubbles: true }));
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

    // Doi chip ten file .pdf xuat hien trong modal (toi da 4 giay)
    await waitFor(() => {
      const txt = modal.textContent || '';
      return txt.includes('.pdf') || txt.includes(fileName);
    }, 4000, 150);

    // Buoc 5: Bam nut "Tao" neu nguoi dung bat tu dong tao
    let clickedCreate = false;
    if (autoSubmit) {
      showToast('Bước 4/4: Đang bấm nút "Tạo" để lưu phiếu vào hồ sơ...', false);
      const createBtn = await waitFor(() => {
        const btns = [...modal.querySelectorAll('button, input[type="submit"], input[type="button"]')];
        return btns.find((b) => {
          if (!isVisible(b) || b.disabled || b.classList.contains('disabled')) return false;
          const t = (b.tagName === 'INPUT' ? b.value : b.textContent || '').replace(/\s+/g, ' ').trim();
          return /^Tạo$/i.test(t);
        });
      }, 3500, 150);

      if (createBtn) {
        await sleep(250);
        createBtn.click();
        clickedCreate = true;
      }
    }

    const doneMsg = clickedCreate
      ? `Đã tự động xuất PDF (${fileName}), điền "${docTitle}" (${category}) và bấm "Tạo" bổ sung vào hồ sơ!`
      : `Đã điền "${docTitle}" (${category}) và đính kèm file ${fileName}. Hãy kiểm tra và bấm nút "Tạo" trên HIS.`;
    showToast(doneMsg, false);

    return { ok: true, clickedCreate, fileName, message: doneMsg };
  }

  // ==================== 3. LANG NGHE MESSAGE TU VIEWER / BACKGROUND ====================
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;
    if (msg.type === 'gmhs-apply-data') {
      try {
        sendResponse(applyDataToHis(msg.payload || {}));
      } catch (e) {
        sendResponse({ ok: false, message: 'Lỗi khi ghi dữ liệu vào HIS: ' + e.message });
      }
      return true;
    }
    if (msg.type === 'gmhs-extract-now') {
      const data = extract();
      sendResponse(data ? { ok: true, data } : { ok: false, message: 'Không tìm thấy bảng phiếu GMHS trên tab HIS.' });
      return true;
    }
    if (msg.type === 'gmhs-click-save-top') {
      const info = findAndClickSaveButton();
      if (info.clickedSave) showToast(`Đã kích hoạt nút "${info.saveButtonLabel}" trên HIS.`, false);
      sendResponse(info);
      return true;
    }
    if (msg.type === 'gmhs-has-clinical-upload') {
      sendResponse({ ok: !!(findUploadModal() || findClinicalUploadButton()) });
      return true;
    }
    if (msg.type === 'gmhs-do-clinical-upload') {
      doClinicalUpload(msg.payload)
        .then((res) => sendResponse(res))
        .catch((e) => sendResponse({ ok: false, message: 'Lỗi khi tự động upload vào HIS: ' + e.message }));
      return true;
    }
  });

  // ==================== 4. GAN NUT TREN PHIEU GMHS ====================
  function addButton() {
    if (!findGmhsTable()) return;
    if (document.getElementById('gmhs-draw-btn')) return;
    const b = document.createElement('button');
    b.id = 'gmhs-draw-btn';
    b.type = 'button';
    b.textContent = 'Vẽ biểu đồ & In GMHS';
    b.style.cssText = 'position:fixed;top:8px;right:8px;z-index:99999;padding:8px 12px;background:#008641;color:#fff;border:0;border-radius:6px;font:600 13px sans-serif;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.3)';
    b.addEventListener('click', () => {
      const data = extract();
      if (!data) { alert('Không tìm thấy bảng phiếu GMHS (table.data-table).'); return; }
      chrome.runtime.sendMessage({ type: 'gmhs-open', data });
    });
    document.body.appendChild(b);
  }

  addButton();
  new MutationObserver(() => {
    if (!document.getElementById('gmhs-draw-btn') && findGmhsTable()) addButton();
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
