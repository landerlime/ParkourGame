# 离岸 · Unity 手工改图

## 离岸 · 白潮尽头

当前带 Sphere 的手工场景用于独立关卡 `strand`。Unity 中保留原始标记。游戏按 `strand.json` 的 `goal` 生成 3 米见方的红色水面、池沿和梯子。红池和底座已从原始位置向外移约 5.59 米。重新导出时请保留调整后的坐标、最后起跳台的 `last-launch` 和红池底座的 `finish-pier` 标识。玩家双脚进入红池水面即可通关。旋转方柱的四个侧面分别参与跑墙判定。

固定复活点保存在 [strand.js](../../src/maps/strand.js) 的 `strandStarts` 中。每个点对应脚下的一块独立平台，本局首次踩上该平台才会解锁。移动对应的助跑平台后，用 `node --test test/strand.test.mjs` 检查复活位置、朝向和从静止起跑的路线。终点斜柱下方没有池底，掉落判定以海面下 1.15 米为界。

舞狮猫的位置由游戏根据楼块计算。重新采集时请保留 [S360 至 S362 的模型映射](strand-models.mjs)，确保东塔仍能识别为 `east-tower`。导入后从三条青色竖梁一侧确认猫坐在高台背面的左角。具体坐标见[地图设计说明](../../MAP_DESIGN.md)第四节。

从当前场景更新离岸时，用 Unity MCP 的 `execute_code` 读取 [场景采集脚本](strand-capture.cs.txt)，将返回的含 `data.result` 的 JSON 保存到 `.cache/strand/live.json`。在游戏根目录运行以下命令。转换器只写入 `src/maps/strand.json`。改动地形后可按新路线更新 `test/strand-line.mjs` 中的输入。

```sh
node scripts/unity/strand.mjs .cache/strand/live.json
node --test test/unity-strand.test.mjs test/strand.test.mjs test/strand-cat.test.mjs
pnpm test
pnpm build
```

默认按模型名开头的编号识别材质和设施，例如 `S026` 和 `P002`。如果场景中的物体已改名并去掉编号，可在采集文件后追加 Unity 工程路径，转换器会读取工程中的 `Assets/ParkourRace/Editor/links.json`，用对象标识匹配模型。
