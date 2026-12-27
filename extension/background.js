// Quan ly giao tiep 2 chieu giua tab HIS (content.js) va trang ve/in (viewer.html).
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  // 1. HIS -> mo viewer.html va luu lai tabId + frameId nguon
  if (msg.type === 'gmhs-open') {
    const source = sender && sender.tab
      ? { tabId: sender.tab.id, frameId: sender.frameId || 0, url: sender.url || sender.tab.url || '' }
      : null;
    chrome.storage.local.set({ gmhsData: msg.data, gmhsSource: source }, () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('viewer.html') });
      sendResponse({ ok: true });
    });
    return true;
  }

  // 2. viewer.html -> day du lieu da sua nguoc ve dung tab/frame HIS dang mo
  if (msg.type === 'gmhs-save-to-his') {
    chrome.storage.local.get('gmhsSource', (res) => {
      const src = res && res.gmhsSource;
      if (!src || src.tabId == null) {
        sendResponse({
          ok: false,
          message: 'Không tìm thấy tab HIS nguồn. Hãy mở phiếu từ HIS bằng nút "Vẽ biểu đồ & In GMHS" trước.'
        });
        return;
      }

      const sendOpts = src.frameId != null ? { frameId: src.frameId } : undefined;
      chrome.tabs.sendMessage(src.tabId, { type: 'gmhs-apply-data', payload: msg.payload }, sendOpts, (reply) => {
        if (chrome.runtime.lastError) {
          sendResponse({
            ok: false,
            message: 'Không kết nối được với phiếu HIS (có thể tab HIS đã đóng hoặc vừa tải lại). Chi tiết: ' + chrome.runtime.lastError.message
          });
          return;
        }
        if (reply && reply.ok && msg.focusHisTab) {
          chrome.tabs.update(src.tabId, { active: true });
        }
        if (reply && reply.ok && msg.payload && msg.payload.autoClickSave && !reply.clickedSave && src.frameId !== 0) {
          chrome.tabs.sendMessage(src.tabId, { type: 'gmhs-click-save-top' }, { frameId: 0 }, (topReply) => {
            if (!chrome.runtime.lastError && topReply && topReply.clickedSave) {
              reply.clickedSave = true;
              reply.saveButtonLabel = topReply.saveButtonLabel;
            }
            sendResponse(reply);
          });
          return;
        }
        sendResponse(reply || { ok: false, message: 'Không nhận được phản hồi từ trang HIS.' });
      });
    });
    return true;
  }

  // 3. viewer.html -> doc lai du lieu moi nhat tu tab HIS dang mo
  if (msg.type === 'gmhs-reload-from-his') {
    chrome.storage.local.get('gmhsSource', (res) => {
      const src = res && res.gmhsSource;
      if (!src || src.tabId == null) {
        sendResponse({ ok: false, message: 'Chưa có tab HIS nguồn. Hãy bấm nút "Vẽ biểu đồ & In GMHS" trên HIS trước.' });
        return;
      }
      const sendOpts = src.frameId != null ? { frameId: src.frameId } : undefined;
      chrome.tabs.sendMessage(src.tabId, { type: 'gmhs-extract-now' }, sendOpts, (reply) => {
        if (chrome.runtime.lastError || !reply || !reply.ok) {
          sendResponse({
            ok: false,
            message: (reply && reply.message) || 'Không đọc lại được từ HIS: ' + (chrome.runtime.lastError ? chrome.runtime.lastError.message : 'tab đã đóng/tải lại')
          });
          return;
        }
        chrome.storage.local.set({ gmhsData: reply.data }, () => {
          sendResponse({ ok: true, data: reply.data });
        });
      });
    });
    return true;
  }

  // 4. viewer.html -> tu dong day file PDF vao muc "Phieu lam sang -> Upload file" tren trang Chi tiet benh an cua HIS
  if (msg.type === 'gmhs-upload-pdf-to-his') {
    chrome.storage.local.get('gmhsSource', async (res) => {
      try {
        const src = res && res.gmhsSource;
        const candidateTabIds = [];
        if (src && src.tabId != null) candidateTabIds.push(src.tabId);

        // Tim them cac tab HIS dang mo (uu tien tab SearchMedicalRecord / Chi tiet benh an)
        const hisTabs = await new Promise((resolve) => {
          chrome.tabs.query({ url: 'https://ngt.his.medicalsaigon.com/*' }, (tabs) => resolve(tabs || []));
        });
        hisTabs
          .sort((a, b) => (/SearchMedicalRecord/i.test(b.url || '') ? 1 : 0) - (/SearchMedicalRecord/i.test(a.url || '') ? 1 : 0))
          .forEach((t) => {
            if (t.id != null && !candidateTabIds.includes(t.id)) candidateTabIds.push(t.id);
          });

        if (!candidateTabIds.length) {
          sendResponse({
            ok: false,
            message: 'Không tìm thấy tab HIS nào đang mở (https://ngt.his.medicalsaigon.com). Hãy mở màn hình "Chi tiết bệnh án" trên HIS trước.'
          });
          return;
        }

        // Thu tung tab (frameId: 0 la trang Chi tiet benh an) de tim nut Upload file duoi muc Phieu lam sang
        let lastErr = '';
        for (const tabId of candidateTabIds) {
          const check = await new Promise((resolve) => {
            chrome.tabs.sendMessage(tabId, { type: 'gmhs-has-clinical-upload' }, { frameId: 0 }, (r) => {
              if (chrome.runtime.lastError) return resolve({ ok: false, err: chrome.runtime.lastError.message });
              resolve(r || { ok: false });
            });
          });
          if (check && check.ok) {
            // Chuyen focus sang tab Chi tiet benh an de nguoi dung nhin thay truc tiep qua trinh upload
            chrome.tabs.update(tabId, { active: true });
            const uploadReply = await new Promise((resolve) => {
              chrome.tabs.sendMessage(tabId, { type: 'gmhs-do-clinical-upload', payload: msg.payload }, { frameId: 0 }, (r) => {
                if (chrome.runtime.lastError) return resolve({ ok: false, message: chrome.runtime.lastError.message });
                resolve(r || { ok: false, message: 'Không nhận được phản hồi từ trang HIS.' });
              });
            });
            sendResponse(uploadReply);
            return;
          }
          if (check && check.err) lastErr = check.err;
        }

        sendResponse({
          ok: false,
          message: 'Không tìm thấy mục "Phiếu lâm sàng → Upload file" trên các tab HIS đang mở. Hãy mở màn hình "Chi tiết bệnh án" trên HIS rồi thử lại.' + (lastErr ? ' (' + lastErr + ')' : '')
        });
      } catch (e) {
        sendResponse({ ok: false, message: 'Lỗi khi kết nối HIS: ' + e.message });
      }
    });
    return true;
  }
});
