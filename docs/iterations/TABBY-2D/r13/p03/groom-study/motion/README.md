# 橘猫动作室 · 舔爪洗脸

TABBY-2D r13 · P03 第三轮。一次循环 4.8 秒。沿用[第二稿的九个姿势与实拍参考](../README.md)，两次舔爪后停一下，再侧头擦脸、收爪坐稳。仅供复看，未接入桌宠。

![原速透明洗脸循环](wash.webp)

## 怎样看

- 在本机直接打开 `dist/tabby-wash.html`。从仓库复看时，把 [preview.html](preview.html) 和 [cels.js](cels.js) 放在同一目录，用浏览器打开本地 HTML。播放无需联网或启动桌宠。
- 原速先看整个动作。点「05 舔爪」会定位并暂停，选「半速」后按播放，观察嘴离开爪子、侧头和前爪擦过眼睛的先后。点画面暂停，可以拖动进度条或逐帧查看。
- 「07 擦脸」到「09 落稳」可看手腕是否自然收回、支撑爪是否站稳。复看只需指出觉得别扭的片段编号或时间。
- 本机另有 `dist/tabby-wash-normal.webp` 和 `dist/tabby-wash-slow.webp`。两版共用同一组帧。仓库只保留原速动图，交互播放器可选原速、半速和 0.25 倍速。

## 制作与检查

用曲线重绘头、肩、前肢、身躯和尾巴，按时间插值生成中间姿势。前臂轮廓随抬爪、托爪和擦脸分别改变，支撑爪固定。播放器按每秒 60 个时间采样点推进，共 288 帧。帧号从 0 起算，显示器的实际刷新表现取决于设备。

| 检查点 | Codex 在 Windows 上的观察 |
| --- | --- |
| 舔爪、擦脸 | 第 104、146 帧检查舌尖与爪边颜色，第 211 帧检查白爪遮住画面左侧眼睛，并复看相应画面 |
| 边界与循环 | 800 × 672 校验画布上，头和四爪定位点全程可见，最小留边 45 像素。第 288 帧的计算画面与第 0 帧逐像素相同，导出只使用 0–287 |
| 透明动图 | 两个 700 × 588 WebP 各解码 288 帧，逐帧检查透明角和支撑爪。原速总长 4.8 秒，半速 9.6 秒 |

## 本机复现

从仓库根目录使用现有 Node 24.22.3、Edge 和既有的 Playwright 视觉检查环境。仅播放无需这些开发工具。以下命令只检查绘制。去掉 `--check` 会在 `dist` 重写上述三个样片文件，改用 `--player-only` 只生成单文件播放器。

```powershell
$env:NODE_PATH = "$PWD\test-results\TABBY-2D\r10\win-20261216-1343\visual-audit\node_modules"
$env:CHROMIUM = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
node docs/iterations/TABBY-2D/r13/p03/groom-study/motion/render.cjs --check
```

[导出与校验脚本](render.cjs) · [工作记录](../../../../WORKLOG.md) · [复看与审核](../../../../REVIEW.md)
