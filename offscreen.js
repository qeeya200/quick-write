chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'OFFSCREEN_READ_CLIPBOARD') return;

  navigator.clipboard.readText()
    .then((text) => sendResponse({ ok: true, text }))
    .catch((error) => sendResponse({ ok: false, text: '', error: String(error) }));

  return true;
});
