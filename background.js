const OFFSCREEN_URL = 'offscreen.html';

let offscreenCreating = null;

async function hasOffscreenDocument() {
  return typeof chrome.offscreen?.hasDocument === 'function'
    ? chrome.offscreen.hasDocument()
    : false;
}

async function ensureOffscreenDocument() {
  if (!chrome.offscreen) return false;
  if (await hasOffscreenDocument()) return true;

  if (!offscreenCreating) {
    offscreenCreating = chrome.offscreen.createDocument({
      url: OFFSCREEN_URL,
      reasons: ['CLIPBOARD'],
      justification: '读取剪贴板内容，供 QuickWrite 使用'
    }).then(() => true).catch((error) => {
      // 已存在时会创建失败，按可用处理
      if (String(error).includes('Only a single offscreen document')) return true;
      console.warn('[QuickWrite] 创建剪贴板辅助页面失败：', error);
      return false;
    }).finally(() => {
      offscreenCreating = null;
    });
  }

  return offscreenCreating;
}

async function readClipboardViaOffscreen() {
  const ready = await ensureOffscreenDocument();
  if (!ready) return null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await chrome.runtime.sendMessage({ type: 'OFFSCREEN_READ_CLIPBOARD' });
      if (result) return result.ok ? (result.text || '') : null;
    } catch (error) {
      // 辅助页面脚本可能尚未就绪，稍后重试
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  return null;
}

async function triggerFill(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'QF_TRIGGER' });
    return;
  } catch (error) {
    // 标签页可能早于扩展加载，内容脚本还没注入
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ['content.js']
    });
    await chrome.tabs.sendMessage(tabId, { type: 'QF_TRIGGER' });
  } catch (error) {
    console.warn('[QuickWrite] 当前页面无法注入脚本：', error);
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'fill-focused') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || typeof tab.id !== 'number') return;

  await triggerFill(tab.id);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'QF_READ_CLIPBOARD') return;

  readClipboardViaOffscreen()
    .then((text) => sendResponse({ ok: text !== null, text: text === null ? '' : text }))
    .catch(() => sendResponse({ ok: false, text: '' }));

  return true;
});
