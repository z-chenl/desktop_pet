# 橘白虎斑 · 卡通形象稿 r2

[趴姿大图](cat.png) · [正脸大图](front.png) · [绘制代码](cat.mjs) · [任务](PLAN.md) · [过程和验证](WORKLOG.md) · [验收](REVIEW.md)

![橘白虎斑抬起头，伸着前爪看过来](cat.png)

## 正脸与白围脖

![橘白猫的浅黄绿眼睛、粉鼻和尖形白胸](front.png)

两幅图用同一套五官。姿态取自实拍，头身比和眼睛作了卡通化处理。尾巴在三张参考里均未拍全，卷起的尾尖为补画，可独立调整。用户确认形象后再讨论界面。

## 复现

在本目录用 Node.js 18 或更高版本运行 `node cat.mjs`，重新导出透明底 [cat.svg](cat.svg) 与 [front.svg](front.svg)。纯色路径，无位图或网络依赖。每个 SVG 均可独立打开。全身图的投影、尾巴和头部分别在 `shadow`、`tail` 和 `head` 分组中。

可选的离线检查用 `node verify.cjs`，需要当前环境已有 Playwright 与 Chromium，可用 `CHROMIUM_PATH` 指定浏览器。脚本会验证并重新输出浅米色背景的两张 PNG。将 `PROOF_DIR` 指向已存在的临时目录，还可保留 144 和 390 像素宽的看稿。
