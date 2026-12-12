# M1 实施日志

时间为 UTC。03 记录 Cloud 实际执行结果，审核意见另存。跨会话先看 [STATUS](../../STATUS.md)，按完整提交号和分支核实。

## P01 · 2026-12-12 04:46:57 · 范围确认及基线

- 本次用户在手机上确认 r1 及 R01–R10，要求 Cloud 优先，无法运行的实机测试暂记，成功与失败均同步至 GitHub，限时 24 小时，额度保护优先。确认依据见 [REVIEW](REVIEW.md)。
- 工作区 /workspace/desktop_pet，Debian 13 x86_64，Node 24.22.3，npm 11.19.1，Git 2.56.1。独立克隆，main 工作区干净，从 3b2b16cdaed2c17e3ae769e535be4d2e43f9dc25 分出 feature/m1-desktop-pet。git diff 对照旧风格分支 16 个文件，均在 docs 下。保留所有旧分支。
- 先记录目标、任务、验收和审核边界。准备锁定依赖及基准检查。后续节点记录远程核验结果，最终文档提交以交接时远程分支 HEAD 为准。

## P02 · 2026-12-12 · 方案审核与准备

- 计划提交 `70905aec43346f0cf969c9a57f83dae4df27c6d6` 已推送，git ls-remote 核对开发分支及 [草稿 PR #4](https://github.com/z-chenl/desktop_pet/pull/4) 头部一致。连接器创建 PR 首两次参数校验失败，改用 repository_full_name 后成功。会话附件首次缺类型，显式声明 pull_request 后成功。方案审核通过，见 REVIEW。
- npm ci --no-audit --no-fund 安装 335 包。既有弃用与 install-scripts 提示，未调整锁文件。基线 npm run check 通过，41/41、无跳过、类型检查与生产构建通过。日志展示命令 tail -15 多文件写法报错，改 tail -n 后复核原日志。
- node node_modules/electron/install.js 首次 TypeError: fetch failed。改从 Electron 官方 v45.4.1 发布地址下载 Linux 和 Windows x64 ZIP，核对各自 SHA-256 与 node_modules/electron/checksums.json 一致。用安装器同款解包工具设置本机运行时，重试安装检查通过。仅本次 Cloud 缓存。
- 系统未预装 Xvfb，使用 Debian trixie 经签名、校验和核对的包在临时目录解压，独立 X11 + xfwm4 可启动。X11 临时目录所有者、系统 D-Bus、退出时 xfconfd 告警不妨碍版本检查。Linux Electron --version 返回 v45.4.1。没有在 Windows 上运行。

## A–C · 2026-12-12 04:49–05:00 UTC · 首次集成

03 与 Cloud 分工完成窗口、打包、表现、面板、领域逻辑和持久化。工作目录及基线同 P01，审核记录提交 c7af27f89f2abe72ee0f507b04b84a0b6bf7ad9c 已远程核实。开发者环境使用合成内容，无真实模型。

- A1 最小样例先验。首次 Linux electron-builder 打包时仅关闭 npmRebuild 仍收集 Lab 依赖，ASAR 白名单拦截。改为打包独立预构建目录并跳过依赖收集，独立 X11 的 Linux 目录包及开发入口均能加载主进程、预加载、UI。Windows 样例 ZIP 完整性、归档一致性和 PE 架构检查通过。工具使用本地校验过的 Electron 和 electron-builder 7za，后者 SHA256 为 d151bb44b2a9d9bfc52813ce4cac042916394a0ab8a56bd5d221a5dc9ef8d5d7。
- A2 三档窗口、托盘、鼠标、定位及两套入口。几何测试 9/9 含 243 个极端坐标与尺寸组合。首次完整应用 Linux Electron 启动、面板加载成功，但自动退出时 pointLoop 仍访问已销毁窗口，出现主进程异常对话框并挂起，已终止本次隔离测试进程。改为 before-quit 停止计时与鼠标检查，销毁后不再访问窗口，重建后相同 Playwright 冒烟退出码 0。
- B1 原创 14 种姿态、状态切换、按帧率采样。独立 Chromium 以 40 帧/姿态检查边缘，首次 59/560 接触边界，调整变换与爪部后 0/560（alpha >24），DOM 命中抽测 90/90。浏览器限制 file URL 时测试夹具改用内存内容；SSR 空变换属性改为省略。状态机 6/6。原生透明与手感分开验。
- C1/C2 纯逻辑 16/16。初始 tsc 两处 TS2322，拆分数值和状态校验后严格类型检查通过。存储 8/8 含 Linux 权限失败、损坏保留、精准清除。面板首次编辑脚本格式错误后重写，Surface.vue 未就绪时 vue-tsc 报缺文件，集成后消失。隔离 Chromium 388×560 模拟父接口验证便签长度、替换、暂停、休息、延后、设置与重置，不能代替 IPC 测试。
- 首次集成 npm run check 74/74。修复退出与补齐行为测试后重跑，80/80，零跳过，vue-tsc、Lab 与桌宠生产构建通过。桌面实测与完整包复核见后续记录。

## A2、C1–C3 · 2026-12-12 05:00–05:12 UTC · 原生交互整改

上节点 2a74d231eea5bc9ce5a3890ba696b10a91128eab 已在远程核实。03 在 Debian 13、Electron 45.4.1、独立 Xvfb + xfwm4 上用 Playwright、XTest 和临时 HOME 做原生交互复测。只用合成内容。

- C1/C2 在模拟桥通过的确认流程，实际 IPC 两次替换计时、两次损坏恢复清除报 `An object could not be cloned`。Vue 深层 ref 代理无法跨进程，改用 shallowRef。一次漏导入导致打包后面板空白，补导入并重建，替换及清除均通过。新脚本初次查找了不存在的 #surface，改查 index.html。05:03 版真实关联提醒晚 94 ms，只提示一次，输入焦点保持，重启暂停余时不变。后续演练参见验证记录。
- A2 旧实现依靠悬停切换穿透，停留 80 ms 在两档各 40/40，快速交替 100% 误路由 22/60，150% 误路由 26/60。改用自绘 SVG 外轮廓生成原生区域，按行合并，验证来源和矩形范围。Windows/Linux 使用实验 setShape，失败或不支持时回退到悬停。此回退仍有快点风险。没有截取桌面。新增 3 个单测，含 4096 种位图还原。
- 150% 的原生边界向外取整，第一次 20 拖后宽从 240 增至 260 DIP。改为保存逻辑矩形。极端按下即移位最初全组失败，后改按下事件坐标。仅用系统抬起坐标和动态测试端点时仍出现 +16 DIP 偏移。固定物理端点能排除测试自身取整反馈。现在首尾均优先使用事件坐标，抬起与系统落点偏差超过 3 DIP 时采用系统落点。开发入口 100%、150% 各 60 次正常及快速拖动、存储核对通过。保留分数缩放读回 ±1 DIP 容差。
- 前一版 Linux 包 ASAR 4a175af1… 通过 12 项隔离与模拟锁屏唤醒测试，专注固定端点 100% 和 150% 各 134/134。旧动态端点 150% 有 18 项位置断言失败。待下节点复测产物。
- D2 集成阶段发现网络进程 TLS 错误。用隔离的新配置检查 Chromium 网络日志，定位为内置英文拼写词典下载。单独禁用拼写仍有字典请求，将字典下载地址也限定到本地文件后，冷启动采样未见 HTTP(S) 目标。未使用远程模型。启动采样不保证所有环境始终零请求。
- npm run check 通过，83/83 无跳过，类型检查、Lab 及桌宠生产构建通过。无依赖或锁文件变更。新增 scripts/smoke-pet.cjs 用于可选 Linux 集成验证，scripts/record-pet.mjs 用于复现 B2。Playwright 与录制工具不属于应用运行依赖。

## B2、D2 · 2026-12-12 05:12–05:16 UTC · 固定交付对象

- 代码 `3c6afb8ade161b32e3d434bd1e53a57fb4536a7d` 推送后已与远程分支核对。独立 Linux 目录、Windows x64 ZIP 均打包完成，完整性及白名单结果、失败及复测见 [EVIDENCE](EVIDENCE.md)。交付二进制仅留 Cloud，未签名，未发布。用户电脑关闭，Windows 与设备相关项见 [RUNBOOK](RUNBOOK.md)。
- 已录制 [60 秒演示](DEMO.md)，加入移动端动图和实际程序窗口。保留复现脚本和测试方法。D1 Linux 目录包完成 30 秒热身，持续取样。下一步收集审核与采样，更新交接卡。
