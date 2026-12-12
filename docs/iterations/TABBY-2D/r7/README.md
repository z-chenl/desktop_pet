# 橘猫 r7 · 侧身与正坐

**左列是 r6，右列是 r7。** 上排为 1.17 秒握鼠标，下排为 5.00 秒双爪敲键。两版键盘位置、画面比例与动作时刻一致。

![侧身与正坐的体型对照](comparison.png)

侧身时，背线从脸颊后顺着肩膀斜向腰胯。正坐敲键时，窄一点的上胸托住脑袋，前爪往前伸，后脚稳稳落在键盘后面。坐高变化带着整颗脑袋上移，脸型、表情和界面保持原样。

## 两版同步回放

![同一段操作，左边 r6，右边 r7](together.gif)

可重点看 3.53 秒单爪向右伸、5 秒双爪同时落键、6.69 秒收回两爪、7.22 秒回到鼠标的过程。

## 追视与敲键

![握鼠标、单爪敲键、双爪打字和回握](tabby.gif)

[三张静帧](poses.png) · [眼神特写](expressions.png) · [深浅背景和三档大小](sizes.png) · [60 帧原速视频](https://raw.githubusercontent.com/z-chenl/desktop_pet/b35ec4f39bcd30530f70fde410208e1b2e6b70b5/docs/iterations/TABBY-2D/r7/tabby.mp4) · [半速视频](https://raw.githubusercontent.com/z-chenl/desktop_pet/b35ec4f39bcd30530f70fde410208e1b2e6b70b5/docs/iterations/TABBY-2D/r7/slow.mp4)

## 摸头、提起、落地与趴睡

![提起和趴睡时的肩颈及身体](gestures.gif)

动图以桌宠绘制与动作代码离线回放，左右对照由两版视频同步合成。键鼠回放长 9.85 秒，指针为演示模拟。第二段长 7 秒，跳过睡前等待。演示使用浅色底，实际窗口背景透明。

## Cloud Linux 实窗

240 DIP 桌宠窗口，200% 显示缩放。

| 待机 | 点键 | 敲键演示 |
| --- | --- | --- |
| ![待机](window-initial.png) | ![点键](window-key.png) | ![演示](window-demo.png) |
| 抚摸 | 拍球 | 提起 |
| ![抚摸](window-pet.png) | ![拍球](window-paw-contact.png) | ![提起](window-lift.png) |

## 身形检查

在 240 × 240 画布上，沿头部中心下方 29 个单位的水平线测量连续轮廓，包含与上身相接的前肢。下表数字用于比较这两个版本。

| 测量项 | r6 | r7 |
| --- | ---: | ---: |
| 握鼠标时头部中线到背部右缘的最大距离 | 79.5 | 52 |
| 5.00 秒上胸宽度 | 88.75 | 63.25 |
| 6.69 秒上胸宽度 | 86.25 | 63.5 |
| 回放中头部中心与坐姿支点的最小高度差 | 72.76 | 86.16 |

[头部与界面逐帧比对](preservation.txt) · [旧版复现](baseline.txt) · [试稿与测试失败](iterations.txt) · [肩背与三档渲染](render.json) · [关节连接](joints.json) · [测试摘要](check.txt) · [交接记录](../WORKLOG.md) · [用户要求及复核](../REVIEW.md)
