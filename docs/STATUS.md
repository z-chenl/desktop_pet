# 当前状态

## TABBY-2D · r13 · 动作样片

`feature/tabby-2d` · [计划](iterations/TABBY-2D/PLAN.md) · [分镜和验证](iterations/TABBY-2D/WORKLOG.md) · [用户确认依据](iterations/TABBY-2D/REVIEW.md)

P03 第八轮 · [舔爪洗脸动态样片第六版](iterations/TABBY-2D/r13/p03/groom-study/motion/README.md)提交 `3c50cdaeec330ce8c213a771146581b17aadc07f`。已自测腕肘与上臂的轮廓衔接、抬落时的位移、白爪与擦脸轨迹及 Windows 同步播放。用户复看局部结构试稿后认可前肢线条，指出抬起时仍有外扩感。已保留线条并缩小横移，待复看[工作记录](iterations/TABBY-2D/WORKLOG.md)所列本机直抬对照。第六版完整样片保留。[前三版同帧对照](iterations/TABBY-2D/r13/p03/groom-study/motion/shoulder.png) · [九格分镜](iterations/TABBY-2D/r13/p03/groom-study/README.md)。尚未接入桌宠。[第一轮交互样片](iterations/TABBY-2D/r13/p03/README.md)实现保留在 `ecd330708514fffefa4a212f985f754f9290d3f9`。P04–P05、独立审核和用户验收待进行。未合并、未发布。

## TABBY-2D · r12 · 真猫动作参考与现有姿态调整

`feature/tabby-2d` · [新旧版回放与验证](iterations/TABBY-2D/r12/README.md) · [参考及工作记录](iterations/TABBY-2D/WORKLOG.md) · [用户反馈与复核](iterations/TABBY-2D/REVIEW.md)

- K1–K3 实现 `f332e6ed58d573e6f19e42c65c5ac34e5d230a92`。参考七段真猫实拍，调整 14 种姿态和键鼠联动。保留造型、花纹和输入范围。r12 已在本机桌面启动，旧构建保留。
- 自动检查 165 通过、0 失败、1 平台跳过。三档回放、关节检查、Windows 隔离窗口姿态及键帽回归通过。尚未重测长期资源、多屏和 macOS。保留旧版未决事项。待用户体验验收及 Work 独立审核，未合并、未发布。

## TABBY-2D · r11 · J4 键盘反馈

`feature/tabby-2d` · [使用与验证](iterations/TABBY-2D/r11/README.md) · [用户反馈及未完成范围](iterations/TABBY-2D/REVIEW.md)

- J4 实现 `162540f147ce59b10ebd310af3253883eedec033`。点击画面键帽不再敲击。显示真实键名的开关仅在自有便签输入框生效，其他应用仍只跟节奏。用户提出的跨所有软件键名显示未实现。
- Windows 隔离验证 165 次点击无误触，演示、便签浮签及清除通过。自动测试 157 通过、0 失败、1 跳过。原 J3 漏响应与 r10 内存问题仍保留。待 Work 审核及用户验收。未合并、未发布。

## TABBY-2D · r11 · J1–J3 跨应用打字节奏

`feature/tabby-2d` 已完成 J1–J3。用户已[批准开发](iterations/TABBY-2D/REVIEW.md)，[计划](iterations/TABBY-2D/PLAN.md) · [工作记录](iterations/TABBY-2D/WORKLOG.md) · [设置和验证结果](iterations/TABBY-2D/r11/README.md)。

- 实现 `dfc5974cd0403499a21a0da8f08f4fcf535cebdb`。独立开关默认关闭，旧数据兼容。Windows 隔离实窗两轮通过，慢打、快打及停手回握已检查。自动测试 154 通过、0 失败、1 项平台跳过。r11 已在本机启动。
- 此前有一次 4 次模拟输入未触发动作，后续两轮未复现，原因未定。持续观察并保留 r10 内存问题。真实锁屏、休眠及 macOS 待测。待 Work 独立审核和用户体验验收，未合并、未发布。

