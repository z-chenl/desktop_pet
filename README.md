# Desktop_pet · 橘猫桌宠

一只住在桌面上的橘猫。点它会蹭手，睡着后会先醒一会儿。按住拖到合适的位置，右键拿出毛线球，或者把一件想记住的事交给它。M1 支持一张本地便签、专注和提醒，无需模型。当前分支是待 Windows 实机验收的试用版。

[![橘猫互动动画节选](docs/iterations/M1-DESKTOP-PET/preview.webp)](docs/iterations/M1-DESKTOP-PET/DEMO.md)

[60 秒演示及实际窗口](docs/iterations/M1-DESKTOP-PET/DEMO.md) · [Windows 试用与备份](docs/iterations/M1-DESKTOP-PET/RUNBOOK.md) · [验证记录](docs/iterations/M1-DESKTOP-PET/EVIDENCE.md) · [当前状态](docs/STATUS.md)

## 启动橘猫

使用 Node.js 24 和 npm 11。第一次安装需要联网获取依赖。本分支新增鼠标同步依赖，升级后先按锁文件安装。依赖已是当前版本时从第二条命令开始。

```sh
npm ci
npm run dev:pet
```

- 右键猫身打开便签、计时、玩具或设置。找不到猫时，右键托盘图标选择「回到主屏」。关闭面板会保留计时，完全退出请用托盘菜单。
- 右键猫身 →「猫爪便签」→「显示便签键名」。只在便签输入框获得焦点时显示对应键名。点画面键盘不会敲键，仍可从菜单「演示双爪敲键」看回放。
- 想让橘猫跟你一起打字，右键猫身 → 设置 →「同步桌面打字节奏」。开关默认关闭。开启后在其他应用慢打用单爪、快打用双爪，停手后回握鼠标。只在本机感知节奏，密码框也可能触发。详见[平台说明、截图与实测](docs/iterations/TABBY-2D/r11/README.md)。
- 左击或右击猫爪下的小鼠标，对应一侧会亮起。若要跟随其他应用中的鼠标点击，请在设置打开「同步桌面鼠标左右键」。该功能默认关闭，仅在本机处理，隐藏或穿透时暂停。[查看按键演示和平台支持](docs/iterations/TABBY-2D/r10/README.md)
- `npm run check` 检查类型、测试和两套生产构建。`npm run package:pet:win` 构建未签名的 Windows x64 ZIP，输出在 `release/pet/`。不在 Git 中提交安装包。
- 便签和计时以明文留在本机。设备休眠或应用退出时不会唤醒设备，到期事项恢复后可查看。请勿用于关键闹钟。
- 下方 M0 人格验证工作台有独立入口和数据。桌宠当前使用固定短句，个人语气实验保留到后续阶段。

## 启动工作台

开发环境按 M0 说明使用 Node.js 24.x。在仓库根目录执行以下命令；首次安装依赖和 Electron 需要网络。Windows PowerShell 若限制 npm 脚本，可使用 `npm.cmd`。

```sh
npm ci
npm run dev
```

真实试聊另需本机 Ollama 与已安装的本地 GGUF 模型。先退出已有的 Ollama 实例，在单独的 PowerShell 窗口运行以下命令，确认服务日志显示云功能已关闭，再在工作台检测模型。

```powershell
$env:OLLAMA_NO_CLOUD = "1"
$env:OLLAMA_HOST = "127.0.0.1:11434"
ollama serve
```

macOS 终端可用 `OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11434 ollama serve`。在“调教与发布”选择本地模型、保存草稿并发布测试人格，再到“试聊与评估”试用。仅查看界面可运行 `npm run dev:ui`；该预览没有桌面数据与推理接口。

## 验证与资料

安装依赖后，`npm run check` 依次进行类型检查、模拟模型测试和生产构建。原包 README 记载 Linux／Node 24 下 41 项测试和构建通过。本次 Windows 初始化的证据见[工作记录](docs/iterations/BOOTSTRAP/WORKLOG.md)。真实模型风格、断网使用及两个目标系统的运行与安装均待实测。

- [协作入口](AGENTS.md) · [产品要求与模块](docs/PROJECT.md) · [变更记录](CHANGELOG.md)
- [M0 原版使用说明及历史验证记录](https://github.com/z-chenl/desktop_pet/blob/b777b37644ecea353f0d5d4fda4ac1d44dcb8f51/README.md) · [原型验收项目](docs/M0-ACCEPTANCE.md) · [分发说明](docs/DISTRIBUTION.md)

原版资料反映打包时的环境与计划；仓库当前为公开可读。个人数据库、聊天和私人评估导出请保存在本地。
