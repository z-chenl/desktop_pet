# TABBY-3D · 实施记录

## D1 · 2026-12-12 · Codex 只读研究

核实 /workspace/desktop_pet 的本地和远程 feature/pet-motion-r2 一致，从干净树创建 feature/tabby-3d。录屏约 9.85 秒，0–3 秒观察侧身支撑、眼睛跟随光标，4–6 秒观察重心回正、双爪分工、按键下沉和短暂浮签，7 秒后重新侧身。录屏没有展示设置页。用户原始素材只用于本轮观察。

查阅 [7wdn/7paws 的公开快照](https://github.com/7wdn/7paws/tree/6aae51665d099b1f9db40452e40f15f68e34a4fb) 和 [MIT 许可](https://github.com/7wdn/7paws/blob/6aae51665d099b1f9db40452e40f15f68e34a4fb/LICENSE)，无法确认录屏版本。其 README 区分 Windows 原生 D3D11 和旧版 WebGL 路线。只读核对原生渲染目录 [sevenpaws-render](https://github.com/7wdn/7paws/tree/6aae51665d099b1f9db40452e40f15f68e34a4fb/native/crates/sevenpaws-render/src) 的场景、面部、四肢、尾巴与键帽组织方式，以及 [sevenpaws-app](https://github.com/7wdn/7paws/tree/6aae51665d099b1f9db40452e40f15f68e34a4fb/native/crates/sevenpaws-app/src) 的事件与动作分工。提炼出随躯干移动的肩部、独立末端目标、眼神与躯干分层、爪与键帽共用触键相位。保留自己的 Electron 架构，自行选择曲面、色板和动作曲线。未下载运行对方安装包，未引入其代码和媒体资产。

## D2 · 2026-12-12 · Codex 建模与桌面接入

- 保留现有 Electron 桌宠和数据边界。锁定 Three.js 0.187.0 和类型声明，构建时附带 MIT 许可。模型随本地代码加载。未增加模型服务、远程资源、账号、费用、存储字段或迁移步骤。
- `src/pet/studio` 中的 sculpt、coat、portrait 和 model 负责造型。结合多张照片的橘白分区、额纹、粉鼻、白胸与白爪，保留橘色虹膜和每边三根胡须。按程序参数生成同一只猫。desk 生成 55 键小键盘和鼠标。原像素绘制退出桌面、托盘与面板头像，保留历史文件、旧测试及旧分支方便回退。
- 早期试帧前臂根部截面生硬，尾尖有棱角，整只上提导致耳尖接近或越过边界。改为从躯干内的肩点向爪心连续扫掠变截面，圆滑尾端，拆分下巴与躯干的升降，给耳尖留空间。修正了首次快速敲键时收爪过快的跳变。
- Cloud 首次在 Xvfb 启动时遇到 WebGL2 blocklisted，静态占位无法提供互动。用 software.ts 的 CPU 三角形光栅化和深度缓冲替换占位，共用网格、相机、动作与拾取。活动期软件路径调度上限 30 帧每秒。边缘和亮度与 WebGL 略有差别。解决了只读动作数组、画布上下文类型及线性色彩转换 API 的类型检查错误。未在桌宠启动参数中放宽图形安全限制。

## D3 · 2026-12-12 · Codex 输入与动作

- view 负责场景与射线拾取，Cat 将两种渲染结果写入同一透明画布供点击遮罩使用。director、choreography 将视线、头部、胸口、爪、尾巴分层，键帽和触键使用同一时间轴。保留拖放、毛球、计时、提醒和便签入口。按住头部时通过 Web Audio 本地合成呼噜，松开渐弱，安静或隐藏时停止。
- 主进程将光标方向量化后传给桌宠，采样上限约 30 Hz。桌宠键盘只驱动动画，不向系统发送按键。虚拟键帽与右键演示可触发浮签。面板输入仅产生限频的匿名节拍，无键名、文本或修饰键。未增加系统键盘监听、录屏、其他软件内容读取或新系统授权。跨应用键盘响应仍待设计和目标机验证。
- 托盘和面板头像可用 `scripts/check-tabby-3d.mjs --refresh-icon` 从同一模型导出。3D 绘制模块按桌宠页面加载，面板不加载该模块。

## D4 · 2026-12-12 · Codex 自测与归档

环境为 Cloud Debian 13、Node 24.22.3、npm 11.19.1、Electron 45.4.1。复现指令、观看方式和实际操作见 [DEMO](DEMO.md)。

| 检查 | 结果及边界 |
| --- | --- |
| `npm run check` | vue-tsc、全库 125 项测试、工作台和桌宠构建通过，0 失败，0 跳过。含旧功能回归。Vite 报桌宠 Surface 块 627.01 kB，gzip 158.88 kB，超过默认 500 kB 提示值。 |
| 格式与差异 | 本轮 26 个代码文件及 package.json 通过 Prettier 检查，`git diff --check` 通过。 |
| [离线渲染](render.json) | Chromium 下 WebGL2（SwiftShader）与自研 CPU 渲染，分别检查 180、240、300 三档，每组 32 帧，共 192 帧，边缘触碰 0。头、躯干、J 键、鼠标和透明区拾取符合预期。 |
| [默认实窗](x11-software.txt)及 [WebGL 实窗](x11-webgl.txt) | Xvfb、xfwm4、DPR 1。默认落到 CPU，另在隔离测试进程强制 SwiftShader。每条路径三档均通过。检查窗口外视线、单次键帽点击、三次面板节拍、按住及放开头部、拖动、落地回稳、移动前后透明角落穿透。两轮共 1986 次采样，包含重复帧，触边 0，控制台错误 0，不作为性能数据。 |
| [菜单补测](x11-menu.txt) | 240 档实际打开右键菜单，敲键演示触发 15 次。毛线球进入 pounce，提起、落下、抚摸、透明角落穿透通过。 |
| [媒体校验](SHA256SUMS) | FFmpeg 完整解码 600×600 静帧、400×400 GIF（25 fps，300 帧）及 600×600 H.264 MP4（30 fps，360 帧），均成功。两个动画 12 秒且静音。按证据提交的 GitHub raw 直链下载三份文件，均 HTTP 200，逐字节相同。MP4 的响应类型为 application/octet-stream，手机可能直接下载。 |

实窗测试用临时隔离环境与 XTest 驱动已构建的 Electron 应用，归档的是结果日志。最初自动化工具模拟键入没有送达原生输入入口，改用 XTest。重负载下固定等 140 毫秒一度只收到三次中的一次，改为等待三次回调到齐并在状态变化时捕捉短暂落地，保留原断言。渲染与录制脚本已入库。录制使用预设事件，实窗测试独立运行。

## 交接卡

- `z-chenl/desktop_pet`，Cloud 路径 `/workspace/desktop_pet`，分支 `feature/tabby-3d`，TABBY-3D r1 D1–D4。[范围](PLAN.md)及[用户原话](REVIEW.md)已存档。
- 各节点已提交、推送并核对远程分支指针。研究与范围 `fdaa0ba5f99249842bf91ffe954c05c3a72fd5ed`，程序实现 `586f605a03119720ea9f0a41c332afdd9c4e0f28`，含媒体与测试记录的完整审核目标 `dade7267825a3f5af405c90ff57dce0ca27c4717`。
- 待用户审看橘猫身份、动作节奏和键鼠布局，待 Work 对完整目标独立审核。Windows、macOS 真机的多屏、DPI、显卡、性能、扬声器和系统权限体验未在本轮验证。尚未合并或发布，旧包保持不变。可切回 `feature/pet-motion-r2` 的 `050ea495afd1fc66265bd185d7ba084ea8287ccf` 并重新构建回看旧版。
