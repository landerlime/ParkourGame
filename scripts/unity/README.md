# 离岸与旧版环池 · Unity 手工改图

## 离岸 · 白潮尽头

当前带 Sphere 的手工场景用于独立关卡 `strand`。Unity 中保留原始标记。游戏按 `strand.json` 的 `goal` 生成 3 米见方的红色水面、池沿和梯子。红池和底座已从原始位置向外移约 5.59 米。重新导出时请保留调整后的坐标、最后起跳台的 `last-launch` 和红池底座的 `finish-pier` 标识。玩家双脚进入红池水面即可通关。旋转方柱的四个侧面分别参与跑墙判定。

固定复活点保存在 [strand.js](../../src/maps/strand.js) 的 `strandStarts` 中。每个点对应脚下的一块独立平台，本局首次踩上该平台才会解锁。移动对应的助跑平台后，用 `node --test test/strand.test.mjs` 检查复活位置、朝向和从静止起跑的路线。终点斜柱下方没有池底，掉落判定以海面下 1.15 米为界。

从当前场景更新离岸时，用 Unity MCP 的 `execute_code` 读取 [场景采集脚本](strand-capture.cs.txt)，将返回的含 `data.result` 的 JSON 保存到 `.cache/strand/live.json`。在游戏根目录运行以下命令。转换器只写入 `src/maps/strand.json`，不会替换原环池。改动地形后可按新路线更新 `test/strand-line.mjs` 中的输入。

```sh
node scripts/unity/strand.mjs .cache/strand/live.json "$HOME/UnityProjects/WebDriveGame"
pnpm test
pnpm build
```

## 原环池 · 回水赛道

环池已下线，导入只更新本地测试和旧版路线手册使用的地图数据，不会改变发布包。下述四座计时拱和自动交换文件流程适用于原环池。请勿把离岸场景套用到原环池，旧的 `race.edited.json` 可能仍然保留着上一次的环池布局。

在 Unity 的 Project 里打开 `Assets/ParkourRace/PoolCircuit.unity`。通过 **Tools → 环池** 切换全图、出发台和内场视角。选中物件按 F 聚焦。场景是 1∶1 的关卡编辑稿，每单位一米，+Z 朝出发方向。

## 怎么编辑

- 展开 `01 赛道 · ProBuilder`，按区域选择墙、平台、坡道和挡板。支持移动、缩放、复制、改名、删除及用 ProBuilder 拉面。新增实体可使用 ProBuilder 或 Unity Cube。建议吸附到 0.1 米网格。导入按毫米读取改动，未改动的物件保留原始精度。
- 实体需封闭。支持轴对齐长方体、沿 X 或 Z 变高的斜坡、竖直的直角三棱柱斜墙，以及可按直角拆成方块的台阶等结构。绕 Y 轴旋转 90° 的倍数最稳妥。任意斜转的长方体、自由曲面和破面不会自动变成外接方块。预检报错时按对象名找到它并拆分。改变 Unity 材质不会改动网页着色。
- `02 拱门` 里选整座拱门的父对象移动或缩放，弧面下方的 16 个碰撞块随父对象更新。四座带编号的拱门还会带动计时区和恢复点。保留这四座拱门并给恢复点留好干燥平台。
- `03 机关` 里的跳板、加速带和三颗瓷球可平移，机关触发点同步移动。跳板和加速带的物体原点应放在地面高度。设施请保留原网格，不复制或改形。保留三颗瓷球、起终点和水面。起点脚下需有高度为 0 的地面。
- 场景里禁用物体按删除处理。仅想临时看穿墙壁时请用 Hierarchy 的眼睛。只编辑原场景并保存，保留 `Editor/links.json` 和场景的 .meta 文件，重建新场景会改变引用。

## 保存和回到 Three.js

在 Unity 按 ⌘S 保存。自动生成 `Exports/ParkourRace/race.edited.json`，也可以用 **Tools → 环池 → 导出到 Three.js 交换文件**。确认 Console 本次显示“环池已导出”，若有导出错误，先处理错误再保存，避免读到上次的文件。

告诉 Codex “导回环池”，或在 ParkourGame 根目录依次运行以下命令。

```sh
pnpm race:check
pnpm race:apply
node --test test/race.test.mjs test/unity-race.test.mjs
pnpm guide
```

预检不写地图。应用时只更新 `src/maps/race-edits.json`，原始关卡生成代码保留，上一版变更备份到 `.cache/unity-race/backups`。可在[旧版路线手册](../../CourseGuide.html#race)检查模拟跑线。布局变更后，原来的演示输入和最佳影子可能不再适用。旧版跑线测试失败时应先检查地图是否仍可通关。

## 迁移与维护

网页工程下的 `scripts/unity/PoolCircuit.cs` 是 Unity 编辑器脚本的源文件。首次在新工程安装 ProBuilder 后，运行 `node scripts/unity/install.mjs "/完整的Unity工程路径"`。等编译完成，从 **Tools → 环池 → 从原图创建独立场景** 创建一次。已有场景不会被重建。新建场景取自原始赛道，迁移手改版本时请连同 .meta 一起保留原 Unity 工程的 `Assets/ParkourRace` 目录。

如果本机路径缓存缺失，可在 `pnpm race:check` 或 `pnpm race:apply` 后附上交换文件的完整路径。网页不打包 Unity 网格、编辑器脚本或完整交换文件。
