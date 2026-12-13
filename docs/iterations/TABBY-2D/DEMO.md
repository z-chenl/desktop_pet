[查看 r10 鼠标左右键动图与实窗](r10/README.md) · [查看 r9 肩胸与腰腹的同帧对照和同步回放](r9/README.md) · [查看 r8 虎斑与伸爪效果](r8/README.md) · [查看 r7 身形与同步动图](r7/README.md) · [查看 r6 嘴角与白胸毛对照和动图](r6/README.md) · [查看 r5 肩颈对照和动图](r5/README.md) · [r4 眼神调整](r4/README.md) · [r3 蹲姿调整](r3/README.md)

# 键盘前的橘猫 · 2D 桌面版

![橘猫一爪握鼠标、一爪敲键，转入双爪打字，最后再回握](tabby.gif)

[原速 60 帧视频](https://raw.githubusercontent.com/z-chenl/desktop_pet/5acaa90f3e08bcacb9ff230ed3e24bd7619fb751/docs/iterations/TABBY-2D/tabby.mp4) · [半速看收爪](https://raw.githubusercontent.com/z-chenl/desktop_pet/5acaa90f3e08bcacb9ff230ed3e24bd7619fb751/docs/iterations/TABBY-2D/slow.mp4) · [大图](poses.png) · [三档尺寸和深浅背景](sizes.png)

手机可直接看上方动图。9.85 秒无声回放使用桌宠的绘制与动作代码，输入是按参考片设计的本地演示事件。回放加了浅底与模拟指针。桌面版使用系统指针，背景透明。慢放选取原片时间轴的 3.10 至 7.60 秒，保留每一帧，播放时长 9 秒。

| 时刻 | 画面要点，左右按观众视角 |
| --- | --- |
| [1.17 秒](pose-a.png) | 左爪搭鼠标，头顺着视线向左，后脚固定。 |
| [3.53 秒](pose-b.png) | 左爪仍贴着鼠标，右爪按 S，肩颈部分回正。 |
| [5.00 秒](pose-c.png) | 两只爪同时按 J 和 S，键帽与短签同一帧响应。 |
| 6.69 秒 | 两爪短暂悬在胸前。 |
| 7.22 秒 | 左爪已经回握，鼠标闪黄。另一爪稍后才放下。 |

## 实际窗口

以下是 Cloud Linux 中 240 DIP、2 倍显示缩放的 Electron 窗口截图。演示短签会随时间消退。

| 待机 | 点键 | 菜单演示 |
| --- | --- | --- |
| ![待机](window-initial.png) | ![点键](window-key.png) | ![演示](window-demo.png) |
| 抚摸 | 拍球 | 提起 |
| ![抚摸](window-pet.png) | ![拍球](window-paw-contact.png) | ![提起](window-lift.png) |

- 在桌面移动指针可以让猫转头。点击画面里的键盘或鼠标触发对应动作。右键选「演示双爪敲键」可重复播放 20 次敲击。
- 按住猫头可抚摸，拖起时爪子下垂，放下后落地回稳。从菜单打开毛线球，点击球会伸爪。安静开关沿用原设置。
- 本应用面板仅传递匿名打字节拍，猫会按预设键区运动，不显示所输内容。没有接入全局键盘或其他应用的点击。窗口外只接收粗略的光标方向。

[实现与测试](WORKLOG.md) · [复核目标](REVIEW.md) · [校验清单](SHA256SUMS)
