(function () {
  const SLOTS = 12, LABEL_W = 110, CELL_W = 50, ROW_H = 14, VMIN = 40, VMAX = 190, TOP = 34;
  const ROWS = (VMAX - VMIN) / 10; // 15
  const GRID_H = ROWS * ROW_H;
  const BLUE = '#1f3fbf', RED = '#d11';
  const $ = (id) => document.getElementById(id);

  const state = {
    headerText: [],
    slots: Array.from({ length: SLOTS }, () => ({ mx: '', mn: '', pulse: '' })),
    lower: [],
    marks: { anes: '', surg: '', surgEnd: '', anesEnd: '' }
  };

  // ---------- parse du lieu tho tu HIS ----------
  function parseSlot(raws) {
    const out = { mx: '', mn: '', pulse: '' };
    const nums = [];
    (raws || []).forEach((t) => {
      const s = String(t).replace(/\s+/g, ' ').trim();
      const m = s.match(/^m\s*(\d{2,3})$/i);
      if (m) out.pulse = m[1];
      else if (/^\d{2,3}$/.test(s)) nums.push(+s);
    });
    nums.sort((a, b) => b - a);
    if (nums[0] != null) out.mx = String(nums[0]);
    if (nums[1] != null) out.mn = String(nums[1]);
    return out;
  }

  function loadModel(d) {
    state.headerText = d.headerText || [];
    state.slots = d.slotsRaw ? d.slotsRaw.map(parseSlot) : d.slots;
    state.lower = d.lower || [];
    render(); buildEditor();
  }

  // ---------- ve ----------
  function ns(tag, attrs, text) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  const yOf = (v) => TOP + (VMAX - v) / 10 * ROW_H;
  const xOf = (i) => LABEL_W + i * CELL_W + CELL_W / 2;
  const pad2 = (n) => String(n).padStart(2, '0');
  function slotTime(i) {
    const [h, m] = $('start').value.split(':').map(Number);
    const t = h * 60 + m + i * (+$('step').value || 10);
    return pad2(Math.floor(t / 60) % 24) + ':' + pad2(t % 60);
  }

  function render() {
    $('hdr').textContent = state.headerText.join('\n');
    const svg = $('chart');
    svg.innerHTML = '';
    svg.setAttribute('height', TOP + GRID_H + 2);
    const W = LABEL_W + SLOTS * CELL_W;
    // luoi
    for (let r = 0; r <= ROWS; r++) {
      const y = TOP + r * ROW_H, v = VMAX - r * 10;
      const bold = v % 50 === 0;
      svg.appendChild(ns('line', { x1: LABEL_W, x2: W, y1: y, y2: y, stroke: '#000', 'stroke-width': bold ? 1 : 0.4 }));
      if (bold || v % 10 === 0) svg.appendChild(ns('text', { x: LABEL_W - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 9 }, v));
    }
    for (let c = 0; c <= SLOTS; c++) {
      const x = LABEL_W + c * CELL_W;
      svg.appendChild(ns('line', { x1: x, x2: x, y1: TOP, y2: TOP + GRID_H, stroke: '#000', 'stroke-width': c % 6 === 0 ? 1.2 : 0.5 }));
    }
    svg.appendChild(ns('text', { x: 4, y: TOP + 10, 'font-size': 10 }, 'HA  v Mx v'));
    svg.appendChild(ns('text', { x: 4, y: TOP + 22, 'font-size': 10 }, '     ^ Mn ^'));
    svg.appendChild(ns('text', { x: 4, y: TOP + 36, 'font-size': 10, fill: RED }, 'Mạch ●'));
    // nhan gio
    for (let i = 0; i < SLOTS; i++)
      svg.appendChild(ns('text', { x: xOf(i), y: TOP - 20, 'text-anchor': 'middle', 'font-size': 9 }, slotTime(i)));
    // dau moc x / o
    const mk = (idx, sym, color) => {
      if (idx === '' || idx == null) return;
      svg.appendChild(ns('text', { x: xOf(+idx), y: TOP - 6, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: color }, sym));
    };
    mk(state.marks.anes, 'x', '#000'); mk(state.marks.anesEnd, 'x', '#000');
    mk(state.marks.surg, '⊙', '#000'); mk(state.marks.surgEnd, '⊙', '#000');

    // HA: V o Mx, ^ o Mn, thanh doc xanh
    const pulsePts = [];
    state.slots.forEach((s, i) => {
      const mx = +s.mx, mn = +s.mn, p = +s.pulse, x = xOf(i);
      if (s.mx && s.mn) svg.appendChild(ns('line', { x1: x, x2: x, y1: yOf(mx), y2: yOf(mn), stroke: BLUE, 'stroke-width': 1.5 }));
      if (s.mx) svg.appendChild(ns('text', { x, y: yOf(mx) + 3, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: BLUE }, 'v'));
      if (s.mn) svg.appendChild(ns('text', { x, y: yOf(mn) + 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: BLUE }, '^'));
      if (s.pulse) pulsePts.push([x, yOf(p)]);
    });
    if (pulsePts.length > 1)
      svg.appendChild(ns('polyline', { points: pulsePts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: RED, 'stroke-width': 1.6 }));
    pulsePts.forEach((p) => svg.appendChild(ns('circle', { cx: p[0], cy: p[1], r: 3, fill: RED })));

    // bang duoi
    const low = $('low');
    low.innerHTML = '';
    const cg = document.createElement('colgroup');
    cg.innerHTML = `<col style="width:${LABEL_W}px">` + `<col style="width:${CELL_W}px">`.repeat(SLOTS);
    low.appendChild(cg);
    state.lower.forEach((r) => {
      const tr = document.createElement('tr');
      const l = document.createElement('td'); l.className = 'l'; l.textContent = r.label; tr.appendChild(l);
      if (r.values && r.values.length) {
        r.values.forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      } else {
        const td = document.createElement('td'); td.colSpan = SLOTS; td.className = 'l'; td.textContent = r.extra || ''; tr.appendChild(td);
      }
      low.appendChild(tr);
    });
  }

  // ---------- bang sua tay ----------
  function buildEditor() {
    const ed = $('editor');
    ed.innerHTML = '<b>Số liệu (sửa được)</b><table><tr><th>#</th><th>Mx</th><th>Mn</th><th>Mạch</th></tr></table>';
    const t = ed.querySelector('table');
    state.slots.forEach((s, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${i + 1}</td>` + ['mx', 'mn', 'pulse'].map((k) => `<td><input data-i="${i}" data-k="${k}" value="${s[k]}"></td>`).join('');
      t.appendChild(tr);
    });
    t.addEventListener('input', (e) => {
      const i = e.target.dataset.i, k = e.target.dataset.k;
      if (i != null) { state.slots[i][k] = e.target.value.trim(); render(); }
    });
  }

  function fillSelects() {
    ['mAnes', 'mSurg', 'mSurgEnd', 'mAnesEnd'].forEach((id) => {
      const s = $(id);
      s.innerHTML = '<option value="">--</option>' + Array.from({ length: SLOTS }, (_, i) => `<option value="${i}">${i + 1}</option>`).join('');
      s.addEventListener('change', () => {
        state.marks[{ mAnes: 'anes', mSurg: 'surg', mSurgEnd: 'surgEnd', mAnesEnd: 'anesEnd' }[id]] = s.value; render();
      });
    });
    $('start').addEventListener('input', render);
    $('step').addEventListener('input', render);
    $('print').addEventListener('click', () => window.print());
  }

  // ---------- nhap PDF (can internet de tai pdf.js; chi chay khi mo file doc lap) ----------
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
  const WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  function loadPdfJs() {
    return new Promise((res, rej) => {
      if (window.pdfjsLib) return res();
      const s = document.createElement('script'); s.src = PDFJS; s.onload = res; s.onerror = () => rej(new Error('Khong tai duoc pdf.js (trang mo tu extension bi chan CDN, hay mo viewer.html truc tiep bang file).')); document.head.appendChild(s);
    });
  }
  async function importPdf(file) {
    try {
      await loadPdfJs();
      pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      const page = await pdf.getPage(1);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      const sc = 950 / vp.width; // hieu chinh theo mau phieu 05/BV2 (anh 950px)
      const items = tc.items.map((it) => ({ s: it.str.trim(), x: it.transform[4] * sc, y: (vp.height - it.transform[5]) * sc })).filter((i) => i.s);
      const X0 = 348, CW = 39.5;
      const slots = Array.from({ length: SLOTS }, () => []);
      items.forEach((it) => {
        const c = Math.floor((it.x - X0) / CW);
        if (c < 0 || c >= SLOTS || it.y < 580 || it.y > 1000) return; // vung bieu do trang 1
        if (/^\d{2,3}$/.test(it.s)) {
          const isPulse = items.some((o) => /^m$/i.test(o.s) && Math.abs(o.x - it.x) < 14 && it.y - o.y > 0 && it.y - o.y < 22);
          slots[c].push(isPulse ? 'm ' + it.s : it.s);
        }
      });
      const hdr = items.filter((i) => i.y > 230 && i.y < 570).sort((a, b) => a.y - b.y || a.x - b.x);
      const lines = []; let cur = null, cy = -99;
      hdr.forEach((i) => { if (Math.abs(i.y - cy) > 6) { cur = []; lines.push(cur); cy = i.y; } cur.push(i.s); });
      loadModel({ headerText: lines.map((l) => l.join(' ')), slotsRaw: slots, lower: [] });
      $('msg').textContent = 'Đã nhập từ PDF (trang 1). Hãy kiểm tra lại số liệu ở bảng bên trái. Các hàng SpO2/thuốc/dịch chưa nhập từ PDF.';
    } catch (e) { $('msg').textContent = e.message; }
  }

  // ---------- khoi dong ----------
  fillSelects();
  $('pdf').addEventListener('change', (e) => e.target.files[0] && importPdf(e.target.files[0]));
  const sample = { headerText: ['(Chưa có dữ liệu - nhập tay ở bảng bên trái hoặc dùng nút trên HIS)'], slots: [], lower: [] };
  sample.slots = [{ mx: '120', mn: '80', pulse: '70' }, { mx: '120', mn: '80', pulse: '70' }, { mx: '120', mn: '80', pulse: '70' }]
    .concat(Array.from({ length: SLOTS - 3 }, () => ({ mx: '', mn: '', pulse: '' })));
  if (/[?&]demo/.test(location.search)) {
    const mx = [130, 135, 128, 122, 120, 118, 125, 120, 118, 122, 125, 128];
    const mn = [80, 82, 78, 75, 72, 70, 76, 74, 72, 75, 78, 80];
    const pu = [78, 82, 76, 72, 70, 68, 72, 70, 68, 72, 74, 76];
    const mkRow = (label, vals) => ({ label, values: vals });
    loadModel({
      headerText: [
        'Khoa: Khoa Mắt    MS: 05/BV2',
        'Họ và tên người bệnh: NGUYỄN VĂN A (DỮ LIỆU DEMO)    Tuổi: 67    Nam/Nữ: Nam',
        '- Chẩn đoán: Đục nhân thủy tinh thể tuổi già - H25.1',
        '- Phương pháp phẫu thuật: Phaco + IOL    Tư thế: Nằm ngửa',
        '- Ngày 25 tháng 12 năm 2026    Tiền mê: Không'
      ],
      slots: mx.map((v, i) => ({ mx: String(v), mn: String(mn[i]), pulse: String(pu[i]) })),
      lower: [
        mkRow('Nhiệt độ (°C)', ['37', '', '', '36.8', '', '', '', '36.7', '', '', '', '36.7']),
        mkRow('Nhịp thở (lần/phút)', Array(12).fill('18')),
        mkRow('SpO2 (%)', ['99', '99', '98', '99', '99', '98', '99', '99', '99', '98', '99', '99']),
        mkRow('Alcaine 0.5% (giọt)', ['1', '1', '', '', '', '', '', '', '', '', '', ''])
      ]
    });
    state.marks = { anes: '0', surg: '2', surgEnd: '9', anesEnd: '11' };
    $('mAnes').value = '0'; $('mSurg').value = '2'; $('mSurgEnd').value = '9'; $('mAnesEnd').value = '11';
    render();
    return;
  }
  if (window.chrome && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get('gmhsData', (r) => { r.gmhsData ? loadModel(r.gmhsData) : loadModel(sample); });
  } else loadModel(sample);
})();
