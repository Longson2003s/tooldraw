chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'gmhs-open') {
    chrome.storage.local.set({ gmhsData: msg.data }, () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('viewer.html') });
    });
  }
});
