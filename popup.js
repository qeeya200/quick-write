const shortcutEl = document.getElementById('shortcut');
const changeButton = document.getElementById('change-shortcut');
const presetInput = document.getElementById('preset');
const saveButton = document.getElementById('save');
const statusEl = document.getElementById('status');

chrome.commands.getAll((commands) => {
  const command = commands.find((item) => item.name === 'fill-focused');
  shortcutEl.textContent = command && command.shortcut ? command.shortcut : '未设置';
});

changeButton.addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

chrome.storage.local.get('presetText').then((data) => {
  presetInput.value = typeof data.presetText === 'string' ? data.presetText : '';
});

saveButton.addEventListener('click', async () => {
  await chrome.storage.local.set({ presetText: presetInput.value });
  statusEl.textContent = '已保存';
  window.setTimeout(() => {
    statusEl.textContent = '';
  }, 1500);
});