## TABBY-2D · r10 · 鼠标左右键

分支 `feature/tabby-2d` 已完成 I1–I4。[手机动图、开关与实窗](iterations/TABBY-2D/r10/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [待审项](iterations/TABBY-2D/REVIEW.md)

- 实现 `15b330adbd1a8cb84eaa6e1da1848d709a67e4f8`，含证据的复核目标 `dd2cc68924d60a6c12363aa414ab76f51a0f35c9`，已核实 GitHub。小鼠标接受左右键、同按、按住和独立回弹。跨应用同步需要在设置主动开启，旧版升级时也默认关闭。
- Cloud 148 项测试、三档按钮实窗、Linux 打包版和七组实窗回归通过，Windows x64 ZIP 构建通过。Wayland 仅支持本地点击。
- [Windows 11 实机交接](iterations/TABBY-2D/r10/WINDOWS.md) 从 `4c9eb268542c272e40c75d5eeaee9cc1bf26c187` 同步。换行修复 `5fe0cd36498f6300f6134a784e96d8e5654bfd6c`。147 项通过、0 失败、1 平台跳过。单屏 150% 下三档按键、透明命中和连续拖放已验证。约 10 分钟进程树平均 CPU 1.45%，工作集均值 405.8 MB、峰值 524.4 MB，超出 300 MB 目标。
- 待用户桌面体验和 Work 独立审核。还需实测多屏、100% 缩放、触控板、锁屏与休眠恢复、长期负载及 macOS。未合并、未发布。

## TABBY-2D · r9 · 上一版侧倾时的肩胸与腰腹

分支 `feature/tabby-2d` 已完成 H1–H3。[手机对照图与同步回放](iterations/TABBY-2D/r9/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [反馈与复核](iterations/TABBY-2D/REVIEW.md)

- 实现 `ec4c1a0cc5076beaa7963319cd93c95a5b52d37f`，含测试证据的复核目标 `2899912b5863c0534ecd34433c3e0f931384bcdc`。已核实 GitHub。侧倾时加宽肩胸，调顺背线和前腿内侧。591 帧动作数据、独立头部和键鼠图层与 r8 一致，保留虎斑样式、数量和配色。
- 140 项测试、两套构建、三档渲染、3,228 帧关节检查和七组 Linux 实窗通过。125% 缩放有原有的 1 DIP 边界取整差。用户视觉验收、Work 独立审核和 Windows、macOS 实测待完成。未合并、未发布。

## TABBY-2D · r8 · 上一版体侧与前臂虎斑

分支 `feature/tabby-2d` 已完成 G1–G3。[手机对照图、动图及实窗](iterations/TABBY-2D/r8/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [反馈与复核](iterations/TABBY-2D/REVIEW.md)

- 最终实现 `cca93fe143492928a29dad5fc0890cda8bed64ca`，含验证证据的复核目标 `1a988a010ec2d806a802b0f5bbe9ac6d6c20264d`，均已核实 GitHub。仅修改花纹绘制及其验证脚本。与 r7 对照的 591 帧动作、头部、键鼠层和轮廓一致。
- 140 项测试、两套构建、三档渲染、关节和七组 Linux 实窗通过。125% 边界仍有 1 DIP 取整差。用户视觉验收、Work 独立审核和 Windows、macOS 实机测试待完成。未合并、未发布。

## TABBY-2D · r7 · 上一版坐姿与肩背

分支 `feature/tabby-2d` 已完成 F1–F3。[手机对照图、同步动图与实窗](iterations/TABBY-2D/r7/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [用户反馈与复核](iterations/TABBY-2D/REVIEW.md)

- 实现 `d886f83823040d9038340432d31ac94799b0da8a`，含验证证据的复核目标 `b35ec4f39bcd30530f70fde410208e1b2e6b70b5`。均已核实 GitHub。改动限于身体绘制与姿态、验证脚本。回放 591 帧对齐头部后头部绘制与 r6 一致，键鼠和浮签独立绘制一致。
- 140 项测试、两套构建、三档渲染、关节和 Linux 七组实窗通过。125% 边界仍有 1 DIP 取整差。用户视觉验收、Work 独立审核和目标桌面平台验证待完成。未合并、未发布。

## TABBY-2D · r6 · 上一版白胸毛与嘴角

分支 `feature/tabby-2d` 已完成 E1–E3。[手机对照图、动图与实窗](iterations/TABBY-2D/r6/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [用户反馈与复核](iterations/TABBY-2D/REVIEW.md)

- 实现 `bb3b69d09ab548c4dfd3d86ac9de8abf64fd8dc4`，含验证证据的复核目标 `2453a21201f8ef480df57b8adb776405277d0a8b`，均已核实 GitHub。591 帧按鼻尖对齐后嘴型一致，359 帧握鼠标侧倾时胸毛右缘无突出。眼神、头型和动作时序不变。
- 140 项测试、两套构建、三档渲染、关节及 Linux 七组实窗检查通过。125% 缩放有原有的 1 DIP 边界取整差。用户视觉验收、Work 独立审核与 Windows、macOS 实机验证待完成。未合并、未发布。

## TABBY-2D · r5 · 上一版肩颈和身体调整

分支 `feature/tabby-2d` 已完成 D1–D3。[手机对照图、动图与实窗](iterations/TABBY-2D/r5/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [用户要求和复核](iterations/TABBY-2D/REVIEW.md)

- 实现 `9a758dd04e604c5fe3cd834f4f680d887afe8601`，含验证证据的复核目标 `9239e262a47bfbd17eafe821143aff5c75e87ed7`，均已核实 GitHub。回放 591 帧的独立头部绘制与 r4 逐像素一致。新增侧倾肩颈轮廓检查。
- 140 项测试、两套构建、1,815 个三档渲染样本、3,228 个缩边样本及 Linux 七组实窗检查通过。125% 缩放仍有 1 DIP 边界取整差。用户视觉验收、Work 独立审核、Windows 和 macOS 实机验证待完成。未合并、未发布。

## TABBY-2D · r4 · 上一版

分支 `feature/tabby-2d` 已完成 C1–C3。[手机特写、回放与新旧版对照](iterations/TABBY-2D/r4/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [用户要求和复核](iterations/TABBY-2D/REVIEW.md)

- 实现 `558e746fdb4d5670283bce27302539437af0ffc6`，含证据的复核目标 `4ecba143fb32ba567789fa20587e2938440b2d9e`，均已核实 GitHub。头宽约为键盘的 46%。保留键鼠时序，已调整竖瞳、眼睑、脸形、肩背与坐姿。
- 140 项测试、两套构建、1,815 个三档渲染样本、3,228 个缩边样本和 Linux 七组实窗检查通过。125% 缩放有 1 DIP 边界取整差。用户视觉验收、Work 独立审核及 Windows、macOS 真机验证待完成。未合并、未发布。

## TABBY-2D · r3 · 橘猫形象与蹲姿

分支 `feature/tabby-2d` 已完成 B1–B3。[手机动图及新旧对照](iterations/TABBY-2D/r3/README.md) · [计划](iterations/TABBY-2D/PLAN.md) · [自测与交接](iterations/TABBY-2D/WORKLOG.md) · [用户反馈和复核](iterations/TABBY-2D/REVIEW.md)

- 角色实现 `031cde5e28486f93860b7ac1cd068fbde6828800`，含最终脚本及证据的复核目标 `779551277739c7fd589fffe3633d306cbfcef8bd`，均已核实 GitHub。140 项测试、两套构建、3,228 个缩边样本和 Linux 七组窗口检查通过。125% 缩放边界取整差 1 DIP。
- 保留原键鼠节奏与输入边界。用户视觉验收、Work 独立审核及 Windows 和 macOS 实机体验待完成。未合并、未发布。

## TABBY-2D · r2 · 键鼠动作

分支 `feature/tabby-2d` 已按用户确认完成 A1–A4 并接入默认桌宠。见[手机演示与实窗](iterations/TABBY-2D/DEMO.md) · [方案](iterations/TABBY-2D/PLAN.md) · [故障、验证和交接](iterations/TABBY-2D/WORKLOG.md) · [用户指令与审核](iterations/TABBY-2D/REVIEW.md)。

- 实现 `9ea600349480248a401a9bcae9d6b55def935fd5`，含证据的复核目标 `5acaa90f3e08bcacb9ff230ed3e24bd7619fb751`，均已核实远程。139 项测试和两套构建通过。三档 1,815 个渲染样本及 Linux 七组窗口验证通过，125% 缩放可见 1 DIP 窗口边界取整差。
- 保留窗口外光标方向，敲键由虚拟键、菜单演示和面板匿名节拍驱动。未增加全局键鼠监听。用户视觉验收与外部 Work 审核待完成。Windows、macOS、多屏、实际音效及长期资源占用待实机验证。未合并、未发布。

## TABBY-3D · r1 · 键盘前的橘白虎斑

`feature/tabby-3d` 已按用户要求改为代码构建的三维橘猫。桌宠、托盘及面板头像采用新造型。[手机动图与操作](iterations/TABBY-3D/DEMO.md) · [计划](iterations/TABBY-3D/PLAN.md) · [验收与复核](iterations/TABBY-3D/REVIEW.md) · [问题与测试记录](iterations/TABBY-3D/WORKLOG.md)。

- D1–D4 的程序提交 `586f605a03119720ea9f0a41c332afdd9c4e0f28`，含演示与实窗证据的完整审核目标 `dade7267825a3f5af405c90ff57dce0ca27c4717`，均已核实远程。全库 125 项测试、两套构建、192 帧渲染抽检、Linux 两条渲染路径三档尺寸与菜单补测通过。
- 窗口外可追光标，键盘互动限桌宠虚拟键盘、右键演示和本应用面板的匿名节拍。跨应用键盘未接入。待用户审看及外部 Work 复核，Windows、macOS 真机与音效体验待测。未合并、未发布。

## PET-MOTION · r2 · 历史像素版，已停止后续迁移

`feature/pet-motion-r2` 已完成 P0–P3，保留 r3.3 像素母版。[手机演示](iterations/PET-MOTION-R2/DEMO.md) · [范围](iterations/PET-MOTION-R2/PLAN.md) · [用户决定与复核](iterations/PET-MOTION-R2/REVIEW.md) · [问题与测试记录](iterations/PET-MOTION-R2/WORKLOG.md)。

- 实现 `c7fddf92c90c168b762549ea5cab249d8095131b`，含对比动图、慢放、逐帧审计和实窗记录的完整复核目标 `7e7085554b6752375a181ab2ff6ab8005fdb260a`，均已核实 GitHub 远程分支指针。
- 115 项测试、两套构建、Linux Electron 三档尺寸通过。原定的动作验收和复核已随方向调整暂停。Windows、多屏与性能待实机验证。其余 11 个动作仍沿用 r1。未合并、未发布，既有安装包不包含本次实验。

## PET-MOTION · r1 · 动作校对

在 `feature/pet-motion-r1` 接入 r3.3，调整 14 种动作及点击遮罩。[手机演示](iterations/PET-MOTION/DEMO.md) · [计划](iterations/PET-MOTION/PLAN.md) · [用户决定与复核](iterations/PET-MOTION/REVIEW.md) · [测试与交接](iterations/PET-MOTION/WORKLOG.md)。

- 实现 `931bbdc643c4739a417f3fe78527ebf03e5b50d3`，视频与 X11 证据 `80134f025188d6a81fbedeaff6bf6f92c9a5bf29`，手机完整动图 `470abeacd45ad1b34da6a68b23e3afad3628084b`，均已同步并核实。
- 102 项测试与两套构建通过。Linux Electron 180、240、300 三档实测通过。待用户验收、外部 Work 审核及 Windows 实机复测。未合并、未发布，原 M1 草稿 PR 和安装包均不含本轮改动。

## CAT-PIXEL · r3.3 橘色虹膜与每侧三根胡须

用户已确认 r3.1 整体形象，并指定橘色眼睛和每侧三根胡须。[当前主稿](iterations/CAT-PIXEL/README.md)位于 `art/tabby-pixel-r3`，图稿提交 `3ebc7f73f48342b2799fb4ea6470f7c426f7900b`，已核实远程文件。见[用户决定](iterations/CAT-PIXEL/REVIEW.md)与[测试记录](iterations/CAT-PIXEL/WORKLOG.md)。原画阶段仅确定形象。PET-MOTION 以此稿为准接入应用。

## CAT-STUDY · 历史卡通形象稿 r2

仅在 `art/tabby-review-r2` 归档[正脸与趴姿](iterations/CAT-STUDY/README.md)，[任务](iterations/CAT-STUDY/PLAN.md)和[自测](iterations/CAT-STUDY/WORKLOG.md)已记录。目标 `f3bfca0ca9066a64cc271d653f4948809268ee61` 已核实远端和两张图片直链。用户后续要求改为手绘像素风。应用形象及 UI 保持原样。

## M1-DESKTOP-PET · r1.1 · Cloud 交接

**A–D 已完成 Cloud 可验证部分，待 Windows x64 实机与用户验收。** [草稿 PR #4](https://github.com/z-chenl/desktop_pet/pull/4) 保持打开，未合并、未发布。手机可看[动作演示与窗口截图](iterations/M1-DESKTOP-PET/DEMO.md)。

- 仓库 `z-chenl/desktop_pet`，分支 `feature/m1-desktop-pet`，本次路径 `/workspace/desktop_pet`。切换会话后先核对实际路径及分支，不依赖 Cloud 缓存。
- [计划 r1.1](iterations/M1-DESKTOP-PET/PLAN.md) 的固定目标 `70905aec43346f0cf969c9a57f83dae4df27c6d6` 及用户决定见 [审核与授权](iterations/M1-DESKTOP-PET/REVIEW.md)。
- 最终代码 `dd1e1eff4c2c1e4b53b0ce970dadf89d129d892f`。含证据的独立复核目标 `25336a9abab86bb14abe6d6a060bc510c104d6f0` 已与远程分支核实，Cloud 复核通过。后续提交只补充复核原文、日志、资源数据与交接。未收到外部 Work 或用户实机验收报告。
- Debian 13 x64、Electron 45.4.1。83 项测试通过。Linux 目录包实测点击、拖放、提醒、断网与数据隔离。Windows x64 ZIP 完成结构与摘要核验，未签名，仅保留在 Cloud 工作区 `release/pet/`，不随仓库分发。详见 [工作日志](iterations/M1-DESKTOP-PET/WORKLOG.md) · [证据与校验值](iterations/M1-DESKTOP-PET/EVIDENCE.md)。
- 下一步由 Windows 端实施者按[复测手册](iterations/M1-DESKTOP-PET/RUNBOOK.md)验证启动、托盘、穿透、混合缩放、多屏、电源事件与资源。Linux 150% 边缘有取整差异，内存 RSS 合计超过 300 MB。优先确认 Windows 工作集和长期稳定性。由用户验收实际手感与打扰程度后决定后续动作。Mac 好友包后置。

M0-WIN-VERIFY 已归档。M0-LOCAL-MODEL 与 M0-PERSONA-STYLE 仍在原草稿分支，个人语气停在 33/120，[历史状态](https://github.com/z-chenl/desktop_pet/blob/9d7ebcb085e1752f6652d080cd779f530393cccc/docs/STATUS.md) 不变。
