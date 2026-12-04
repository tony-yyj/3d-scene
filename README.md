# Nikon Zf Studio

在浏览器里把玩一台装有 NIKKOR Z 40mm f/2 SE 的 Nikon Z f。首页直接进入全屏交互展示。机身和镜头用 Forma 建模，网页通过 Three.js 渲染模型和模拟取景画面。

![Nikon Z f 机身与 40mm f/2 SE 镜头](public/scenes/nikon-zf.webp)

## 本地运行

需要 Node.js 20.9 或更高版本、npm，以及支持 WebGL 2 的浏览器。在项目根目录运行：

```sh
npm ci
npm run dev
```

打开 [本地首页](http://localhost:3000)。要验证生产版本，先停止开发服务，再运行：

```sh
npm run build
npm start
```

## 把玩相机

- **观察机身**　拖动空白区域旋转视角，滚轮或双指缩放。选择「机顶」可以看清刻字和固定指示线。
- **设置曝光**　拖动 ISO、快门速度和曝光补偿盘逐档调节。机顶拨杆可切换曝光模式，以及照片、视频和黑白档。进入「取景器」查看当前拍摄参数。
- **装镜与对焦**　使用镜头控制区装卸 40mm 镜头。拖动对焦环或滑杆，观察模拟场景里清晰区域和背景虚化的变化。
- **翻转后屏**　切到「背面」。在屏幕上左右拖动控制水平开合，上下拖动控制翻面。屏幕可以朝内收纳，也可以朝外折回机背继续取景。
- **拍摄与保存**　照片档点击快门或按空格拍照，视频档再次按快门结束录像。打开「相册」可查看和下载作品。相册只保留本次页面会话的内容，刷新前请下载想保留的作品。

## 模型与源码

| 路径 | 内容 |
| --- | --- |
| [app/](app/) | Next.js 首页、Three.js 场景、机身交互和实时取景 |
| [app/settings.js](app/settings.js) | 拨盘档位、曝光计算和后屏行程 |
| [public/scenes/](public/scenes/) | 网页直接加载的机身、镜头 GLB 和加载预览图 |
| [blender/nikon-zf/v4/](blender/nikon-zf/v4/) | 当前机身的 Forma 源文件和机顶刻字生成脚本 |
| [blender/nikon-zf/40mm-se/](blender/nikon-zf/40mm-se/) | 40mm f/2 SE 镜头的 Forma 源文件 |
| [blender/nikon-zf/](blender/nikon-zf/) | 历版机身模型、Blender 工程、建场脚本和预览图 |

机顶刻字与模拟器共用档位数据。修改档位后，在项目根目录运行 `node blender/nikon-zf/v4/engrave-dials.mjs` 更新 Forma 源文件，再用 Forma 导出并替换 `public/scenes/nikon-zf.glb`。网页直接使用仓库中已导出的模型，本地启动和部署均无需运行 Blender 或 Forma。

## 部署到 Vercel

在 Vercel 导入此 GitHub 仓库，项目根目录选仓库根目录，框架选 **Next.js**，构建命令使用 `npm run build`。部署完成后访问站点根路径 `/` 即可打开相机。当前展示无需配置环境变量。
