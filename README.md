# QuickWrite

一个 Chromium 浏览器扩展：聚焦输入框后按下快捷键，把剪贴板内容直接写入输入框，绕过部分网页对粘贴的限制。

仓库地址：<https://gitee.com/n008/quick-write>

## 功能

- 快捷键写入：默认 `Ctrl+O`（macOS 为 `Control+O`），可自定义
- 按光标位置写入：有选区时替换选区，无选区时插入到光标处
- 支持常见输入控件：
  - `input`：text、search、url、tel、email、password、number
  - `textarea`
  - `contenteditable` 富文本区域
  - 可穿透 Shadow DOM 查找当前焦点元素
- 写入后派发 `input` 与 `change` 事件，兼容 React、Vue 等框架的受控组件
- 对临时处于 `readonly` 或 `disabled` 的控件，写入期间临时解除限制，写入后恢复
- 剪贴板为空或读取失败时，自动回退到弹窗中保存的备用文本
- 弹窗支持浅色与深色主题

## 安装

1. 克隆或下载本仓库
2. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）
3. 开启右上角的“开发者模式”
4. 点击“加载已解压的扩展程序”，选择本项目目录
5. 将 QuickWrite 固定到工具栏

## 使用

1. 复制要写入的内容
2. 点击目标输入框，把光标放到需要插入的位置
3. 按下快捷键（默认 `Ctrl+O`）
4. 内容会写入当前焦点位置

如果剪贴板读取不到内容，可以在扩展弹窗的“备用文本”中填写一段文字并保存。触发时会优先使用剪贴板，失败后回退到备用文本。

## 修改快捷键

- 点击扩展图标，在弹窗中点击“修改快捷键”
- 或直接打开 `chrome://extensions/shortcuts`，找到 QuickWrite 重新分配

如果默认的 `Ctrl+O` 与浏览器或系统快捷键冲突，请在上述页面改为其他组合。

## 支持范围与限制

支持：

- 普通输入框、文本域、可编辑区域
- 单页应用中的受控组件
- 部分 Shadow DOM 内的输入框

不支持或可能失效：

- `chrome://`、`edge://`、扩展商店等受保护的浏览器页面
- 基于 iframe 或独立编辑器的富文本区域（焦点不在当前文档的可编辑元素中）
- 无法注入内容脚本的页面
- 页面通过其他方式拦截输入的场景

## 工作原理

1. `background.js` 监听扩展快捷键，向当前标签页发送触发消息；必要时补注入 `content.js`
2. `content.js` 找到真正持有焦点的可编辑元素，优先通过 `navigator.clipboard` 读取剪贴板
3. 页面权限不允许时，后台通过 `offscreen.html` 与 `offscreen.js` 读取剪贴板
4. 仍然无法获取时，读取 `chrome.storage.local` 中保存的备用文本
5. 使用原生 `value` setter 赋值并派发 `input`、`change` 事件，让页面状态同步

## 项目结构

| 文件 | 说明 |
| --- | --- |
| `manifest.json` | 扩展清单（Manifest V3） |
| `background.js` | 快捷键监听、内容脚本注入、剪贴板读取兜底 |
| `content.js` | 定位焦点输入框并写入文本 |
| `offscreen.html` / `offscreen.js` | 离屏文档，用于读取剪贴板 |
| `popup.html` / `popup.js` | 扩展弹窗：快捷键展示、备用文本保存 |

## 权限说明

| 权限 | 用途 |
| --- | --- |
| `clipboardRead` | 读取剪贴板内容 |
| `scripting` | 向尚未注入内容脚本的页面补注入 |
| `storage` | 保存备用文本 |
| `offscreen` | 在后台离屏文档中读取剪贴板 |
| `<all_urls>` | 在所有网页中响应快捷键 |

## 开发

项目使用原生 HTML、CSS 与 JavaScript，无需构建。

- 修改代码后，在扩展管理页点击刷新按钮即可生效
- 调试后台逻辑：在 `chrome://extensions` 中点击 QuickWrite 的“Service Worker”
- 调试页面逻辑：在目标页面打开开发者工具，查看 `content.js` 的输出
- 调试弹窗：右键扩展图标，选择“审查弹出内容”

## 反馈

欢迎在仓库提交 Issue 或 Pull Request：<https://gitee.com/n008/quick-write>
