# TABBY-3D · 实施记录

## D1 · 2026-12-12 · Codex 只读研究

核实 /workspace/desktop_pet 的本地和远程 feature/pet-motion-r2 一致，从干净树创建 feature/tabby-3d。录屏约 9.85 秒，0–3 秒观察侧身支撑、眼睛跟随光标，4–6 秒观察重心回正、双爪分工、按键下沉和短暂浮签，7 秒后重新侧身。录屏没有展示设置页。用户原始素材只用于本轮观察。

查阅 [7wdn/7paws 的公开快照](https://github.com/7wdn/7paws/tree/6aae51665d099b1f9db40452e40f15f68e34a4fb) 和 [MIT 许可](https://github.com/7wdn/7paws/blob/6aae51665d099b1f9db40452e40f15f68e34a4fb/LICENSE)，无法确认录屏版本。其 README 区分 Windows 原生 D3D11 和旧版 WebGL 路线。只读核对原生渲染目录 [sevenpaws-render](https://github.com/7wdn/7paws/tree/6aae51665d099b1f9db40452e40f15f68e34a4fb/native/crates/sevenpaws-render/src) 的场景、面部、四肢、尾巴与键帽组织方式，以及 [sevenpaws-app](https://github.com/7wdn/7paws/tree/6aae51665d099b1f9db40452e40f15f68e34a4fb/native/crates/sevenpaws-app/src) 的事件与动作分工。提炼出随躯干移动的肩部、独立末端目标、眼神与躯干分层、爪与键帽共用触键相位。保留自己的 Electron 架构，自行选择曲面、色板和动作曲线。未下载运行对方安装包，未引入其代码和媒体资产。
