# 橘白虎斑 · 14 种动作

[手机打开完整动图，40 秒](https://raw.githubusercontent.com/z-chenl/desktop_pet/470abeacd45ad1b34da6a68b23e3afad3628084b/docs/iterations/PET-MOTION/all-actions.gif) · [高清 MP4](https://raw.githubusercontent.com/z-chenl/desktop_pet/80134f025188d6a81fbedeaff6bf6f92c9a5bf29/docs/iterations/PET-MOTION/Orange-Cat-motion.mp4) · [关键帧图](frames.png) · [测试记录](WORKLOG.md)

![橘猫抬起单侧前爪拨球，提起后四爪交替收放，落地时肩膀下沉再抬起](preview.gif)

## 观看顺序

| 秒 | 动作 | 可以留意的细节 |
| --- | --- | --- |
| 0 | 待机 | 保持橘色眼睛、双侧各三根胡须。胸口呼吸，两耳轻转，尾尖稍后跟上。 |
| 1.3 和 3.1 | 拍球 | 一只前爪稳住，另一只抬腕接触球。目光跟球上移，前爪收回。 |
| 5.1 | 提起 | 肩部先离地，腹部展开，后腿垂下。四脚交错收伸，身体随窗口横移轻摆。 |
| 8.5 | 落地 | 后脚先撑住，前爪随后着地。肩颈下沉，回到坐姿。 |
| 10 | 抚摸 | 眯眼、歪头往手边蹭，出现爱心。 |
| 13.3 | 连续触碰 | 头稍向后偏，两耳向外转，尾巴加快摆动。 |
| 15.4 和 23.6 | 理毛 | 前爪举到嘴边，三次伸舌与收爪配合。 |
| 18.9 | 走动 | 四脚交替抬起，支撑脚在步幅中固定。启用走动时在透明窗内小步移动。 |
| 27.3 | 入睡 | 身体压低，头枕在两只前爪之间，眼睛闭合。 |
| 30 | 醒来 | 两眼先后睁开，肩背抬起。 |
| 31.3 | 伸展 | 压低前肩，前脚向前探，后胯抬起，同时打哈欠。 |
| 33 | 专注 | 放松眼睑，减少尾巴的摆幅。 |
| 34.5 | 抬眼 | 短暂抬头看人，随后恢复安静。 |
| 36.5 | 提醒 | 抬爪露出肉垫，目光向上，纸条可点击。 |

## 录制与复现

画面由 [931bbdc 的应用组件](https://github.com/z-chenl/desktop_pet/tree/931bbdc643c4739a417f3fe78527ebf03e5b50d3/src/pet) 绘制。用 Chromium 加载桌宠组件，模拟主进程提示、窗口移动和时钟，实际点击毛球按钮，压缩长时间的待机与计时等待。动作时长由程序决定，详见 [28 次状态进入记录](poses.json)。窗景、桌面和投影只用于录制。演示隐藏气泡、收起文字和纸条叹号。独立的 [Linux Electron 窗口记录](x11.txt) 覆盖三档大小，Windows 真机表现待测。

用项目依赖、Node 24、Playwright、Chromium 与 ffmpeg 在仓库根目录执行。输出到临时目录，避免覆盖已归档的演示。旧 M1 演示使用[当时的脚本](https://github.com/z-chenl/desktop_pet/blob/86347a8ca15dd11e707aecbc5296db5ef074cfd6/scripts/record-pet.mjs)。

```sh
CHROMIUM=/usr/bin/chromium node scripts/record-pet.mjs /tmp/orange-motion
# 让 GIF 使用全部原始帧，取样仍为每秒 15 帧。
sed 's/frame < fps \* 10/frame < fps * seconds/' scripts/record-pet.mjs > /tmp/orange-motion/full.mjs
CHROMIUM=/usr/bin/chromium node /tmp/orange-motion/full.mjs /tmp/orange-motion/full
cp /tmp/orange-motion/full/preview.gif /tmp/orange-motion/all-actions.gif
```

| 文件 | 实测格式 | 字节 | SHA-256 |
| --- | --- | --- | --- |
| [10 秒预览](preview.gif) | 400×400，150 帧 | 766804 | `f556646bde0c21b7f4964d380bb3cf011c2b084f4f5cfd3d8a3e3b83e1aeb36a` |
| [40 秒动图](all-actions.gif) | 400×400，600 帧 | 2275693 | `dad2b820c1d5543dcc555f6df35aa01cb6b43c660090180d28c75fbe6721f56d` |
| [40 秒视频](Orange-Cat-motion.mp4) | 800×800，1200 帧，H.264，yuv420p，无声 | 1177352 | `0633943152cc8350e6b770a54f61f51c0543053eedb79a2993613855c4739c8b` |
