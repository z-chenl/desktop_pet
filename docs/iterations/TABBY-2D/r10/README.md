# 橘猫 r10 · 鼠标左右键

直接用左键或右键点猫爪下的小鼠标，画面中对应的一侧会亮起，猫爪轻轻向那边压。按住就保持，松开会回弹。两键同时按下时，两侧一起亮，松开其中一边不会熄灭另一边。

![左键、右键、同时按下](buttons.png)

## 在其他应用里点击也能同步

右键点猫身或托盘图标，进入**设置 → 同步桌面鼠标左右键**。新安装及旧版升级后默认关闭，开启后会记住选择。[查看开关位置](settings.png)

只在本机处理左右按键的变化，不保存点击历史，不上传数据。关闭开关、隐藏、开启鼠标穿透、锁屏、休眠或退出时停止同步。当前 Linux 跨应用同步需要 X11 和 XInput 2.1，Wayland 可直接点击动画里的小鼠标。Windows 11 单屏 150% 缩放下已验证三档左右键和跨应用同步，详见 [Windows 实测、资源占用与限制](WINDOWS.md)。多屏、触控板和 macOS 仍待实测。

## 7 秒回放

![左键、右键、双键、单侧松开、连点](buttons.gif)

回放用本地合成按键驱动桌宠原有绘制程序。下方放大画面和文字专供手机对照，实际桌面只显示上方橘猫和键鼠。[MP4 下载](https://raw.githubusercontent.com/z-chenl/desktop_pet/dd2cc68924d60a6c12363aa414ab76f51a0f35c9/docs/iterations/TABBY-2D/r10/buttons.mp4)

## Cloud Linux 实窗

以下是隔离 X11 中由另一个进程模拟实际按键得到的窗口画面，240 DIP，200% 缩放。

| 松开 | 左键 |
| --- | --- |
| ![松开](window-neutral.png) | ![左键](window-left.png) |
| 右键 | 同时按下 |
| ![右键](window-right.png) | ![同时按下](window-both.png) |

[三档按键测试](x11-mouse.txt) · [打包版实测](x11-packaged.txt) · [分区像素检查](buttons.json) · [自动测试](check.txt) · [关节检查](joints.json) · [打包结果](packages.txt) · [工作日志](../WORKLOG.md) · [审核记录](../REVIEW.md)
