# 打飞机 · 风暴水道

独立的 WebGL2 纵向射击游戏。操纵战机穿过风暴水道，支援救援无人机，争夺漂流补给，并击毁航线尽头的潮汐平台。游戏采用原创关卡、战机模型和生成的俯视海域美术。

## 试玩与构建

需要 Node.js 20.19 或更高版本。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview -- --port 8772
```

开发服务默认使用 `http://127.0.0.1:8770/`。生产构建写入 `dist/`，可用普通静态托管部署到站点子目录。输出包含压缩后的 JS、CSS、HTML 和 gzip／Brotli 版本。Three.js 由 npm 固定版本并打包，不需要 CDN。海域场景图位于 `assets/storm-coast.jpg`。

## 操作与战斗

- 键盘用方向键或 WASD 飞行，空格发射 EMP，Esc 暂停或继续。触屏按住画面拖动，右下角可释放 EMP。
- 主炮自动开火。出击前可选择聚焦主炮或扫荡主炮，分别适合拆部件和覆盖编队。
- 靠近求救信标后派出救援无人机。它向边缘撤离时会被截击机攻击，击落追兵可以保护它。
- 漂流补给由双方争夺。玩家抢到能补充护盾并短时加快射速，敌方抢到会加入一架重型护航机。
- 潮汐平台最初由两侧炮舱防护。击毁炮舱后可攻击核心，首领会切换弹幕并使用可横移躲开的锁定光束。
- 结算的回收点可升级主炮、护盾和 EMP。战绩及挂载保存在本机浏览器，使用独立的 `storm_channel_air_shooter_v1` 存档键。

## 代码入口

- `src/mission.js` 存放武器、敌机、机库和固定时间编队配置。
- `src/combat.js` 以固定步长推进实际战斗、AI 和关卡目标，可在 Node 中独立测试。
- `src/scene.js`、`src/models.js` 和 `src/hud.js` 管理 Three.js 场景、建模和 Canvas 战斗 HUD。`src/aircraft-art.js` 从 `assets/aircraft-atlas.webp` 加载写实战机纹理。
- `src/interface.js` 用 Canvas 绘制导航、菜单和按钮，并提供对应的键盘焦点与读屏控件。
- `src/main.js` 管理输入、暂停、画面与战斗调度。触屏按下时读取画布尺寸，持续拖动复用缓存。

自动测试覆盖两种挂载的完整通关、敌弹伤害、敌我争箱、救援被截击、首领破绽和存档升级。
