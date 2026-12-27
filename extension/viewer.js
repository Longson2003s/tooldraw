(function () {
  const SLOTS = 12;
  const AXIS_W = 114;
  const CELL_W = 44;
  const SVG_W = AXIS_W + SLOTS * CELL_W; // 642 units -> exact 11.4% + 12*4.4% = 64.2% colgroup ratio
  const TOP = 34;
  const ROW_H = 19.5;
  const VMIN = 40;
  const VMAX = 190;
  const ROWS = (VMAX - VMIN) / 10; // 15
  const GRID_H = ROWS * ROW_H; // 292.5
  const SVG_H = Math.round(TOP + GRID_H); // 327
  const BLUE = '#1b3fb5';
  const RED = '#d61515';
  const INK = '#163b7a';

  const $ = (id) => document.getElementById(id);
  const empty12 = () => Array(SLOTS).fill('');

  function defaultDrugs() {
    return [
      { name: 'alcaine 0.5%', unit: 'nhỏ mp', values: empty12(), total: '' },
      { name: 'Fentanyl', unit: 'mcg', values: empty12(), total: '' },
      { name: 'Rocuronium', unit: 'mg', values: empty12(), total: '' },
      { name: 'Bupivacain', unit: 'mg', values: empty12(), total: '' },
      { name: 'Oxytocin', unit: 'UI', values: empty12(), total: '' },
      { name: '', unit: '', values: empty12(), total: '' },
      { name: '', unit: '', values: empty12(), total: '' }
    ];
  }

  function defaultFluids() {
    return [
      { name: '', unit: '', values: empty12(), total: '' },
      { name: 'Ringerlactate', unit: 'ml', values: empty12(), total: '' },
      { name: 'Natriclorua 0,9%', unit: 'ml', values: empty12(), total: '' }
    ];
  }

  function createEmptyModel() {
    return {
      meta: {
        tenBV: 'BỆNH VIỆN MẮT SÀI GÒN NGÔ GIA TỰ',
        diaChiBV: '355 - 365 Ngô Gia Tự, Phường Vườn Lài, TP.HCM',
        telBV: 'Tel: (028) 38300999 Hotline: 078 9980999',
        webBV: 'Website: www.matsaigonngogiatu.com',
        qrSrc: '',
        maBN: '',
        maPhieu: '',
        soVaoVienTop: '',
        khoaHeader: 'Khoa PT-GMHS',
        ms: '05/BV2',
        soVaoVien: '',
        hoTen: '',
        tuoi: '',
        gioiTinh: '',
        khoa: '',
        buong: '',
        giuong: '',
        canNang: '',
        chieuCao: '',
        nhomMau: '',
        chanDoan: '',
        ppPhauThuat: '',
        tuThe: '',
        ppVoCam: '',
        bsPhauThuat: '',
        bsGayMe: '',
        ngay: '',
        thang: '',
        nam: '',
        tienMe: '',
        tacDung: '',
        bacSyKy: ''
      },
      preOp: {
        asa: '',
        daDayDay: '',
        mallampati: '',
        diUng: '',
        tienSu: '',
        batThuong: ''
      },
      notes: '',
      slots: Array.from({ length: SLOTS }, () => ({ mx: '', mn: '', pulse: '' })),
      marks: { anes: '', surg: '', surgEnd: '', anesEnd: '' },
      markOnTop: false,
      temp: empty12(),
      bloodLoss: empty12(),
      urine: empty12(),
      almp: empty12(),
      respRate: empty12(),
      mayNote: '',
      respMidNote: '',
      meNote: '',
      ttlt: empty12(),
      spo2: empty12(),
      fio2: empty12(),
      drugs: defaultDrugs(),
      fluids: defaultFluids(),
      quanSat: '',
      tongThoiGianMe: '',
      rawDebug: ''
    };
  }

  let state = createEmptyModel();

  // ---------- Helpers ----------
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function fmtTimeAtMin(offsetMin) {
    const val = $('start').value || '08:00';
    const [h, m] = val.split(':').map(Number);
    const t = ((h || 0) * 60 + (m || 0) + offsetMin + 1440) % 1440;
    return `${Math.floor(t / 60)}:${pad2(t % 60)}`;
  }

  // ---------- Parse du lieu tho tu HIS / PDF ----------
  function parseSlot(raws) {
    const out = { mx: '', mn: '', pulse: '', mark: '' };
    const nums = [];
    const arr = (raws || []).map((t) => String(t).replace(/\s+/g, ' ').trim()).filter(Boolean);
    for (let idx = 0; idx < arr.length; idx++) {
      const s = arr[idx];
      if (/^[xX]$/.test(s)) { out.mark = 'x'; continue; }
      if (/^[⊙◎Oo]$/.test(s)) { out.mark = '⊙'; continue; }
      // Truong hop "m" va "70" bi tach thanh 2 dong/2 phan tu lien tiep
      if (/^(?:mạch|mach|m)\s*[:=]?$/i.test(s) && idx + 1 < arr.length && /^\d{2,3}$/.test(arr[idx + 1])) {
        out.pulse = arr[idx + 1];
        idx++;
        continue;
      }
      const bp = s.match(/(?:ha[:\s]*)?(\d{2,3})\s*\/\s*(\d{2,3})/i);
      if (bp) {
        const a = +bp[1], b = +bp[2];
        out.mx = String(Math.max(a, b));
        out.mn = String(Math.min(a, b));
        continue;
      }
      const pm = s.match(/^(?:mạch|mach|m)\s*[:=]?\s*(\d{2,3})(?:\s*l\/p)?$/i);
      if (pm) {
        out.pulse = pm[1];
        continue;
      }
      if (/^\d{2,3}$/.test(s)) nums.push(+s);
    }
    if (!out.mx && nums.length) {
      nums.sort((a, b) => b - a);
      if (nums[0] != null) out.mx = String(nums[0]);
      if (nums[1] != null) out.mn = String(nums[1]);
      if (nums[2] != null && !out.pulse) out.pulse = String(nums[2]);
    }
    return out;
  }

  function cleanDots(s) {
    return String(s || '')
      .replace(/\.{2,}/g, ' ')
      .replace(/_{2,}/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractBetween(text, startRe, stopRe) {
    const m = text.match(startRe);
    if (!m) return '';
    let rest = text.slice(m.index + m[0].length);
    if (stopRe) {
      const s = rest.match(stopRe);
      if (s) rest = rest.slice(0, s.index);
    }
    return cleanDots(rest);
  }

  function parseHeaderLines(lines, footerLines) {
    const meta = createEmptyModel().meta;
    // Gop cac dong bi tach giua nhan ket thuc bang ":" va gia tri o dong ke tiep
    const mergedLines = [];
    for (let i = 0; i < (lines || []).length; i++) {
      const cur = lines[i];
      const next = lines[i + 1];
      if (/:$/.test(cur) && next && !/^[-*]|^(?:Khoa|Họ|Tuổi|Buồng|Giường|Cân|Chiều|Nhóm|Chẩn|Phương|Bác|BS|Ngày|Tiền|Tác|Mã|Số)\b/i.test(next)) {
        mergedLines.push(cur + ' ' + next);
        i++;
      } else {
        mergedLines.push(cur);
      }
    }
    const allLines = mergedLines;
    const full = allLines.join('\n');
    const findLine = (re) => allLines.find((l) => re.test(l)) || '';

    const bnM = full.match(/\b(BN\d+[-]\d+)\b/i);
    if (bnM) meta.maBN = bnM[1];
    const mpM = full.match(/Mã\s*phiếu\s*[:.]?\s*([0-9A-Za-z\-]+)/i);
    if (mpM) meta.maPhieu = mpM[1].trim();
    const svvAll = [...full.matchAll(/Số\s*vào\s*viện\s*[:.]?\s*([0-9A-Za-z\-]*)/gi)];
    if (svvAll.length) {
      const nonEmpty = svvAll.map((x) => x[1].trim()).filter(Boolean);
      if (nonEmpty.length) meta.soVaoVienTop = nonEmpty[0];
      if (nonEmpty.length >= 2) meta.soVaoVien = nonEmpty[1];
    }

    const msM = full.match(/MS\s*[:.]\s*([0-9A-Za-z\/\-]+)/i);
    if (msM) meta.ms = msM[1].trim();

    const bvLine = findLine(/BỆNH\s*VIỆN/i);
    if (bvLine && bvLine.length > 10) meta.tenBV = bvLine;
    const dcLine = findLine(/Ngô\s*Gia\s*Tự|Phường|TP\.HCM/i);
    if (dcLine) meta.diaChiBV = dcLine;
    const telLine = findLine(/Tel\s*:|Hotline\s*:/i);
    if (telLine) meta.telBV = telLine;
    const webLine = findLine(/Website\s*:/i);
    if (webLine) meta.webBV = webLine;

    // Khoa header & Khoa benh nhan (ho tro ca 1 dong lan nhieu dong rieng biet)
    const khoaHeaderLine = findLine(/^Khoa\s*:.*MS\s*:/i) || findLine(/^Khoa\s*:/i);
    if (khoaHeaderLine) {
      meta.khoaHeader = extractBetween(khoaHeaderLine, /Khoa\s*[:.]?\s*/i, /MS\s*[:.]|Số\s*vào\s*viện|Buồng/i);
    }
    const khoaRowLine = findLine(/-\s*Khoa\s*:/i);
    if (khoaRowLine) {
      meta.khoa = extractBetween(khoaRowLine, /Khoa\s*[:.]?\s*/i, /Buồng|Giường|Cân\s*nặng/i);
    }
    const buongLine = findLine(/Buồng\s*:/i);
    if (buongLine) meta.buong = extractBetween(buongLine, /Buồng\s*[:.]?\s*/i, /(?:Số\s*)?Giường|Cân\s*nặng/i);
    const giuongLine = findLine(/(?:Số\s*)?Giường\s*:/i);
    if (giuongLine) meta.giuong = extractBetween(giuongLine, /(?:Số\s*)?Giường\s*[:.]?\s*/i, /Cân\s*nặng|Chiều\s*cao/i);
    const cnLine = findLine(/Cân\s*nặng\s*:/i);
    if (cnLine) meta.canNang = extractBetween(cnLine, /Cân\s*nặng\s*[:.]?\s*/i, /kg|Chiều\s*cao/i);
    const ccLine = findLine(/Chiều\s*cao\s*:/i);
    if (ccLine) meta.chieuCao = extractBetween(ccLine, /Chiều\s*cao\s*[:.]?\s*/i, /cm|Nhóm\s*máu/i);
    const nmLine = findLine(/Nhóm\s*máu\s*:/i);
    if (nmLine) meta.nhomMau = extractBetween(nmLine, /Nhóm\s*máu\s*[:.]?\s*/i, null);
    if (!meta.khoa && meta.khoaHeader) meta.khoa = meta.khoaHeader;

    const nameLine = findLine(/Họ\s*(?:và\s*)?tên/i);
    if (nameLine) {
      meta.hoTen = extractBetween(nameLine, /Họ\s*(?:và\s*)?tên(?:\s*người\s*bệnh)?\s*[:.]?\s*/i, /Tuổi|Nam\s*\/\s*Nữ|Giới\s*tính/i);
    }
    const ageLine = findLine(/Tuổi\s*:/i);
    if (ageLine) {
      meta.tuoi = extractBetween(ageLine, /Tuổi\s*[:.]?\s*/i, /Nam\s*\/\s*Nữ|Giới\s*tính/i);
      meta.gioiTinh = extractBetween(ageLine, /(?:Nam\s*\/\s*Nữ|Giới\s*tính)\s*[:.]?\s*/i, null);
    }

    const cdLine = findLine(/Chẩn\s*đoán\s*:/i);
    if (cdLine) meta.chanDoan = extractBetween(cdLine, /Chẩn\s*đoán\s*[:.]?\s*/i, null);

    // Phuong phap phau thuat co the xuong 2 dong
    const ppIdx = allLines.findIndex((l) => /Phương\s*pháp\s*phẫu\s*thuật/i.test(l));
    if (ppIdx >= 0) {
      let ppBlock = allLines[ppIdx];
      if (ppIdx + 1 < allLines.length && !/^-|^Phương\s*pháp\s*vô\s*cảm|^Bác\s*sĩ|^BS\s/i.test(allLines[ppIdx + 1])) {
        ppBlock += ' ' + allLines[ppIdx + 1];
      }
      meta.ppPhauThuat = extractBetween(ppBlock, /Phương\s*pháp\s*phẫu\s*thuật\s*[:.]?\s*/i, /Tư\s*thế/i);
      meta.tuThe = extractBetween(ppBlock, /Tư\s*thế\s*[:.]?\s*/i, null);
    }

    const ppvcLine = findLine(/Phương\s*pháp\s*vô\s*cảm/i);
    if (ppvcLine) meta.ppVoCam = extractBetween(ppvcLine, /Phương\s*pháp\s*vô\s*cảm\s*[:.]?\s*/i, null);

    const bsLine = findLine(/(?:Bác\s*sĩ|BS)\s*phẫu\s*thuật/i);
    if (bsLine) {
      meta.bsPhauThuat = extractBetween(bsLine, /(?:Bác\s*sĩ|BS)\s*phẫu\s*thuật\s*[:.]?\s*/i, /(?:Bác\s*sĩ|BS)\s*gây\s*mê/i);
      meta.bsGayMe = extractBetween(bsLine, /(?:Bác\s*sĩ|BS)\s*gây\s*mê\s*[:.]?\s*/i, null);
    }

    const dateLine = findLine(/Ngày.*tháng.*năm|Tiền\s*mê/i);
    if (dateLine) {
      const dm = dateLine.match(/Ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i);
      if (dm) { meta.ngay = dm[1]; meta.thang = dm[2]; meta.nam = dm[3]; }
      meta.tienMe = extractBetween(dateLine, /Tiền\s*mê\s*[:.]?\s*/i, /Tác\s*dụng/i);
      meta.tacDung = extractBetween(dateLine, /Tác\s*dụng\s*[:.]?\s*/i, null);
    }

    // Ten bac sy ky o cuoi phieu
    if (footerLines && footerLines.length) {
      const sigIdx = footerLines.findIndex((l) => /BÁC\s*S[ỸĨ]\s*GÂY\s*MÊ/i.test(l));
      if (sigIdx >= 0) {
        const after = footerLines.slice(sigIdx + 1).find((l) => l && !/^##SIGN/i.test(l));
        if (after) meta.bacSyKy = after.trim();
      }
    }

    return meta;
  }

  function mapHisDataToModel(d) {
    const m = createEmptyModel();
    m.meta = parseHeaderLines(d.headerText || [], d.footerText || []);
    if (d.qrSrc) m.meta.qrSrc = d.qrSrc;

    // Pre-op text
    if (d.preOpText) {
      const txt = d.preOpText;
      const asaM = txt.match(/ASA\s*[:.]?\s*([^\n]+)/i);
      if (asaM) m.preOp.asa = cleanDots(asaM[1]);
      const malM = txt.match(/Mallampati\s*[:.]?\s*([^\n]+)/i);
      if (malM) m.preOp.mallampati = cleanDots(malM[1]);
      const duM = txt.match(/Dị\s*ứng\s*[:.]?\s*([^\n]+)/i);
      if (duM) m.preOp.diUng = cleanDots(duM[1]);
      const tsM = txt.match(/Tiền\s*sử[^\n]*\n([\s\S]*?)(?=Bất\s*thường|$)/i);
      if (tsM) {
        const val = tsM[1].replace(/liên\s*quan\s*GMHS/i, '').trim();
        if (val) m.preOp.tienSu = val;
      }
      const btM = txt.match(/Bất\s*thường[^\n]*\n([\s\S]*)$/i);
      if (btM) {
        const val = btM[1].replace(/lâm\s*sàng\s*liên\s*quan\s*GMHS|GMHS/gi, '').trim();
        if (val) m.preOp.batThuong = val;
      }
    }

    if (d.rightNotesText) {
      m.notes = d.rightNotesText.replace(/^Nhận\s*xét\s*và\s*kết\s*luận\s*/i, '').trim();
    }

    // Vital slots + auto-detect x / ⊙
    const parsedSlots = d.slotsRaw ? d.slotsRaw.map(parseSlot) : (d.slots || []);
    const xIdx = [], oIdx = [];
    m.slots = Array.from({ length: SLOTS }, (_, i) => {
      const s = parsedSlots[i] || { mx: '', mn: '', pulse: '' };
      if (s.mark === 'x') xIdx.push(String(i));
      if (s.mark === '⊙') oIdx.push(String(i));
      return { mx: s.mx || '', mn: s.mn || '', pulse: s.pulse || '' };
    });

    // Lower rows mapping
    const hisDrugs = [];
    const hisFluids = [];
    const pad12 = (arr) => Array.from({ length: SLOTS }, (_, i) => (arr && arr[i] != null ? String(arr[i]).trim() : ''));

    (d.lower || []).forEach((r) => {
      const grp = r.group || '';
      const label = (r.label || '').trim();
      const unit = (r.unit || '').trim();
      const vals = pad12(r.values);
      const total = (r.total || '').trim();
      const fullLbl = (label + ' ' + unit).trim();

      if (grp === 'QUAN_SAT' || /quan\s*sát/i.test(fullLbl)) {
        if (r.extra) m.quanSat = r.extra;
        if (total) m.tongThoiGianMe = total.replace(/tổng\s*thời\s*gian\s*mê/i, '').trim();
        return;
      }

      // Hang chi chua dau x / o
      const nonEmpty = vals.filter(Boolean);
      if (!label && !grp && nonEmpty.length > 0 && nonEmpty.every((v) => /^[xX⊙◎Oo]+$/.test(v))) {
        vals.forEach((v, i) => {
          if (/x/i.test(v)) xIdx.push(String(i));
          if (/[⊙◎o]/i.test(v)) oIdx.push(String(i));
        });
        return;
      }

      if (/nhiệt\s*độ/i.test(fullLbl)) {
        m.temp = vals;
      } else if (/mất\s*máu/i.test(fullLbl)) {
        m.bloodLoss = vals;
      } else if (/nước\s*tiểu/i.test(fullLbl)) {
        m.urine = vals;
      } else if (/alđmp|altmtư|cvp/i.test(fullLbl)) {
        m.almp = vals;
      } else if (/nhịp\s*thở/i.test(fullLbl)) {
        m.respRate = vals;
      } else if (/ttlt|feco2|etco2/i.test(fullLbl)) {
        m.ttlt = vals;
        const mayTxt = label.replace(/^máy\s*/i, '').trim();
        if (mayTxt) m.mayNote = mayTxt;
      } else if (/spo2|áp\s*lực/i.test(fullLbl)) {
        m.spo2 = vals;
        if (label && !/áp\s*lực|spo2/i.test(label)) m.respMidNote = label;
      } else if (/fio2|hal|iso|n2o/i.test(fullLbl)) {
        m.fio2 = vals;
        const meTxt = label.replace(/^mê\s*/i, '').trim();
        if (meTxt) m.meNote = meTxt;
      } else if (grp === 'DICH_TRUYEN' || /ringer|natri\s*clorua|nacl|glucose|dịch\s*truyền/i.test(fullLbl)) {
        hisFluids.push({ name: label, unit, values: vals, total });
      } else if (grp === 'THUOC' || label || vals.some(Boolean) || total) {
        hisDrugs.push({ name: label, unit, values: vals, total });
      }
    });

    if (xIdx.length >= 1) m.marks.anes = xIdx[0];
    if (xIdx.length >= 2) m.marks.anesEnd = xIdx[xIdx.length - 1];
    if (oIdx.length >= 1) m.marks.surg = oIdx[0];
    if (oIdx.length >= 2) m.marks.surgEnd = oIdx[oIdx.length - 1];

    if (hisDrugs.length) {
      m.drugs = hisDrugs;
      while (m.drugs.length < 5) m.drugs.push({ name: '', unit: '', values: empty12(), total: '' });
    }
    if (hisFluids.length) {
      m.fluids = hisFluids;
      while (m.fluids.length < 3) m.fluids.push({ name: '', unit: '', values: empty12(), total: '' });
    }

    const dbg = [];
    if (d.source) dbg.push(`Nguồn: ${d.source} (${d.url || ''})`);
    if (d.slotStart != null) dbg.push(`Cột bắt đầu 12 mốc: c${d.slotStart} / tổng ${d.colCount} cột`);
    if (d.headerText && d.headerText.length) {
      dbg.push('\n--- HEADER THÔ TỪ HIS ---');
      dbg.push(d.headerText.join('\n'));
    }
    if (d.rawTableDebug && d.rawTableDebug.length) {
      dbg.push('\n--- BẢNG THÔ TỪ HIS ---');
      dbg.push(d.rawTableDebug.join('\n'));
    }
    if (d.footerText && d.footerText.length) {
      dbg.push('\n--- FOOTER THÔ TỪ HIS ---');
      dbg.push(d.footerText.join('\n'));
    }
    m.rawDebug = dbg.join('\n');

    return m;
  }

  // ---------- Du lieu mau giong "Tra cuu benh an.pdf" ----------
  function createDemo05BV2() {
    const m = createEmptyModel();
    m.meta = {
      ...m.meta,
      maBN: 'BN45-17202',
      maPhieu: '2664607',
      soVaoVienTop: '26009116',
      khoaHeader: 'Khoa PT-GMHS',
      ms: '05/BV2',
      soVaoVien: '',
      hoTen: 'PHẠM VĂN HÙNG',
      tuoi: '56 tuổi',
      gioiTinh: 'Nam',
      khoa: 'Khoa PT-GMHS',
      buong: 'Phòng Phẫu Thuật PHACO',
      giuong: 'Bàn mổ 4',
      canNang: '60',
      chieuCao: '160',
      nhomMau: '',
      chanDoan: 'Mắt Phải: Đục thể thủy tinh ở trẻ nhỏ, người trẻ và/hoặc trước tuổi già - H26.0',
      ppPhauThuat: 'Phẫu thuật tán nhuyễn thể thủy tinh bằng siêu âm (Phaco) có hoặc không đặt IOL [MP: Phaco + IOL]',
      tuThe: 'Nằm ngửa',
      ppVoCam: '',
      bsPhauThuat: '',
      bsGayMe: '',
      ngay: '26',
      thang: '12',
      nam: '2026',
      tienMe: 'Không',
      tacDung: '',
      bacSyKy: 'BS Phạm Văn Lập'
    };
    m.preOp = {
      asa: '2',
      daDayDay: '',
      mallampati: '2',
      diUng: 'không',
      tienSu: '',
      batThuong: ''
    };
    m.notes = 'ổn';
    m.slots = [
      { mx: '120', mn: '80', pulse: '70' },
      { mx: '120', mn: '80', pulse: '70' },
      { mx: '120', mn: '80', pulse: '70' },
      ...Array.from({ length: SLOTS - 3 }, () => ({ mx: '', mn: '', pulse: '' }))
    ];
    m.marks = { anes: '0', surg: '0', surgEnd: '2', anesEnd: '2' };
    m.spo2 = ['96%', '96%', '96%', '', '', '', '', '', '', '', '', ''];
    m.drugs = defaultDrugs();
    m.drugs[0].values[0] = '1 giọt';
    m.fluids = defaultFluids();
    m.rawDebug = '(Đang hiển thị dữ liệu mẫu theo phiếu Bệnh viện Mắt Sài Gòn Ngô Gia Tự - MS: 05/BV2)';
    return m;
  }

  // ---------- Render Header ----------
  function renderHeader() {
    document.querySelectorAll('#page [data-f]').forEach((el) => {
      const k = el.dataset.f;
      if (document.activeElement !== el) {
        el.textContent = state.meta[k] || '';
      }
    });
    const qr = $('qrImg');
    if (qr) {
      if (state.meta.qrSrc) {
        qr.src = state.meta.qrSrc;
        qr.classList.remove('hidden');
      } else {
        qr.classList.add('hidden');
      }
    }
  }

  // ---------- Render SVG Vital Chart (CHUC NANG VE GIU NGUYEN) ----------
  function ns(tag, attrs, text) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  const yOf = (v) => TOP + ((VMAX - v) / 10) * ROW_H;
  const xOf = (i) => AXIS_W + i * CELL_W + CELL_W / 2;

  function renderChart() {
    const svg = $('chartSvg');
    if (!svg) return;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', `0 0 ${SVG_W} ${SVG_H}`);

    const step = Math.max(1, +$('step').value || 10);

    // Nen trang trong sach
    svg.appendChild(ns('rect', { x: 0, y: 0, width: SVG_W, height: SVG_H, fill: '#ffffff' }));

    // Duong phan cach cot HA (x = AXIS_W)
    svg.appendChild(ns('line', { x1: AXIS_W, x2: AXIS_W, y1: 0, y2: SVG_H, stroke: '#000', 'stroke-width': 1.2 }));

    // Duong phan cach hang thoi gian (y = TOP)
    svg.appendChild(ns('line', { x1: 0, x2: SVG_W, y1: TOP, y2: TOP, stroke: '#000', 'stroke-width': 1.2 }));

    // Cot nhan HA ben trai (x = 0..AXIS_W)
    const cx = AXIS_W / 2;
    svg.appendChild(ns('text', { x: cx, y: 15, 'text-anchor': 'middle', 'font-size': 15, 'font-family': 'Times New Roman, serif', fill: '#000' }, 'HA'));
    svg.appendChild(ns('text', { x: cx, y: 31, 'text-anchor': 'middle', 'font-size': 15, 'font-family': 'Times New Roman, serif', fill: '#000' }, 'v  Mx  v'));
    svg.appendChild(ns('text', { x: cx, y: 52, 'text-anchor': 'middle', 'font-size': 15, 'font-family': 'Times New Roman, serif', fill: '#000' }, '^  Mn  ^'));

    // Chu thich nho Mach do
    svg.appendChild(ns('line', { x1: 16, x2: 40, y1: 70, y2: 70, stroke: RED, 'stroke-width': 2.1 }));
    svg.appendChild(ns('circle', { cx: 28, cy: 70, r: 3.3, fill: RED }));
    svg.appendChild(ns('text', { x: 46, y: 75, 'font-size': 13.5, 'font-family': 'Times New Roman, serif', fill: RED }, 'Mạch'));

    // Ky hieu v  v giong mau PDF
    svg.appendChild(ns('text', { x: 26, y: 98, 'text-anchor': 'middle', 'font-size': 14.5, 'font-family': 'Times New Roman, serif', fill: '#000' }, 'v'));
    svg.appendChild(ns('text', { x: AXIS_W - 26, y: 98, 'text-anchor': 'middle', 'font-size': 14.5, 'font-family': 'Times New Roman, serif', fill: '#000' }, 'v'));

    // Luoi ngang (190 -> 40)
    for (let r = 0; r <= ROWS; r++) {
      const y = TOP + r * ROW_H;
      const v = VMAX - r * 10;
      const isMajor = v === 150 || v === 100 || v === 50;
      svg.appendChild(ns('line', {
        x1: AXIS_W,
        x2: SVG_W,
        y1: y,
        y2: y,
        stroke: '#000',
        'stroke-width': isMajor ? 1.45 : 0.65
      }));
      if (isMajor) {
        svg.appendChild(ns('text', {
          x: 10,
          y: y + 6,
          'text-anchor': 'start',
          'font-size': 17,
          'font-family': 'Times New Roman, serif',
          fill: '#000'
        }, String(v)));
      }
    }

    // Luoi doc (12 cot)
    for (let c = 1; c < SLOTS; c++) {
      const x = AXIS_W + c * CELL_W;
      const isHour = c === 6;
      svg.appendChild(ns('line', {
        x1: x,
        x2: x,
        y1: isHour ? 0 : TOP,
        y2: SVG_H,
        stroke: '#000',
        'stroke-width': isHour ? 1.5 : 0.65
      }));
    }

    // Nhan thoi gian (8:00 | 10 20 30 40 50 | 9:00 | 10 20 30 40 50 | 10:00)
    if (step === 10) {
      svg.appendChild(ns('text', { x: AXIS_W + 4, y: 12.5, 'text-anchor': 'start', 'font-size': 11.5, 'font-family': 'Consolas, monospace', fill: INK }, fmtTimeAtMin(0)));
      svg.appendChild(ns('text', { x: AXIS_W + 6 * CELL_W + 4, y: 12.5, 'text-anchor': 'start', 'font-size': 11.5, 'font-family': 'Consolas, monospace', fill: INK }, fmtTimeAtMin(60)));
      svg.appendChild(ns('text', { x: SVG_W - 3, y: 12.5, 'text-anchor': 'end', 'font-size': 11.5, 'font-family': 'Consolas, monospace', fill: INK }, fmtTimeAtMin(120)));
      const mins = [10, 20, 30, 40, 50];
      mins.forEach((mVal, idx) => {
        svg.appendChild(ns('text', {
          x: AXIS_W + (idx + 1) * CELL_W,
          y: 29,
          'text-anchor': 'middle',
          'font-size': 14.5,
          'font-family': 'Times New Roman, serif',
          fill: '#000'
        }, String(mVal)));
        svg.appendChild(ns('text', {
          x: AXIS_W + (idx + 7) * CELL_W,
          y: 29,
          'text-anchor': 'middle',
          'font-size': 14.5,
          'font-family': 'Times New Roman, serif',
          fill: '#000'
        }, String(mVal)));
      });
    } else {
      for (let i = 0; i < SLOTS; i++) {
        if (i % 2 === 0 || SLOTS <= 6) {
          svg.appendChild(ns('text', {
            x: xOf(i),
            y: 23,
            'text-anchor': 'middle',
            'font-size': 12,
            'font-family': 'Consolas, monospace',
            fill: INK
          }, fmtTimeAtMin(i * step)));
        }
      }
    }

    // Tuy chon hien x / o tren dau bieu do
    if (state.markOnTop) {
      const drawTopMark = (idx, sym) => {
        if (idx === '' || idx == null) return;
        svg.appendChild(ns('text', {
          x: xOf(+idx),
          y: TOP + 17,
          'text-anchor': 'middle',
          'font-size': 16.5,
          'font-weight': 700,
          'font-family': 'Arial, sans-serif',
          fill: INK
        }, sym));
      };
      drawTopMark(state.marks.anes, 'x');
      drawTopMark(state.marks.anesEnd, 'x');
      drawTopMark(state.marks.surg, '⊙');
      drawTopMark(state.marks.surgEnd, '⊙');
    }

    // Ve Huyet ap (xanh duong: thanh doc + vector chevron v o Mx, ^ o Mn)
    const clamp = (val) => Math.max(VMIN - 5, Math.min(VMAX + 5, val));
    const pulsePts = [];

    state.slots.forEach((s, i) => {
      const mx = parseFloat(s.mx);
      const mn = parseFloat(s.mn);
      const p = parseFloat(s.pulse);
      const x = xOf(i);

      if (!isNaN(mx) && !isNaN(mn)) {
        svg.appendChild(ns('line', {
          x1: x, x2: x,
          y1: yOf(clamp(mx)),
          y2: yOf(clamp(mn)),
          stroke: BLUE,
          'stroke-width': 2.1
        }));
      }
      if (!isNaN(mx)) {
        const y = yOf(clamp(mx));
        svg.appendChild(ns('path', {
          d: `M ${x - 6} ${y - 9} L ${x} ${y} L ${x + 6} ${y - 9}`,
          fill: 'none',
          stroke: BLUE,
          'stroke-width': 2.2,
          'stroke-linejoin': 'round',
          'stroke-linecap': 'round'
        }));
      }
      if (!isNaN(mn)) {
        const y = yOf(clamp(mn));
        svg.appendChild(ns('path', {
          d: `M ${x - 6} ${y + 9} L ${x} ${y} L ${x + 6} ${y + 9}`,
          fill: 'none',
          stroke: BLUE,
          'stroke-width': 2.2,
          'stroke-linejoin': 'round',
          'stroke-linecap': 'round'
        }));
      }
      if (!isNaN(p)) {
        pulsePts.push([x, yOf(clamp(p))]);
      }
    });

    // Ve Mach (duong do + cham tron do)
    if (pulsePts.length > 1) {
      svg.appendChild(ns('polyline', {
        points: pulsePts.map((pt) => pt.join(',')).join(' '),
        fill: 'none',
        stroke: RED,
        'stroke-width': 2.6,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }));
    }
    pulsePts.forEach(([px, py]) => {
      svg.appendChild(ns('circle', { cx: px, cy: py, r: 3.4, fill: RED }));
    });
  }

  // ---------- Render Unified Sheet Body (Exact 05/BV2 PDF Structure) ----------
  function markerTextForSlot(i) {
    const parts = [];
    const idx = String(i);
    if (state.marks.anes === idx || state.marks.anesEnd === idx) parts.push('<span class="mark-x">x</span>');
    if (state.marks.surg === idx || state.marks.surgEnd === idx) parts.push('<span class="mark-o">⊙</span>');
    return parts.join(' ');
  }

  function renderSlotCells(arrKey, arr) {
    return Array.from({ length: SLOTS }, (_, i) =>
      `<td class="slot-cell"><span class="ed" contenteditable="true" data-arr="${arrKey}" data-i="${i}">${escHtml(arr[i] || '')}</span></td>`
    ).join('');
  }

  function renderItemRows(listKey, groupLabel, list) {
    return list.map((item, rIdx) => {
      const grpCell = rIdx === 0
        ? `<td rowspan="${list.length}" class="grp-cell">${groupLabel}</td>`
        : '';
      const cells = Array.from({ length: SLOTS }, (_, cIdx) =>
        `<td class="slot-cell"><span class="ed" contenteditable="true" data-list="${listKey}" data-r="${rIdx}" data-i="${cIdx}">${escHtml(item.values[cIdx] || '')}</span></td>`
      ).join('');
      return `
        <tr class="item-row">
          ${grpCell}
          <td class="lbl-l">
            <div class="item-name-wrap">
              <span class="ed" contenteditable="true" data-list-field="${listKey}" data-field="name" data-r="${rIdx}" style="flex:1">${escHtml(item.name)}</span>
              <button class="row-del no-print" title="Xóa dòng" data-del-list="${listKey}" data-r="${rIdx}">×</button>
            </div>
          </td>
          <td class="unit-l"><span class="ed" contenteditable="true" data-list-field="${listKey}" data-field="unit" data-r="${rIdx}">${escHtml(item.unit)}</span></td>
          ${cells}
          <td class="item-total"><span class="ed" contenteditable="true" data-list-field="${listKey}" data-field="total" data-r="${rIdx}">${escHtml(item.total)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function renderSheet() {
    const tbody = $('sheetBody');
    const html = [];

    // Row 1: Danh gia truoc mo | SVG Chart | Nhan xet va ket luan (rowspan 9)
    html.push(`
      <tr>
        <td colspan="2" class="preop-cell">
          <div class="preop-line">Đánh giá trước mổ</div>
          <div class="preop-line">- ASA:<span class="ed" contenteditable="true" data-preop="asa">${escHtml(state.preOp.asa)}</span></div>
          <div class="preop-line">- Dạ dày đầy/Cấp cứu <span class="ed" contenteditable="true" data-preop="daDayDay">${escHtml(state.preOp.daDayDay)}</span></div>
          <div class="preop-line">- Mallampati:<span class="ed" contenteditable="true" data-preop="mallampati">${escHtml(state.preOp.mallampati)}</span></div>
          <div class="preop-line">- Dị ứng:<span class="ed" contenteditable="true" data-preop="diUng">${escHtml(state.preOp.diUng)}</span></div>
          <div class="preop-line">- Tiền sử/Thuốc dùng liên quan GMHS</div>
          <div class="ed preop-note" contenteditable="true" data-preop="tienSu">${escHtml(state.preOp.tienSu)}</div>
          <div class="preop-line" style="margin-top:4px">Bất thường lâm sàng/Cận lâm sàng liên quan GMHS</div>
          <div class="ed preop-note" contenteditable="true" data-preop="batThuong">${escHtml(state.preOp.batThuong)}</div>
        </td>
        <td colspan="13" class="chart-cell">
          <svg id="chartSvg" width="642" height="327"></svg>
        </td>
        <td rowspan="9" class="notes-cell">
          <div class="notes-hdr">Nhận xét và<br>kết luận</div>
          <div class="ed notes-body" contenteditable="true" data-notes="1">${escHtml(state.notes)}</div>
        </td>
      </tr>
    `);

    // Row 2: Nhiet do (°C)
    html.push(`
      <tr class="data-row">
        <td colspan="3" class="lbl-c">Nhiệt độ (<i>°C</i>)</td>
        ${renderSlotCells('temp', state.temp)}
      </tr>
    `);

    // Row 3: Mat mau
    html.push(`
      <tr class="data-row">
        <td colspan="3" class="lbl-c">Mất máu</td>
        ${renderSlotCells('bloodLoss', state.bloodLoss)}
      </tr>
    `);

    // Row 4: Hang trong / Moc x & ⊙ ngay duoi Mat mau (giong Trang 2 PDF)
    html.push(`
      <tr class="marker-row" id="markerRow">
        <td colspan="3"></td>
        ${Array.from({ length: SLOTS }, (_, i) => `<td class="mark-cell" data-mark-slot="${i}">${markerTextForSlot(i)}</td>`).join('')}
      </tr>
    `);

    // Row 5: Nuoc tieu
    html.push(`
      <tr class="data-row">
        <td colspan="3" class="lbl-c">Nước tiểu</td>
        ${renderSlotCells('urine', state.urine)}
      </tr>
    `);

    // Row 6: ALDMP / ALDMPB / ALTMTU
    html.push(`
      <tr class="data-row">
        <td colspan="3" class="lbl-c">ALĐMP/ ALĐMPB/ ALTMTƯ</td>
        ${renderSlotCells('almp', state.almp)}
      </tr>
    `);

    // Row 7: Nhip tho (Lan/phut)
    html.push(`
      <tr class="data-row">
        <td colspan="3" class="lbl-c">Nhịp thở (Lần/phút)</td>
        ${renderSlotCells('respRate', state.respRate)}
      </tr>
    `);

    // Row 8: HO HAP (rowspan 3) | May | TTLT FeCO2
    html.push(`
      <tr class="data-row">
        <td rowspan="3" class="grp-cell">HÔ HẤP</td>
        <td class="lbl-l">Máy <span class="ed" contenteditable="true" data-scalar="mayNote">${escHtml(state.mayNote)}</span></td>
        <td class="resp-lbl">TTLT<br>FeCO2</td>
        ${renderSlotCells('ttlt', state.ttlt)}
      </tr>
    `);

    // Row 9: (blank/note) | Ap luc SpO2
    html.push(`
      <tr class="data-row">
        <td class="lbl-l"><span class="ed" contenteditable="true" data-scalar="respMidNote">${escHtml(state.respMidNote)}</span></td>
        <td class="resp-lbl">Áp lực<br>SpO2</td>
        ${renderSlotCells('spo2', state.spo2)}
      </tr>
    `);

    // Row 10: Me | FiO2 %Hal/ISO /N2O | 12 slots | TONG CONG
    html.push(`
      <tr class="data-row">
        <td class="lbl-l">Mê <span class="ed" contenteditable="true" data-scalar="meNote">${escHtml(state.meNote)}</span></td>
        <td class="resp-lbl">FiO2<br>%Hal/ISO<br>/N2O</td>
        ${renderSlotCells('fio2', state.fio2)}
        <td class="total-hdr">TỔNG<br>CỘNG</td>
      </tr>
    `);

    // Section THUOC
    html.push(renderItemRows('drugs', 'THUỐC', state.drugs));

    // Section DICH TRUYEN
    html.push(renderItemRows('fluids', 'DỊCH<br>TRUYỀN', state.fluids));

    // Section QUAN SAT & TONG THOI GIAN ME
    html.push(`
      <tr class="obs-row">
        <td class="grp-cell" style="vertical-align:top !important">QUAN<br>SÁT</td>
        <td colspan="14"><div class="ed obs-body" contenteditable="true" data-scalar="quanSat">${escHtml(state.quanSat)}</div></td>
        <td style="vertical-align:top !important">
          <div class="anes-time-hdr">TỔNG THỜI<br>GIAN MÊ</div>
          <div class="ed anes-time-val" contenteditable="true" data-scalar="tongThoiGianMe">${escHtml(state.tongThoiGianMe)}</div>
        </td>
      </tr>
    `);

    tbody.innerHTML = html.join('');
    renderChart();
  }

  function updateMarkerRowOnly() {
    document.querySelectorAll('[data-mark-slot]').forEach((td) => {
      td.innerHTML = markerTextForSlot(+td.dataset.markSlot);
    });
  }

  // ---------- Left Editor Panel ----------
  function buildEditor() {
    const wrap = $('vitalTableWrap');
    const rows = state.slots.map((s, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><input data-i="${i}" data-k="mx" value="${escHtml(s.mx)}" placeholder="Mx"></td>
        <td><input data-i="${i}" data-k="mn" value="${escHtml(s.mn)}" placeholder="Mn"></td>
        <td><input data-i="${i}" data-k="pulse" value="${escHtml(s.pulse)}" placeholder="M"></td>
      </tr>
    `).join('');
    wrap.innerHTML = `<table><thead><tr><th>#</th><th>Mx</th><th>Mn</th><th>Mạch</th></tr></thead><tbody>${rows}</tbody></table>`;

    wrap.querySelector('tbody').addEventListener('input', (e) => {
      const i = e.target.dataset.i;
      const k = e.target.dataset.k;
      if (i != null && k) {
        state.slots[+i][k] = e.target.value.trim();
        renderChart();
      }
    });

    $('debugContent').textContent = state.rawDebug || '(Chưa có dữ liệu HIS)';
  }

  function syncToolbarFromState() {
    $('mAnes').value = state.marks.anes || '';
    $('mSurg').value = state.marks.surg || '';
    $('mSurgEnd').value = state.marks.surgEnd || '';
    $('mAnesEnd').value = state.marks.anesEnd || '';
    $('markOnTop').checked = !!state.markOnTop;
  }

  function renderAll() {
    renderHeader();
    renderSheet();
    buildEditor();
    syncToolbarFromState();
  }

  // ---------- Interactive Editing on Sheet ----------
  function bindPageEvents() {
    const page = $('page');

    page.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.f) {
        state.meta[el.dataset.f] = el.textContent.trim();
      } else if (el.dataset.preop) {
        state.preOp[el.dataset.preop] = el.innerText;
      } else if (el.dataset.notes) {
        state.notes = el.innerText;
      } else if (el.dataset.scalar) {
        state[el.dataset.scalar] = el.innerText;
      } else if (el.dataset.arr) {
        state[el.dataset.arr][+el.dataset.i] = el.textContent.trim();
      } else if (el.dataset.list) {
        state[el.dataset.list][+el.dataset.r].values[+el.dataset.i] = el.textContent.trim();
      } else if (el.dataset.listField) {
        state[el.dataset.listField][+el.dataset.r][el.dataset.field] = el.textContent.trim();
      }
    });

    page.addEventListener('click', (e) => {
      const del = e.target.closest('[data-del-list]');
      if (del) {
        const key = del.dataset.delList;
        const idx = +del.dataset.r;
        if (state[key].length > 1) {
          state[key].splice(idx, 1);
          renderSheet();
        }
      }
    });
  }

  // ---------- Toolbar Controls ----------
  function bindToolbar() {
    const map = { mAnes: 'anes', mSurg: 'surg', mSurgEnd: 'surgEnd', mAnesEnd: 'anesEnd' };
    Object.keys(map).forEach((id) => {
      const sel = $(id);
      sel.innerHTML = '<option value="">--</option>' + Array.from({ length: SLOTS }, (_, i) => `<option value="${i}">Mốc ${i + 1}</option>`).join('');
      sel.addEventListener('change', () => {
        state.marks[map[id]] = sel.value;
        updateMarkerRowOnly();
        renderChart();
      });
    });

    $('start').addEventListener('input', renderChart);
    $('step').addEventListener('input', renderChart);
    $('markOnTop').addEventListener('change', (e) => {
      state.markOnTop = e.target.checked;
      renderChart();
    });
    $('print').addEventListener('click', () => {
      document.title = buildExportBaseName();
      window.print();
    });
    $('exportPdf').addEventListener('click', exportPageToPdf);
    $('exportUploadHis').addEventListener('click', exportAndUploadToHis);
    $('saveHis').addEventListener('click', saveBackToHis);
    $('reloadHis').addEventListener('click', reloadFromHis);
    $('addDrug').addEventListener('click', () => {
      state.drugs.push({ name: '', unit: '', values: empty12(), total: '' });
      renderSheet();
    });
    $('addFluid').addEventListener('click', () => {
      state.fluids.push({ name: '', unit: 'ml', values: empty12(), total: '' });
      renderSheet();
    });
    $('loadDemo').addEventListener('click', () => {
      state = createDemo05BV2();
      $('msg').textContent = '';
      renderAll();
    });
    $('toggleDebug').addEventListener('click', () => {
      $('debugPanel').classList.toggle('open');
    });
    $('pdf').addEventListener('change', (e) => {
      if (e.target.files[0]) importPdf(e.target.files[0]);
    });
  }

  function setMsg(text, isOk) {
    const el = $('msg');
    el.textContent = text || '';
    el.classList.toggle('ok', !!isOk);
  }

  function buildExportBaseName() {
    const rawName = (state.meta.hoTen || 'Benh_Nhan')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const code = (state.meta.maPhieu || state.meta.soVaoVienTop || state.meta.soVaoVien || '').replace(/[^A-Za-z0-9_-]/g, '');
    return 'Phieu_GMHS_' + (rawName || 'Benh_Nhan') + (code ? '_' + code : '');
  }

  // Dong goi 1 anh JPEG thanh file PDF 1.4 chuan kho A4 (595.28 x 841.89 pt), chay 100% offline
  function buildSinglePagePdfFromJpeg(jpegBytes, imgW, imgH) {
    const pageW = 595.28;
    const pageH = 841.89;
    const margin = 16;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const ratio = Math.min(maxW / imgW, maxH / imgH);
    const drawW = +(imgW * ratio).toFixed(2);
    const drawH = +(imgH * ratio).toFixed(2);
    const drawX = +((pageW - drawW) / 2).toFixed(2);
    const drawY = +(pageH - margin - drawH).toFixed(2);

    const enc = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let byteLen = 0;

    const pushStr = (s) => {
      const b = enc.encode(s);
      parts.push(b);
      byteLen += b.length;
    };
    const pushBytes = (b) => {
      parts.push(b);
      byteLen += b.length;
    };
    const startObj = (n) => {
      offsets[n] = byteLen;
      pushStr(`${n} 0 obj\n`);
    };

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    startObj(2);
    pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    startObj(3);
    pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
    startObj(4);
    pushStr(`<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');

    const streamStr = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im0 Do\nQ\n`;
    startObj(5);
    pushStr(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);

    const xrefOffset = byteLen;
    pushStr('xref\n0 6\n0000000000 65535 f \n');
    for (let i = 1; i <= 5; i++) {
      pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    return new Blob(parts, { type: 'application/pdf' });
  }

  function downloadBlob(blob, fileName) {
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const res = String(fr.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      fr.onerror = () => reject(new Error('Không chuyển được PDF sang base64.'));
      fr.readAsDataURL(blob);
    });
  }

  async function generatePdfAsset(scale, quality) {
    const pageEl = $('page');
    const clone = pageEl.cloneNode(true);
    clone.querySelectorAll('.no-print, .row-del').forEach((n) => n.remove());
    clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
    clone.querySelectorAll('img').forEach((img) => {
      if (img.classList.contains('hidden') || (img.src && !img.src.startsWith('data:'))) {
        img.remove();
      }
    });
    clone.style.cssText = 'background:#fff;width:732px;min-height:0;padding:10px 14px 12px;margin:0;box-shadow:none;border:none;';

    const styleText = [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    const w = 732;
    const prevMinH = pageEl.style.minHeight;
    pageEl.style.minHeight = '0px';
    const h = Math.max(960, Math.ceil(pageEl.scrollHeight) + 8);
    pageEl.style.minHeight = prevMinH;

    const xhtml = new XMLSerializer().serializeToString(clone);
    const safeCss = (styleText + '\nbody{background:#fff;margin:0}#page{box-shadow:none!important;min-height:0!important}').replace(/\]\]>/g, '');
    const svgMarkup =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<foreignObject width="100%" height="100%">` +
      `<div xmlns="http://www.w3.org/1999/xhtml"><style><![CDATA[${safeCss}]]></style>${xhtml}</div>` +
      `</foreignObject></svg>`;

    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const svgDataUrl = await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.readAsDataURL(svgBlob);
    });

    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Không dựng được ảnh từ biểu mẫu.'));
      im.src = svgDataUrl;
    });

    const sc = scale || 2.4;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * sc);
    canvas.height = Math.round(h * sc);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(sc, sc);
    ctx.drawImage(img, 0, 0, w, h);

    const jpegDataUrl = canvas.toDataURL('image/jpeg', quality || 0.94);
    const b64 = jpegDataUrl.split(',')[1];
    const binStr = atob(b64);
    const jpegBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) jpegBytes[i] = binStr.charCodeAt(i);

    const pdfBlob = buildSinglePagePdfFromJpeg(jpegBytes, canvas.width, canvas.height);
    const fileName = buildExportBaseName() + '.pdf';
    return { pdfBlob, fileName };
  }

  async function exportPageToPdf() {
    const btn = $('exportPdf');
    btn.disabled = true;
    setMsg('Đang tạo file PDF A4...', true);
    try {
      const { pdfBlob, fileName } = await generatePdfAsset(2.5, 0.96);
      downloadBlob(pdfBlob, fileName);
      setMsg(`Đã xuất file PDF: ${fileName}`, true);
    } catch (err) {
      setMsg('Không xuất PDF trực tiếp được (' + err.message + ') — đang mở hộp thoại In để chọn "Save as PDF"...', false);
      document.title = buildExportBaseName();
      window.print();
    } finally {
      btn.disabled = false;
    }
  }

  async function exportAndUploadToHis() {
    if (!window.chrome || !chrome.runtime || !chrome.runtime.sendMessage) {
      setMsg('Chức năng Upload vào HIS chỉ hoạt động khi mở từ Extension trên Chrome/Edge.', false);
      return;
    }
    const btn = $('exportUploadHis');
    btn.disabled = true;
    setMsg('Bước 1/2: Đang tự động xuất file PDF A4...', true);
    let pdfAsset = null;
    try {
      pdfAsset = await generatePdfAsset(2.2, 0.92);
      const pdfBase64 = await blobToBase64(pdfAsset.pdfBlob);
      const autoSubmit = !!($('autoSubmitUpload') && $('autoSubmitUpload').checked);

      setMsg(`Bước 2/2: Đang đẩy file ${pdfAsset.fileName} vào mục Phiếu lâm sàng → Upload file trên HIS...`, true);
      const reply = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'gmhs-upload-pdf-to-his',
          payload: {
            docTitle: 'Phiếu gây mê hồi sức',
            category: 'Phiếu khám',
            note: '',
            fileName: pdfAsset.fileName,
            pdfBase64,
            autoSubmit
          }
        }, (res) => {
          if (chrome.runtime.lastError) {
            return resolve({ ok: false, message: 'Lỗi kết nối Extension: ' + chrome.runtime.lastError.message });
          }
          resolve(res || { ok: false, message: 'Không nhận được phản hồi từ trang HIS.' });
        });
      });

      if (reply && reply.ok) {
        setMsg(reply.message || `Đã tự động upload ${pdfAsset.fileName} lên hồ sơ HIS!`, true);
      } else {
        // Du phong: tai file PDF ve may de bac si khong mat file neu HIS chua mo dung man hinh
        downloadBlob(pdfAsset.pdfBlob, pdfAsset.fileName);
        setMsg(((reply && reply.message) || 'Không tự động upload được lên HIS.') + ` (Đã tự tải sẵn ${pdfAsset.fileName} về máy để bạn upload thủ công.)`, false);
      }
    } catch (err) {
      setMsg('Lỗi khi xuất/upload PDF: ' + err.message, false);
    } finally {
      btn.disabled = false;
    }
  }

  function reloadFromHis() {
    if (!window.chrome || !chrome.runtime || !chrome.runtime.sendMessage) {
      setMsg('Chức năng tải lại từ HIS chỉ hoạt động khi mở từ Extension.', false);
      return;
    }
    setMsg('Đang tải lại dữ liệu mới nhất từ HIS...', true);
    chrome.runtime.sendMessage({ type: 'gmhs-reload-from-his' }, (reply) => {
      if (chrome.runtime.lastError || !reply || !reply.ok) {
        setMsg((reply && reply.message) || 'Không tải lại được từ HIS.', false);
        return;
      }
      state = mapHisDataToModel(reply.data);
      renderAll();
      showLoadedSummary(reply.data);
    });
  }

  function showLoadedSummary(rawData) {
    const filledVitals = state.slots.filter((s) => s.mx || s.mn || s.pulse).length;
    const name = state.meta.hoTen || '(chưa có tên BN)';
    setMsg(`Đã tự động nạp dữ liệu từ HIS: ${name} — ${filledVitals} mốc sinh hiệu.`, true);
    document.title = buildExportBaseName();
  }

  function saveBackToHis() {
    if (!window.chrome || !chrome.runtime || !chrome.runtime.sendMessage) {
      setMsg('Chức năng đẩy dữ liệu về HIS chỉ hoạt động khi mở trang này từ Extension trên Chrome/Edge.', false);
      return;
    }
    const autoClickSave = !!($('autoSaveHis') && $('autoSaveHis').checked);
    setMsg('Đang đẩy dữ liệu về phiếu HIS...', true);
    chrome.runtime.sendMessage({
      type: 'gmhs-save-to-his',
      focusHisTab: !autoClickSave,
      payload: {
        slots: state.slots,
        notes: state.notes,
        temp: state.temp,
        bloodLoss: state.bloodLoss,
        urine: state.urine,
        almp: state.almp,
        respRate: state.respRate,
        ttlt: state.ttlt,
        spo2: state.spo2,
        fio2: state.fio2,
        drugs: state.drugs,
        fluids: state.fluids,
        quanSat: state.quanSat,
        tongThoiGianMe: state.tongThoiGianMe,
        autoClickSave
      }
    }, (reply) => {
      if (chrome.runtime.lastError) {
        setMsg('Lỗi kết nối Extension: ' + chrome.runtime.lastError.message, false);
        return;
      }
      if (reply && reply.ok) {
        setMsg(reply.message || `Đã đẩy ${reply.updatedCount || 0} ô về HIS thành công.`, true);
      } else {
        setMsg((reply && reply.message) || 'Không đẩy được dữ liệu về HIS.', false);
      }
    });
  }

  // ---------- Nhap PDF tu HIS (ho tro nhieu trang) ----------
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
  const WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  function loadPdfJs() {
    return new Promise((res, rej) => {
      if (window.pdfjsLib) return res();
      const s = document.createElement('script');
      s.src = PDFJS;
      s.onload = res;
      s.onerror = () => rej(new Error('Không tải được pdf.js (trang mở từ extension bị chặn CDN, hãy mở viewer.html trực tiếp bằng file).'));
      document.head.appendChild(s);
    });
  }

  async function importPdf(file) {
    try {
      await loadPdfJs();
      pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;

      const getPageItems = async (num) => {
        const page = await pdf.getPage(num);
        const vp = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const sc = 950 / vp.width;
        return tc.items
          .map((it) => ({ s: it.str.trim(), x: it.transform[4] * sc, y: (vp.height - it.transform[5]) * sc }))
          .filter((i) => i.s);
      };

      const groupLines = (items) => {
        const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
        const lines = [];
        let cur = null, cy = -99;
        sorted.forEach((i) => {
          if (Math.abs(i.y - cy) > 6) { cur = []; lines.push(cur); cy = i.y; }
          cur.push(i.s);
        });
        return lines.map((l) => l.join(' '));
      };

      const p1 = await getPageItems(1);
      const X0 = 348, CW = 39.5;
      const slotsRaw = Array.from({ length: SLOTS }, () => []);
      p1.forEach((it) => {
        const c = Math.floor((it.x - X0) / CW);
        if (c < 0 || c >= SLOTS || it.y < 580 || it.y > 1250) return;
        if (/^\d{2,3}$/.test(it.s)) {
          const isPulse = p1.some((o) => /^m$/i.test(o.s) && Math.abs(o.x - it.x) < 16 && it.y - o.y > 0 && it.y - o.y < 28);
          slotsRaw[c].push(isPulse ? 'm ' + it.s : it.s);
        }
      });

      const headerLines = groupLines(p1.filter((i) => i.y < 575));
      const preOpLines = groupLines(p1.filter((i) => i.y >= 575 && i.x < 255));
      const rightNoteLines = groupLines(p1.filter((i) => i.y >= 575 && i.x > 820));

      let footerLines = [];
      if (pdf.numPages >= 3) {
        const p3 = await getPageItems(3);
        footerLines = groupLines(p3.filter((i) => i.y > 180));
      } else if (pdf.numPages === 2) {
        const p2 = await getPageItems(2);
        footerLines = groupLines(p2.filter((i) => i.y > 900));
      }

      state = mapHisDataToModel({
        source: 'pdf-import',
        headerText: headerLines,
        preOpText: preOpLines.join('\n'),
        rightNotesText: rightNoteLines.join('\n'),
        footerText: footerLines,
        slotsRaw,
        lower: []
      });
      renderAll();
      $('msg').textContent = 'Đã nhập từ PDF HIS. Hãy kiểm tra lại số liệu và bổ sung mục SpO2/thuốc nếu cần trước khi in.';
    } catch (e) {
      $('msg').textContent = e.message;
    }
  }

  // ---------- Khoi dong ----------
  bindToolbar();
  bindPageEvents();

  if (/[?&]demo/.test(location.search)) {
    state = createDemo05BV2();
    renderAll();
    return;
  }

  if (window.chrome && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get('gmhsData', (r) => {
      if (r && r.gmhsData) {
        state = mapHisDataToModel(r.gmhsData);
        renderAll();
        showLoadedSummary(r.gmhsData);
      } else {
        state = createDemo05BV2();
        renderAll();
        setMsg('Chưa có dữ liệu từ HIS — đang hiển thị mẫu Bệnh viện Mắt Sài Gòn Ngô Gia Tự (05/BV2) để xem trước.', false);
      }
    });
  } else {
    state = createDemo05BV2();
    renderAll();
  }
})();
