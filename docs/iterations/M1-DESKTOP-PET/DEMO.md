# M1 · 60 秒无声演示

![橘猫睡醒、伸展、扑球与理毛的片段](preview.webp)

[完整 60 秒 MP4（4.64 MB）](Orange-Cat-M1-demo.mp4) · [直接查看视频](https://raw.githubusercontent.com/z-chenl/desktop_pet/feature/m1-desktop-pet/docs/iterations/M1-DESKTOP-PET/Orange-Cat-M1-demo.mp4)

上方动图节选约 16 秒。完整版第 5 秒醒来，第 14 秒提起，第 19 秒扑球，第 32 秒理毛。实际试用时，点击猫身即可互动，右键选「逗猫 · 毛线球」，再点球。

## 真实应用窗口

Linux 目录包在独立 X11 上的桌宠与便签面板。猫周围透明，窗景仅出现在演示中。

![默认大小桌宠](cat.png)
![便签输入面板](note.png)

## 演示范围

使用提交 `2a74d231eea5bc9ce5a3890ba696b10a91128eab` 的 `Surface.vue`、`Cat.vue`、`behavior.ts` 生成画面。录制脚本在内存中构建 Vue 入口，在浏览器内模拟主进程事件、移动窗口和专注状态，直接点击页面中的毛线球和收起按钮。动作由组件自身时钟和状态机产生。压缩待机和专注等待，以覆盖入睡、醒来、伸展、被抚摸、连续触碰、提起、落地、扑球、理毛、走动、专注、抬头与举爪。

窗景、桌面、光点和投影仅用于演示。录制中放大桌宠，隐藏气泡文字、收起文字和便签叹号，未读取用户便签或保存用户数据。这是模拟交互演示，不能据此判断 Windows 穿透、计时精度、性能或真实拖动手感。

## 复现

从仓库根目录运行，需项目锁定依赖、Node 24、可由 Node 解析的 Playwright、Chromium，以及带 libx264 的 ffmpeg。Cloud 使用 Playwright 1.62.1、Chromium 156.0.8078.79 和 ffmpeg 7.1.5，无需新项目依赖。请将输出路径设为独立目录，避免覆盖历史演示。

```sh
CHROMIUM=/usr/bin/chromium node scripts/record-pet.mjs /tmp/orange-cat
ffprobe -v error -count_frames -show_entries stream=codec_type,codec_name,pix_fmt,width,height,r_frame_rate,nb_read_frames:format=duration,size -of json /tmp/orange-cat/Orange-Cat-M1-demo.mp4
```

若使用 Playwright 自带 Chromium，可以省略 CHROMIUM。可设置 DEMO_PREVIEW=1 只生成抽帧。完整录制每帧检查是否有可见文字，在结尾校验 14 种动作，生成演示视频、封面、动作时间表 poses.json 及抽帧。每 90 帧可选运行 DEMO_GATE 指定的本地检查程序，检查失败即中止。

预期只有一条无音轨的 720×720 H.264 视频流，yuv420p，30 帧/秒，1800 帧，60 秒。不同版本的浏览器和编码器可能出现渲染细节或文件校验和差异。
