# TABBY-2D r10 · Windows 实机交接

Codex 自测。本机日志日期 2026-12-16（UTC+08:00）。[交接版本](https://github.com/z-chenl/desktop_pet/commit/4c9eb268542c272e40c75d5eeaee9cc1bf26c187) 的产品源码、动画及锁文件保持不变。[检出修复](https://github.com/z-chenl/desktop_pet/commit/5fe0cd36498f6300f6134a784e96d8e5654bfd6c) 仅指定单个 JSON 文件的换行。Cloud [清单](SHA256SUMS) 按交接提交的原始 Git 对象复算，20/20 相符。

## 环境与回归

- Windows 11 家庭版 x64 10.0.26300，16 个逻辑处理器。单屏 2560 × 1440、240 Hz、缩放 150%。Electron 报告桌面 1707 × 960 DIP，工作区 1707 × 912 DIP。
- 仅在当前进程优先使用 Node 24.22.3、npm 11.19.1。旧的 `node_modules` 和 `dist` 保留在本轮本机目录的 `previous/`。执行 `npm.cmd ci --include=dev --no-audit --no-fund --prefer-offline`，按锁文件安装 342 个包。npm 提示 electron-winstaller、esbuild 和 koffi 的脚本授权配置，未改全局策略。安装后缺 Electron 可执行文件，核对既有 Windows x64 缓存 ZIP 后用 `node.exe node_modules/electron/install.js` 补齐。实测使用 Electron 45.4.1、Koffi 2.16.4。
- 首次 `npm.cmd run check` 发现 148 项，146 通过、1 失败、1 跳过。Git 自动换行把 `src/pet/animation/tabby.json` 检出为 CRLF，分层重建逐字节比较失败。生成结果与提交内原件一致。固定该文件为 LF 后，在独立路径用 `git checkout-index` 复验，原件和检出结果的对象编号均为 `76d794b8be84a50c865095909fa9a720af64f60b`。
- 重跑完整检查，类型检查、工作台构建和桌宠构建成功。147 项通过、0 失败、1 跳过。文件权限失败用例在 Windows 按 [测试定义](../../../../test/pet-store.test.ts) 跳过。未下载或调用模型。
- 本机 Chrome 与隔离安装的 Playwright 1.62.1 执行 `scripts/check-tabby-2d.mjs`、`scripts/check-tabby-joints.mjs`、`scripts/check-tabby-mouse.mjs`。180 / 240 / 300 DIP 各 605 帧连通，最小边距分别为 9 / 13 / 16。关节检查 3,228 帧无失败，三档共 12 组按键亮区正确。

## Windows 窗口和输入

体验窗口直接运行 `node_modules\electron\dist\electron.exe dist/pet`。测试另起隔离用户目录的 Electron 实例，加载同一构建的主进程。通过 Windows 系统输入接口注入动作，按窗口句柄校验目标，只向测试猫与独立 WinForms 空白窗口发按键。设置面板由自动化操作。未给体验窗口开启跨应用同步。

首次空白窗口置顶，挡住测试猫。命中保护在首击前停止，日志出现 `unexpected target`。去掉测试背景置顶后重测，以下各轮均有完成标记。不能只凭宿主退出码判成功。

| 测试 | Codex 实测 |
| --- | --- |
| 左右键分离 | 180 / 240 / 300 DIP 各测直接点击小鼠标、开启同步后点击另一窗口。左按、再按右、单独松左、全松、单独长按右、再松开，六步的左右按压值和亮区符合预期。标准大小跨应用前四步的金色像素数为 191、354、129、0。 |
| 快按与中键 | 标准大小下跨应用左右交替。两批各 12 次，实测平均按住 52.8 和 12.6 ms。每批收到左 6、右 6、释放 12，最后两侧均复位。两次中键未触发。这里只统计本轮合成输入的状态变化，极短点击仍受系统采样限制。 |
| 开关及隐藏 | 缺少同步字段的旧设置默认关闭。开启后整窗穿透使反馈停用，恢复互动后可用。隐藏再显示无粘键，关闭同步后外部按键无反馈。另测设置面板打开时，隐藏前 4.1 秒收到 67 次形状更新，隐藏 5.2 秒为 0，恢复后 4 秒为 70。 |
| 透明窗口 | 原生窗口 240 DIP，对应 360 × 360 物理像素。Win32 返回非矩形区域，480 × 480 画布角点 alpha 为 0，透明区可点到底层窗口。 |
| 连续性 | 拖放期间统计主进程收到的窗口形状更新。普通模式 706 次，间隔 P95 为 18.6 ms，最大 20 ms。专注模式 711 次，P95 为 18.6 ms，最大 23 ms。这些间隔不能代表显示器实际呈现帧率。 |

| 模式（150%） | 猫身收到按下与释放 | 透明区命中下层 | 拖放、松手稳定、位置写入 |
| --- | --- | --- | --- |
| 普通 | 20/20 | 20/20 | 20/20 |
| 专注 | 20/20 | 20/20 | 20/20 |

拖放交替移动约 ±40、±20 DIP。逐次检查提起、落地、位置保存和松手后不再跟随，无点击泄漏到下层。两组末尾分别回到普通待机和专注状态。

下图只取隔离实例中橘猫画布的透明像素图层。顺序为跨应用左按、双按、松左保留右按。

| 左 | 双键 | 右 |
| --- | --- | --- |
| ![左](windows/left.png) | ![双键](windows/both.png) | ![右](windows/right.png) |

## 资源与未覆盖范围

按 [M1 Windows 运行说明](../../M1-DESKTOP-PET/RUNBOOK.md) 的进程树口径，以 PowerShell 读取体验窗口及同一可执行文件的子进程。预热约 24 秒后每 5 秒取样，共 121 点，窗口句柄始终存在。隔离测试同时进行，另起的测试实例未计入。此为桌面运行样本，未控制整个时段完全空闲。

- [采样表](windows/resources.csv) 中 `seconds` 为计时器读数，`cpuSeconds` 为各进程累计 CPU 秒之和。首末差除以 599.91 秒及 16 个逻辑处理器，平均 **1.45%**，低于 2% 参考值。
- 各进程 WorkingSet64 相加，十进制 MB，均值 **405.8 MB**、峰值 **524.4 MB**，**超过 300 MB 目标**。前 117 点四进程，均值 402.3 MB，最低 393.6 MB。最后 4 点增加 Electron 音频服务。工作集累计可能重复计算共享页面。未据此判断内存泄漏或改动动画。
- Windows 只枚举到一块屏幕。副屏负坐标、移除副屏、缩放夹紧、选屏与跨屏位移的 [几何测试](../../../../test/pet-geometry.test.ts) 通过。实机多屏混合 DPI、100% 缩放、触控板副键、锁屏及休眠恢复、1 小时以上稳定性、Windows 打包程序和 macOS 尚未实测。用户视觉判断和 Work 独立审核待进行。

本机未跟踪的证据目录为 `test-results/TABBY-2D/r10/win-20261216-1343/`。安装及两轮检查见 `install.log`、`check-before.log` 和 `check.log`，另有 `audit-*.json`、`trial1` 至 `trial5` 的 `probe.ndjson`、`measure.ps1`、`working-set.csv` 与 `resource-summary.json`。本页只附桌宠自身图像和去除进程编号及时间戳的资源数据。
