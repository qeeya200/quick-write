(() => {
  // 页面可能被重复注入，避免重复注册监听
  if (window.__quickFillReady) return;
  window.__quickFillReady = true;

  const SUPPORTED_INPUT_TYPES = new Set([
    'text', 'search', 'url', 'tel', 'email', 'password', 'number'
  ]);

  // 穿透 shadow DOM，找到真正持有焦点的元素
  function getActiveElementDeep() {
    let element = document.activeElement;
    while (element && element.shadowRoot && element.shadowRoot.activeElement) {
      element = element.shadowRoot.activeElement;
    }
    return element;
  }

  function getEditableTarget() {
    const element = getActiveElementDeep();
    if (!element) return null;

    if (element.tagName === 'TEXTAREA') return element;

    if (element.tagName === 'INPUT') {
      const type = (element.getAttribute('type') || 'text').toLowerCase();
      return SUPPORTED_INPUT_TYPES.has(type) ? element : null;
    }

    return element.isContentEditable ? element : null;
  }

  async function readClipboard() {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        return await navigator.clipboard.readText();
      }
    } catch (error) {
      // 页面权限策略可能禁止直接读取，稍后交给后台兜底
    }

    try {
      const result = await chrome.runtime.sendMessage({ type: 'QF_READ_CLIPBOARD' });
      if (result && result.ok) return result.text || '';
    } catch (error) {
      // 扩展上下文失效时忽略
    }

    return null;
  }

  async function readPresetText() {
    try {
      const data = await chrome.storage.local.get('presetText');
      return typeof data.presetText === 'string' ? data.presetText : '';
    } catch (error) {
      return '';
    }
  }

  // 调用原生 setter 赋值，让 React、Vue 等框架能感知到变化
  function setNativeValue(element, value) {
    const prototype = element.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');

    if (!descriptor || !descriptor.set) {
      element.value = value;
      return;
    }

    descriptor.set.call(element, value);
  }

  function fillTextControl(element, text) {
    let start = element.value.length;
    let end = start;

    try {
      if (typeof element.selectionStart === 'number' && typeof element.selectionEnd === 'number') {
        start = element.selectionStart;
        end = element.selectionEnd;
      }
    } catch (error) {
      // number 等类型不支持选区，直接追加到末尾
    }

    const nextValue = element.value.slice(0, start) + text + element.value.slice(end);

    // 有些站点用 readonly 或 disabled 阻止输入，写入期间临时放开
    const wasReadonly = element.hasAttribute('readonly');
    const wasDisabled = element.hasAttribute('disabled');
    if (wasReadonly) element.removeAttribute('readonly');
    if (wasDisabled) element.removeAttribute('disabled');

    setNativeValue(element, nextValue);

    try {
      const caret = start + text.length;
      element.selectionStart = caret;
      element.selectionEnd = caret;
    } catch (error) {
      // 忽略不支持选区的控件
    }

    // 触发事件，模拟真实输入，让页面脚本和框架同步状态
    element.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      composed: true,
      inputType: 'insertText',
      data: text
    }));
    element.dispatchEvent(new Event('change', { bubbles: true }));

    if (wasReadonly) element.setAttribute('readonly', '');
    if (wasDisabled) element.setAttribute('disabled', '');
  }

  function fillContentEditable(element, text) {
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      // 忽略聚焦失败
    }

    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, text);
    } catch (error) {
      inserted = false;
    }

    if (inserted) return;

    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && element.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();

      const textNode = document.createTextNode(text);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);

      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      element.appendChild(document.createTextNode(text));
    }

    element.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      composed: true,
      inputType: 'insertText',
      data: text
    }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function handleTrigger() {
    const target = getEditableTarget();
    if (!target) return false;

    let text = await readClipboard();
    if (!text) {
      text = await readPresetText();
    }
    if (!text) return false;

    try {
      target.focus({ preventScroll: true });
    } catch (error) {
      // 忽略聚焦失败
    }

    if (target.isContentEditable) {
      fillContentEditable(target, text);
    } else {
      fillTextControl(target, text);
    }

    return true;
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.type !== 'QF_TRIGGER') return;

    handleTrigger()
      .then((filled) => sendResponse({ ok: filled }))
      .catch(() => sendResponse({ ok: false }));

    // 异步响应，保持消息通道
    return true;
  });
})();
