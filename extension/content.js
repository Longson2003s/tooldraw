// Chay trong moi frame. Chi hoat dong trong frame chua phieu GMHS (table.data-table + textarea).
// CHI DOC du lieu, khong ghi gi len HIS.
(function () {
  if (!/\/file\/HTMLTicket/i.test(location.pathname)) return;
  const SLOTS = 12;

  function cellText(c) {
    const ta = c.querySelector('textarea');
    return ta ? ta.value.trim() : c.textContent.replace(/\s+/g, ' ').trim();
  }

  function extract() {
    const tbl = document.querySelector('table.data-table');
    if (!tbl) return null;

    // Header: lay text truoc bang, thay textarea bang gia tri
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('textarea').forEach((t) => t.replaceWith(document.createTextNode(' ' + t.value + ' ')));
    clone.querySelectorAll('script,style,button').forEach((n) => n.remove());
    const ct = clone.querySelector('table.data-table');
    if (ct) ct.remove();
    const headerText = clone.innerText
      .split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

    const rows = [...tbl.rows];
    const slots = Array.from({ length: SLOTS }, () => []); // raw texts per slot (vital area)
    const lower = [];
    let inVital = true;
    rows.forEach((tr, i) => {
      if (i === 0) return;
      const cells = [...tr.cells];
      const label = cells.filter((c) => !c.querySelector('textarea')).map(cellText).filter(Boolean).join(' ');
      const tas = [...tr.querySelectorAll('textarea')];
      if (inVital && /nhiệt độ/i.test(label)) inVital = false;
      if (inVital) {
        const vals = tas.map((t) => t.value.trim());
        const use = vals.length >= SLOTS ? vals.slice(-SLOTS) : [];
        use.forEach((v, k) => { if (v) slots[k].push(v); });
      } else {
        const vals = tas.map((t) => t.value.trim());
        lower.push({ label, values: vals.length >= SLOTS ? vals.slice(-SLOTS) : [], extra: vals.length >= SLOTS ? '' : vals.join(' ') });
      }
    });
    return { source: 'his-dom', headerText, slotsRaw: slots, lower };
  }

  function addButton() {
    if (document.getElementById('gmhs-draw-btn')) return;
    const b = document.createElement('button');
    b.id = 'gmhs-draw-btn';
    b.textContent = 'Ve bieu do & In GMHS';
    b.style.cssText = 'position:fixed;top:8px;right:8px;z-index:99999;padding:8px 12px;background:#0b7a3b;color:#fff;border:0;border-radius:6px;font:600 13px sans-serif;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.3)';
    b.addEventListener('click', () => {
      const data = extract();
      if (!data) { alert('Khong tim thay bang phieu GMHS.'); return; }
      chrome.runtime.sendMessage({ type: 'gmhs-open', data });
    });
    document.body.appendChild(b);
  }

  if (document.querySelector('table.data-table')) addButton();
  else new MutationObserver((_, o) => { if (document.querySelector('table.data-table')) { addButton(); o.disconnect(); } })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
