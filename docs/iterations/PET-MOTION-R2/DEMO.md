# 橘猫动作 r2 · 手机验收

[新版 10 秒动图](motion.gif) · [同一组输入，上旧下新](compare.gif) · [四分之一速与骨架](joints.gif) · [60 帧视频](motion.mp4)

![橘猫两次拍球，接着被提起、左右拖动、松手落地](motion.gif)

| 时间 | 观察重点 |
| --- | --- |
| 1.2 秒、2.8 秒 | 重心先往支撑侧移。看画面左侧的前爪抬起、伸腕、碰球、收回，另一只前爪保持支撑。 |
| 4.8 秒起 | 肩膀先升，腰髋再跟上，后腿从身下展开。左右拖动时下身和尾尖略滞后，四只爪在不同时间收伸、露出肉垫。 |
| 8.6 秒起 | 后爪先稳住，前爪接地，肩颈下沉后回弹。注意两只前爪中间的花纹和尾根有没有跳变。 |

慢放截取三段关键动作。上半屏是实际像素渲染，下半屏标出同一帧的关节。橙色为前肢，青色为后肢，黄色为脊柱，紫色为尾巴。青色圆圈标记毛球的接触边界。

演示用程序里的行为、身体、摆动、毛球和绘制代码回放。点击与窗口位移按脚本输入，窗景、阴影与标注用于对比。GIF 方便手机浏览，视频保留 60 帧时间轴。实际 Linux 桌宠窗口另见 [X11 测试](x11.txt)。Windows 及手机端播放表现待实机确认。

## 复现

从仓库根目录运行，保留基线提交 `329dcec438c79e4ab69f4d1ac1e7cf47c0ae1c97` 的本地历史，两个脚本用 `git archive` 读出旧版。Cloud 使用 Node 24、已安装的锁定依赖、Git、tar、带 librsvg 和 libx264 的 FFmpeg 及中文字体。

```sh
npm run check
node --import tsx scripts/audit-motion-r2.mjs > /tmp/orange-r2.json
node --import tsx scripts/record-motion-r2.mjs /tmp/orange-r2
(cd docs/iterations/PET-MOTION-R2 && sha256sum -c SHA256SUMS)
```

摘要用于核验归档原件。更换系统字体或编码器可能改变新导出文件的字节。[测量结果](audit.json) · [工作记录](WORKLOG.md) · [审核状态](REVIEW.md)
