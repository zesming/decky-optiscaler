# decky-optiscaler 全面审查报告

- 日期：2026-11-28
- 审查版本：`main@401feef`（完整哈希 `401feefc82be00c1797f6db2a90c6d7d72567b3a`，已于本地合并上游 `danielcamilo1/decky-optiscaler` PR #10 跳过 `Licenses/` 修复）
- PR/MR：https://github.com/zesming/decky-optiscaler/pull/4
- 审查维度与范围：产品逻辑与用户文档 / UI 与交互（重点） / 代码实现与工程文档 / 测试；全量审查
- 审查手段：全量静态源码阅读 + 全量后端/前端 harness/打包基线验证 + 只读 Python 探针复验 + 两轮独立 Verifier 质证（本机为 macOS，无真实 SteamOS / Steam Deck Gaming Mode CEF 运行环境，UI 视觉与手柄导航未实机运行）
- 内部评审：2 轮，整条驳回 0 条（局部子项驳回 4 处），经用户答复定案 5 条业务项（+ 1 条交付方式确认），仍需决策 0 条（其中未充分质证 0 条）

## 修复约定

本报告中问题的修复都提交到 `audit/2026-11-28` 分支（及其 PR/MR，如有），不另开分支：
- 每个修复提交在 message 中引用问题编号，如 `fix(UI-01): …`。
- 修完一条：把本报告中该条状态改为“已修复”，并在 PR/MR 描述中勾选对应条目（如有）。
- 修复中发现某条判断有误，把该条状态改为“误判”并写明原因；决定不在本 PR 修的，改为“另排”并写明去向（issue / 后续 PR）。不直接删除条目。
- S0 经确认可单独走 hotfix PR，同样在此注明去向。
- 基线分支有更新时用 merge 同步，不 rebase、不 force push。
- S0/S1 全部处理（“接受风险”的除外）后再把 PR/MR 转为 ready for review（尚无 PR/MR 时，经用户同意后再推送并开 PR/MR）；合入前决定本报告是否保留在仓库中。

## 一、结论摘要

本次全量审查围绕已同步上游 PR #10 的 `main@401feef` 版本展开，重点深查了 UI 交互缺陷与界面精简空间。整体来看，后端事务恢复、原生 0.9.5 Live 桥校验与离线包完整性基础扎实，但**前端 UI 层面存在较多高影响交互 bug 与信息过载**（如 `NowPlaying` 漏传 `appid`、含还原点游戏永久误报“启动项恢复失败”且无确认覆盖、`Manual setup` 选目录不持久化、非运行态堆叠多层“重启游戏”与内部协议报错、`GameDetail` 强切 Tab 打断安装与修复，以及 `NowPlaying` 与 `QuickPanel` 双份维护漂移、`SetupChecklist`/`BasicPanel` 重复告警堆叠）；同时后端存在 4 秒高频无缓存 26 MB DLL 哈希、全局锁阻塞 15 秒 Live ACK、单游戏损坏元数据拖垮全局列表、外部安装 Remove/手动 REFramework 谎报成功，以及测试套件中的正则断言静默失效与 macOS 路径可移植性缺陷。经两轮独立质证与用户集中确认，共定案 **52 条已确认条目**（S0 0 / S1 33 / S2 18 / S3 1，其中 2 条安全类按公开仓库规则保留占位，详情另存于本地私下渠道）。

| 严重度 | 产品 | UI/交互 | 代码 | 测试 | 合计 |
|---|---|---|---|---|---|
| S0 | 0 | 0 | 0 | 0 | 0 |
| S1 | 5 | 13 | 8 | 7 | 33 |
| S2 | 3 | 5 | 7 | 3 | 18 |
| S3 | 0 | 0 | 1 | 0 | 1 |
| **合计** | **8** | **18** | **16** | **10** | **52** |

> 注：以上均已确认为终态（含 2 条安全类占位条目 `CD-06`、`CD-10`），已接受风险 0 条，待决策 0 条。

**建议优先处理**：
1. **[UI-02] `SetupChecklist` 恢复区常驻误报“启动项恢复失败”且无确认一键覆盖当前启动项** —— 影响所有自动升级过或创建过还原点的正常 Steam 游戏，误触直接破坏当前启动项。
2. **[UI-04] + [UI-07] + [UI-08] + [UI-09] UI 顶栏横幅收敛、移除重复全屏 `NowPlaying`、去重 `SetupChecklist`/`BasicPanel` 告警与协议术语** —— 一次性解决掌机视口被顶栏横幅吃满、非运行态误报重启、双份代码漂移（含 `UI-01`）和玩家看不懂 `schema 7` 等最痛的体验与维护问题。
3. **[UI-03] + [UI-05] + [PD-13] 修复多目录/PBZ 选目录不持久化、安装中途强切 Tab 与 “Set up again” 不更新启动项** —— 打通首次引导、多目录/PBZ 安装与重应用 Wiki 方案三条核心路径的死路。
4. **[PD-02] + [PD-04] + [PD-07] 修复外部安装 Remove 谎报、REFramework `PDPerfPlugin.dll`/手动开关失效与社区 FSR 4.1.2 Lite 切回官方的对称还原** —— 消除多处“提示成功但实际未生效/写入不兼容混合态”的高危产品逻辑缺陷。
5. **[CD-04] + [CD-05] + [CD-03] + [CD-06] 消除游玩期间 4 秒高频无缓存 26 MB 哈希、15 秒全局锁阻塞、单游戏损坏拖垮列表及私下渠道安全修复** —— 直接改善 Steam Deck 游玩后台功耗/I/O、响应性与可靠性。

---

## 二、项目画像

- **产品定位与目标用户**：Decky Loader 插件，面向 Steam Deck（RDNA2 APU）及 SteamOS 玩家，提供按游戏安装、配置、实时控制与监控 OptiScaler（内置官方 0.9.5 / FFX SDK 2.4 / FSR 4.1.2，外加社区 FSR 4.1.2 Lite / legacy 4.1.1b 与 PDB 校准的 14 项原生 Live Control 桥），无需操作游戏内键盘浮层。
- **核心用户路径（6 条）**：
  1. 首次为游戏引导安装（选游戏 → `Setup` 查看 Wiki 方案与目录 → 自动安装 → 应用 Steam 启动项）；
  2. 游戏运行中通过 Quick Access（约 310px 窄栏）实时查看帧率并调节 Upscaler / FG / 锐化；
  3. 切换社区 `FSR 4.1.2 Lite — community`、恢复内置官方 DLL 或回退 `legacy 4.1.1b`；
  4. 旧版受管安装（0.9.4 / 0.9.5-pre5）自动升级与还原点回滚；
  5. 通过 Steam 库右键菜单直达或添加自定义游戏库，配置非 Steam / PBZ 特殊目录游戏；
  6. 完整移除（Remove）并恢复最早原游戏文件与原 Steam 启动项。
- **技术栈与模块地图**：
  - 前端（`src/`，46 个手写 TS/React 文件 ~13.3k 行 + 生成 schema 2.8k 行）：`@decky/ui` + `@decky/api` + Rollup，含 `QuickPanel`、`ManagerPage`、`GameDetail`、`SetupChecklist`（1676 行）、`BasicPanel`（1252 行）、`InstallPanel`（704 行）、`useConfig`（950 行）等；
  - 后端（`main.py` + `py_modules/optiscaler/`，~11.1k 行手写 Python + 生成 schema/json）：核心集中在 `installer.py`（3140 行）、`live.py`（1606 行）、`service.py`（1419 行）、`wiki.py`（1039 行）、`restorepoint.py`（766 行）；
  - 原生桥（`asi/live.cpp` 等 ~1k 行 C++17，Zig 0.15.2 交叉编译；`asi/optiscaler_ref/` 为第三方参考源码）；
  - 测试与验证（`scripts/` + `testharness/`，~13.6k 行）：5 套 Python 测试 + 7 套 React/jsdom UI harness + 离线 zip 验证 + Windows 原生 C++ 测试。仓库被审版本中无受版本控制的 `AGENTS.md` / `CLAUDE.md` 等 agent 指令文件。

---

## 三、精简建议汇总

以下汇总四维度所有已确认的删除、合并、下沉与简化建议，按用户任务与实施顺序归并（详细依据、保留约束与验证方法见第四章原条目）：

1. **移除全屏重复的 `Now Playing` 页面并合并三处实时遥测（`UI-07`、同时消解 `UI-01`）**
   - **收益**：直接删除约 220 行重复页面（`src/components/NowPlaying.tsx`），消除 Quick Access 与全屏 `NowPlaying` 之间的 6 处行为漂移（含 `UI-01` 漏传 `appid`），并把三套实时遥测（`LiveTiles`、`LiveStats`、`LivePanel.Measurements`）收敛为共享格式化与 `<LiveTelemetryList diagnostic?: boolean />`（顺带修复 `coreIntervals` 下误显 `Frame rate: unknown`）。
   - **精简后路径**：游戏中实时调参统一走 Quick Access 侧边栏 `Now Playing`；全屏 `ManagerPage` 顶层从 4 个标签收敛为 `Games / Libraries / Settings`（经用户确认 Q2 方案 A），在 `Games` 顶部以一张高亮「Running now · `<Game>` · Open」卡片直达 `GameDetail`。
2. **收敛 `GameDetail` 顶部 6 层横幅、精简 `BasicPanel` 协议术语与重复状态卡片（`UI-04`、`UI-09`）**
   - **收益**：释放 1280×800 掌机屏幕被顶部固定区吃掉的 200–400px 高度；非运行态改配置不再弹出误导性“重启游戏”与 `schema-7` 报错；普通玩家界面不再堆叠底层协议术语与双份实时切换结果卡片。
   - **改完的样子**：`GameDetail` 顶部收敛为最多两层（阻断/错误栏 + 单行保存/实时/重启栏）；`LiveOutcome` 增加 `inline` 形态去掉多余 `PanelSection` 边距；删除 `BasicPanel` 冗余的 `methodChanged`、`switchOutcome`、永假死分支与重复 `"Live control is connected"` 卡片，抽离 `useLiveBackendSwitch` hook；协议诊断字段下沉至 `LivePanel` Diagnostics，Quick Access 窄栏瓷砖使用 `"Est. FPS"`（经用户确认 Q4 方案 A）。
3. **去重 `SetupChecklist`/`InstallPanel`/`Fsr4Panel` 同屏重复告警并拆分巨型组件（`UI-08`、`UI-18`、`CD-09`）**
   - **收益**：消除 REFramework / `PDPerfPlugin.dll` / Known Issues 三重同屏重复、未安装态 `runtimeBlocked` 双红框、双 `"Wiki notes"` 框、三处只读横幅与 `Fsr4Panel` 多层 Notice 堆叠；统一 Quick Access 双层 `TabStrip` 层级、35+ 处硬编码色值、`shorten()`（3 份复制）与 Wiki 文本清洗（2 份），并消除 `InstallPanel` 重复 `useAutoPlan` RPC 与 `BasicPanel` 绕过 `useConfig` 的未订阅直读。
   - **改完的样子**：`SetupChecklist.tsx`（1676 行）拆分为 `PreInstallChecklist`、`InstalledChecklist`、`RecoverySection`；共用工具收敛至 `Common.tsx` / `src/utils/format.ts`；`useConfig` 统一暴露派生状态。
4. **确立前后端单一事实来源并拆解后端超大模块（`CD-08`、`CD-13`、联动 `CD-04`）**
   - **收益**：消除 4–5 份文件 SHA-256、3 套独立哈希缓存、2 份相对路径校验、2 份 `userdata` 扫描、重复配置事务、`list_all_games` 双重扫描，以及 PBZ 识别 / RDNA2 APU 判定 / 社区 FSR4 键表 / FFX 回退标签的跨语言漂移。
   - **实施顺序**：先抽底层无依赖 `fsutil.py`（统一带 stat 缓存的 `sha256_file`、`safe_path`、`atomic_json`，先解决 `CD-04`）→ 再拆 `manifest.py` / `transaction.py` 切断 14 处循环懒导入与私有符号访问 → 最后由后端下发 `is_rdna2_apu`、`is_pbz` 与预设/FFX 标签元数据。
5. **清理已退役 RPC、死代码、无用打包生成物与文档/测试重叠（`CD-14`、`PD-12`、`TS-09`）**
   - **收益**：移除已无前端 UI 的 `setup_deck_experiment`（经用户确认 Q6 方案 A）、`browse`、`list_games`、`get_recommendation` 公开 RPC、`live.install_asi`/`install_plugin_asi` 未受保护死函数、前端死导出，停止向发布 zip 打包运行时零读取的 31 KB `live_fields.json`；明确 4 份用户文档的单一主说明分工减少同步漂移；消除 `selftest.py` 与专项测试的重复校验并支持 UI harness 并发运行。

---

## 四、问题清单

### 4.1 产品逻辑

#### [PD-02] 对外部安装（`managed=false`）的 OptiScaler 点击「Remove」会先修改 Steam 启动项并谎报移除成功，实际未删除任何游戏文件
- 维度：产品 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`, `373f90d`）
- 位置：src/components/SetupChecklist.tsx:817-911, 1647-1660，py_modules/optiscaler/installer.py:1428-1436, 2739-2791，py_modules/optiscaler/service.py:956-988
- 现象：当游戏目录中存在手动或外部工具安装的 OptiScaler（`installed=true, managed=false`）时，`Setup` 页的 `Remove` 按钮仍可点击。用户确认后，前端先改写 Steam 启动项，再调用后端 `uninstall`；后端未删除任何文件却返回 `ok: true`，前端随即弹出 `"OptiScaler removed"`，刷新后页面仍显示外部安装存在。
- 依据：`installer.py:1428-1436` 标记外部安装 `managed=False`；`SetupChecklist.tsx:1647-1660` 未用 `managed` 禁用 Remove，`846-869` 行先调用 `setLaunchOptions` 再调 `uninstall`；`installer.py:2739-2790` 无 manifest 时按幂等保护跳过删文件，`service.py:985` 仍包装为 `{"ok": True, "removed": [], "restored": []}`。经质证核实，`scripts/test_recovery.py:297-306` 显式约束 `installer.uninstall()` 底层对无 manifest 保持幂等不删且不抛错。
- 影响：破坏用户原有启动项却未删文件并虚假报成功；PBZ 错目录若为外部安装，用户按提示反复点 Remove 将陷入死循环。
- 修复建议：保留 `installer.uninstall()` 底层幂等保护，在 `service.py:956-988` 的 `OptiScalerService.uninstall()` 中当初始无 manifest 且 `removed`/`restored` 均为空时返回 `{"ok": False, "error": "This OptiScaler install was not created by this plugin and must be removed manually."}`；前端在 `!detail.install.managed` 时禁用 `Remove` 并展示清晰的手动清理引导（含 PBZ 错目录场景），避免先修改 Steam 启动项。

#### [PD-04] REFramework 必需插件 `PDPerfPlugin.dll` 与版本号从未接通详情页，且手动放置的 REFramework 关闭开关会静默失效并谎报已移除
- 维度：产品 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`, `373f90d`）
- 位置：py_modules/optiscaler/service.py:405, 1217-1232，py_modules/optiscaler/reframework.py:166-190，py_modules/optiscaler/installer.py:1949-1952，src/components/SetupChecklist.tsx:339-394, 535-537, 737-756, 1389-1436，src/api.ts:186-189
- 现象：（1）需要 `PDPerfPlugin.dll` 的 6 款 RE Engine 游戏（RE2/3/4/7/8、DMC5），玩家按提示放好文件后，`Setup` 页仍永久显示 `"This game will not upscale yet"` 且无法展示版本号；（2）因 `constants.py:51` 中 `REFRAMEWORK_AUTO_INSTALL = False`，当前用户放置的 `dinput8.dll` 全部为手动（`managed=false`），但 `Setup` 页仍渲染可关闭的 ToggleField，关闭后谎报 `"REFramework removed"` 而文件未删、开关回弹。
- 依据：`service.py:405` 调用 `reframework.status(target)` 未传 `wanted` 与 `revision`，`reframework.py:175-184` 在 `wanted=None` 时恒返回 `plugin_installed=False, revision=None`；`get_reframework_status` 前端零调用。`SetupChecklist.tsx:1389-1418` 未校验 `detail.install.reframework?.managed`，关闭后 `installer.remove_files`（`1949-1952`）跳过未在 manifest/backups 中的 `dinput8.dll` 并返回 `ok: True, removed: []`。
- 影响：RE Engine 玩家放完必需插件仍持续被告知不会缩放；排查游戏启动崩溃时误以为已移除 REFramework。
- 修复建议：在 `get_game()` / `reframework.status()` 中直接检测 `target / REFRAMEWORK_PD_PLUGIN` 存在性并传入 `info["reframework"]["revision"]`（随后可移除多余的 `get_reframework_status` RPC）；对 `managed=false` 的 `dinput8.dll` 改为只读状态项（提示需手动移出），且后端 `remove_reframework` 在实际 `removed` 为空时返回 `ok: False`。

#### [PD-06] 运行中禁写、PBZ 错误目录锁定与旧运行时只读三类核心保护跨入口不一致，多处操作可绕过前端保护
- 维度：产品、UI 与交互、代码 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`5349e4c`, `9af6499`, `373f90d`；合并 UI-17 部分3、CD-12 部分3）
- 位置：src/components/SetupChecklist.tsx:1242, 1414, 1629, 1648，src/components/InstallPanel.tsx:553, 591-597，src/components/Fsr4Panel.tsx:145, 165, 202，src/components/OptipatcherPanel.tsx:69，src/components/GameDetail.tsx:655-657, 705-706，src/components/QuickPanel.tsx:239-241，src/components/NowPlaying.tsx:165-167，py_modules/optiscaler/service.py:1316-1317
- 现象：（1）运行态：`SetupChecklist` 的初次安装（1242）、REFramework 开关（1414）、`Set up again/Upgrade`（1629）、`Remove`（1648，点击后先改 Steam 启动项再因后端 `GameRunningError` 回滚），以及 `InstallPanel` 安装按钮（553，已收 `running` 却未禁用）、`Fsr4Panel` 三个按钮与 `OptipatcherPanel` 开关均未在游戏运行时禁用（对比 `SetupChecklist.tsx:1582` 与 `LivePanel.tsx:190` 已正确按 `running` 禁用）；（2）PBZ 错目录：`GameDetail` 禁用了 `BasicPanel`（655-657），但高级 `ConfigTab`（705-706）与 `QuickPanel`（239-241）均漏传 `requiredTargetMismatch`；（3）只读旧运行时：`OptipatcherPanel` 缺 `readOnly` 保护且后端 `service.py:1316-1317` 在 `enabled=False` 分支绕过 `runtime_current` 校验直接删除 `OptiPatcher.asi`。
- 依据：上述各组件 `disabled` 条件及后端 `service.py:1316-1317` 经两轮核实确认。
- 影响：运行中误触引发无谓启动项变更或报错；PBZ 错目录切高级模式可继续改配置；只读回滚态仍可卸载 OptiPatcher。
- 修复建议：将 `running` 统一接入全部二进制安装/重装/卸载/DLL/OptiPatcher 按钮禁用条件并就地提示先关游戏；将 `requiredTargetMismatch` 同步接入高级 `ConfigTab` 与 `QuickPanel`；`OptipatcherPanel` 与后端关闭分支补齐 `runtime_current` 校验。

#### [PD-07] 社区 FSR 4.1.2 Lite 与官方 FSR 4.1.2 切换路径严重不对称：同一下拉框切回「FSR 3.X/4」会产生不兼容的混合状态
- 维度：产品 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`5349e4c`, `9af6499`）
- 位置：src/components/BasicPanel.tsx:393-421, 949-1072, 1223-1242，src/components/Fsr4Panel.tsx:117-124, 143-162，docs/steam-deck-fsr4.md:17, 23, 25
- 现象：在 Basic `"Override upscaler with"` 下拉框选中 `FSR 4.1.2 Lite — community` 可 1 步自动替换 DLL 并写入 INT8 配置；但在同一下拉框选回官方 `FSR 3.X/4` 时，前端未校验 `fsr4Build`（社区 Lite 或 legacy `4.1.1b`），直接写入官方配置 `Fsr4ForceEnableInt8=auto`，形成文档明令禁止的社区 DLL + 官方配置混合态（叠加 `UI-06` 状态滞后时连事后提示也不会出现），而正确回到官方版需跨 3 层页面走 6 步。
- 依据：`docs/steam-deck-fsr4.md:23` 明确禁止 `"Do not copy the official settings onto the community DLL"`；`BasicPanel.tsx:975-1012` 在 `preset.id === "fsr4"` 时直接调用 `applyChanges`。经用户确认（2026-11-28，Q3 方案 A）：采用对称一键还原方案。
- 影响：玩家选回 `FSR 3.X/4` 以为已切回官方版，实际在社区 DLL 上跑不兼容配置导致静默回退 FSR 3 或异常。
- 修复建议：当 `fsr4Build` 为社区 Lite 或 legacy `4.1.1b` 且用户在 Basic 下拉框选回 `FSR 3.X/4` 时，游戏关闭态弹出 `ConfirmModal` 确认后由后端原子还原内置官方 DLL 并写入官方 `FSR 3.X/4` 配置（保留 FG 设置），同时刷新 `detail`；游戏运行中则拦截写入并提示先关闭游戏再切换。

#### [PD-13] `SetupChecklist` 点击“Set up again”重应用 Wiki 方案时不更新 Steam 启动项，切换代理 DLL 或新增启动参数后静默失效
- 维度：产品、UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`, `ef3e915`）
- 位置：src/components/SetupChecklist.tsx:445-449, 548-551, 777-802, 1335-1354, 1627-1638，src/api.ts:146-155，py_modules/optiscaler/installer.py:2473-2522，py_modules/optiscaler/service.py:651-668
- 现象：对已安装游戏点击 Setup 页底部 `"Set up again"` / `"Upgrade runtime and re-apply"`（如切换 Wiki 条目或 Wiki 更新更换了代理 DLL 名 / 新增 `launch_flags`）时，后端删除旧代理 DLL 并安装新代理 DLL，但 `reapply()` 完全不更新 Steam 启动项却弹出 `"Set up again from the wiki"` 成功提示；若新方案新增了 `launch_flags`（如 `-dx12`），`overrideSet` 未校验 `launch_flags`，启动项行仍亮绿勾 `"Launch options set"`。
- 依据：`SetupChecklist.tsx:777-802` 在 `autoInstall` 后未调用 `applyLaunchOptions`（对比 `run()` 680-687 行与 `InstallPanel.doInstall()` 218 行）；`installer.py:2473-2488` 删除托管旧代理 DLL；`SetupChecklist.tsx:548-551` 的 `overrideSet` 仅查 `hasOverride` 未查 `planned.launch_flags`；且 `needsOverride`（448 行）未覆盖 `.asi` 但含 `ref?.override` 或 `launchFlags` 的情形。
- 影响：用户切换 Wiki 条目或升级重应用后收到成功提示，但因 Steam `WINEDLLOVERRIDES` 仍指旧 DLL 名或漏参数，OptiScaler 静默不加载。
- 修复建议：在 `reapply()` 记录旧文件名，消费 `autoInstall` 返回的最新 `result.plan ?? planned`（不可复用绑定旧闭包的 `filename`/`applyLaunchOptions`）；在 `appid` 可用且 `PREF_INSTALL_LAUNCH !== "never"` 时，先用 `stripLaunchOptions(..., recordedValue(detail.install.launch_record))` 剥离旧代理覆盖再调用 `mergeLaunchOptions` 写入新覆盖/参数（不可读或复杂语法无法自动合并时明确提示）；在 `launchOptions.ts` 复用 `gameArgumentTokens()` 导出 `hasLaunchFlags()` 纳入 `overrideSet`，并扩展 `needsOverride` 覆盖 `ref?.override` 与 `launchFlags`。

#### [PD-08] 三份核心用户文档给出的菜单路径 `Settings → Basic → FSR 3.X/4` 与实际 UI 不符，且主页面与游戏页标签重名
- 维度：产品 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`, `f874e94`）
- 位置：README.md:15，docs/steam-deck-fsr4.md:15, 17, 25，docs/phantom-blade-zero.md:10，docs/live-control.md:3，src/components/ManagerPage.tsx:217，src/components/GameDetail.tsx:644, 745
- 现象：三份文档写 `Settings → Basic → FSR 3.X/4`，实际游戏页顶部是 `Basic | Advanced` 模式切换、标签名为 `Settings`（与主页面顶层全局设置 `Settings` 重名），其下是 `Upscaler → Override upscaler with → FSR 3.X/4`；且文档写的 `Installed Files & FSR 4` 与 `add live control in Setup` 实际折叠在 `Setup → Manual setup` 二级视图。
- 依据：上述文档与组件行号逐一核对一致。
- 影响：新用户按文档操作找不到菜单或误进全局 `Settings`。
- 修复建议：统一修正 4 份文档的精确路径；将主页面全局设置标签更名为 `Plugin Settings`（或游戏页 Basic 标签在 Basic 模式下命名为 `Basic`）消除重名。

#### [PD-09] 引导安装与手动安装的 Steam 启动项偏好规则不一致
- 维度：产品 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`373f90d`；原第 3 子项已驳回）
- 位置：src/components/SetupChecklist.tsx:451, 680-687, 1350，src/components/InstallPanel.tsx:233-262, 662，src/components/SettingsTab.tsx:140，src/prefs.ts:18, 28-35
- 现象：（1）全局记忆偏好 `PREF_INSTALL_LAUNCH`（`"always" / "never"`）仅在 `InstallPanel` 生效，`SetupChecklist.tsx:451` 硬编码 `useState(true)` 忽略了用户的 `"never"` 选择；（2）已安装态 `InstallPanel.tsx:662` 在 `!detail.install.managed` 时禁用启动项按钮，而 `SetupChecklist.tsx:1350` 未检查 `managed`——开启时后端拒收报错，关闭时直接改动外部安装游戏启动项。
- 依据：`SetupChecklist.tsx:451` 未导入 `PREF_INSTALL_LAUNCH`；`SetupChecklist.tsx:581, 1350` 未校验 `detail.install.managed`。
- 影响：用户在全局设置记住“不改启动项”在引导主路径被无视；跨入口行为矛盾。
- 修复建议：`SetupChecklist` 读取 `PREF_INSTALL_LAUNCH` 初始化 `withLaunch`（为 `"never"` 时默认关），并在 `!detail.install.managed` 时与 `InstallPanel` 一致禁用启动项开关。

#### [PD-12] 用户文档存在重复 `## [Unreleased]` 节、版本号滞后与多处大段重叠，且日志诊断提示仍沿用过时的 `amdxcffx64.dll` 误导建议（含精简）
- 维度：产品 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`, `f874e94`；合并 CD-15 文档版本滞后部分）
- 位置：CHANGELOG.md:3, 60，docs/phantom-blade-zero.md:3, 10, 25, 29-45，docs/steam-deck-fsr4.md:5-37，docs/live-control.md:19-23，docs/validation/steam-deck-2026-11-14.md:50，README.md:13-21, 62-63，py_modules/optiscaler/monitor.py:46-50
- 现象：（1）`monitor.py:46-50` 将 `Failed to load amdxcffx64.dll` 报为 `"FSR 4 is unavailable ... OptiScaler does not ship it"`，与 0.9.5 内置 FFX SDK 2.4 矛盾；（2）`CHANGELOG.md:3, 60` 存在两个 `## [Unreleased]`；（3）`docs/phantom-blade-zero.md:3` 滞后写 `0.0.8`、`docs/validation/steam-deck-2026-11-14.md:50` 未注明历史时点；（4）FSR4 选型/水印、还原点/Remove 契约、社区构建说明在 3–4 份文档重复展开（直接放大了 `PD-08` 路径漂移）。
- 依据：逐文件核对上述行号。
- 影响：玩家在 Logs 页被过时提示误导去折腾无用的驱动 DLL；维护者改版需同步 3–4 份文档极易漏改。
- 修复建议：更新 `monitor.py:46-50` 提示（说明 `amdxcffx64.dll` 仅为可选驱动来源、内置 FFX SDK 2.4 已提供 FSR 4）；删除 `CHANGELOG.md:60` 空节并修正滞后版本号/历史标注；确立文档单一主说明（`README.md` 仅做总览与摘要链接，`docs/steam-deck-fsr4.md` 承接 FSR 4，`docs/live-control.md` 承接实时控制与通用恢复，`docs/phantom-blade-zero.md` 仅保留 PBZ 专属规则），改动后检查全部相对链接有效。

---

### 4.2 UI 与交互

#### [UI-01] `NowPlaying` 未安装态点击“Set up OptiScaler”漏传 `appid`，导致详情页丢失 Steam 启动项能力与运行态识别
- 维度：UI 与交互、产品、代码 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`；合并 PD-01、CD-02）
- 位置：src/components/NowPlaying.tsx:113-118, 226-238，src/components/ManagerPage.tsx:196-198，src/components/GameDetail.tsx:209-210，src/components/SetupChecklist.tsx:1180-1205，py_modules/optiscaler/service.py:391-407
- 现象：当游戏正在运行但未安装 OptiScaler 时，在全屏 `Now Playing` 点击 `"Set up OptiScaler"` 进入 `GameDetail` 后，顶部缺失 `running` 徽章，`Setup` 隐藏 `"Set the Steam launch options"` 开关并误报 `"This game came from a custom folder rather than Steam"`。
- 依据：`service.py:391-407` 返回的 `GameDetail` 不含 `appid`；`NowPlaying.tsx:115` 强转 `detail as unknown as Game` 传出 `appid: undefined`，而同文件 229-233 行与 `QuickPanel.tsx:199` 均显式传入 `String(runningGame.appid)`；`ManagerPage.tsx:197` 未做 `?? null` 兜底。
- 影响：从全屏运行态入口无法自动配置或备份 Steam 启动项，且绕过运行态保护。
- 修复建议：若按 `UI-07`（用户确认 Q2 方案 A）移除 `NowPlaying.tsx`，请在 `Games` 顶部高亮卡片的 `onOpenGame` 与 `ManagerPage.tsx` 的 `setSelection` 统一强制透传 `appid: game.appid ?? null`（若在删除前做紧急修复，将 `NowPlaying.tsx:115` 改为显式构造含 `appid: String(runningGame.appid)` 的对象），并补充 harness 断言。

#### [UI-02] `SetupChecklist` 恢复区对所有含还原点的 Steam 游戏永久展示“启动项恢复失败”警告，且单次点击即覆盖当前启动项
- 维度：UI 与交互、产品 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`, `373f90d`；合并 PD-03）
- 位置：src/components/SetupChecklist.tsx:533-534, 1530-1578，src/components/GameDetail.tsx:419-476, 779-807，py_modules/optiscaler/service.py:705, 733-739, 889-892，testharness/recovery-ui.tsx:50-58, 151-153
- 现象：任何已创建还原点的正常 Steam 游戏，在 `Setup` 页 `Recovery` 区块都会永久显示黄色警告 `"The restore point still has saved Steam launch options — If Steam did not accept them after the file restore, you can retry here."` 及 `"Apply saved launch options"` 按钮；真发生 `restoreError` 时，顶部 `GameDetail` 与底部 `SetupChecklist` 又同时渲染两份红框与两个重试按钮。
- 依据：`create_restore_point` 与 `upgrade_runtime` 均把快照时刻启动项写入 `metadata.launch_options` 且还原点保留至 Remove；`SetupChecklist.tsx:533-534, 1562` 仅判 `typeof rollbackLaunchOptions === "string"` 永久渲染。点击按钮触发 `GameDetail.tsx:463-476`，不回滚文件、无确认框直接覆盖当前 Steam 启动项。经质证补充：`testharness/recovery-ui.tsx:151-153` 要求文件回滚后若 Steam 拒写、重挂载页面仍可重试；且 `service.py:737-739` 仅在 `game_settings is not None` 时才设置 `runtime_hold`。
- 影响：所有升级过的正常 Steam 游戏常驻错误告警，误触即静默破坏当前启动项；真报错时双红框。
- 修复建议：在 `service.py` 的 `rollback_install` 中无条件持久化「回滚启动项待确认」标记（Steam 写回成功后再清除），前端仅在本次会话 `restoreSteam !== null` 或存在待确认标记且 `launchLoaded && launchNow !== rollbackLaunchOptions` 时才显示重试入口；点击 `"Apply saved launch options"` 前弹出 `ConfirmModal` 并展示将写入的新旧值；移除 `GameDetail` 顶部与 `SetupChecklist` 底部的双红框，只留一处并同步更新 `testharness/recovery-ui.tsx`。

#### [UI-03] `InstallPanel` 修改“Install location”仅更新本地状态未持久化，导致多目录/PBZ 引导安装成为死路
- 维度：UI 与交互、产品 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`373f90d`；合并 PD-05）
- 位置：src/components/InstallPanel.tsx:101, 448-465，src/components/SetupChecklist.tsx:1127-1136，src/api.ts:74-76，py_modules/optiscaler/service.py:346, 363-364, 581-584
- 现象：PBZ 或多可执行目录游戏按 `SetupChecklist` 指引前往 `Manual setup` 修改 `"Install location"` 后返回 `Setup`，所选目录立即丢失，自动安装依旧锁定；当唯一候选目录与旧保存 `target` 不同时，`rgOptions` 缺当前 `target` 且选中唯一候选后下拉框瞬间消失。
- 依据：`InstallPanel.tsx:462` 仅调 `setTarget(...)`，全仓对 `src/api.ts:74` 的 `setGameTarget` 零调用，而后端 `service.py:581-584` 已完整实现并持久化 `saved_target`。
- 影响：多目录与 PBZ 游戏按指引操作陷入死路，无法返回引导模式完成自动安装。
- 修复建议：未安装态修改 `Install location` 时调用 `setGameTarget(detail.path, nextTarget)` 并校验 `result.ok` 后调用 `onChanged()` 刷新（失败时 toast 并回退）；若 `target` 不在 `candidates` 内则补入选项并在 `detail.target_is_saved` 为真时保持选择器可见。

#### [UI-04] 非运行态改配置也堆叠多层“需要重启游戏”横幅并透传内部协议报错；`GameDetail` 顶部固定横幅过多压缩视口（精简）
- 维度：UI 与交互 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`9af6499`）
- 位置：src/components/GameDetail.tsx:508-561, 750-823，src/components/LiveOutcome.tsx:8-60，src/components/BasicPanel.tsx:300, 721, 743-749，src/hooks/useConfig.ts:309-310, 375-378，py_modules/optiscaler/live.py:1414-1417
- 现象：游戏**未运行**时修改任意选项，`GameDetail` 顶部同时堆叠 `LiveOutcome`（带完整 `PanelSection` 留白，内容 `"Saved · restart required"` + `"The game has no fresh, ready schema-7 live session."`）与 `restartBanner`；若改 FG `Method`，`BasicPanel` 卡片内再出现第三层 `"Restart the game to apply"`（且永不清除）。`<Tabs>` 上方共有 6 个横幅槽位，且多处与子面板内部重复。
- 依据：`service.py:1117` 非运行态透传 `live.py:1414-1417` 的 `schema-7` 原因，`GameDetail.tsx:512-561` 未判运行态同时渲染两层横幅；`GameDetail.tsx:508-511` 手写 `"Saving settings…"` 与 `LiveOutcome.tsx:46-52` `saving` prop 重叠。
- 影响：在 Steam Deck 1280×800（可用高 ~760px）上顶部经常吃掉 200–400px 高度；非运行态反复要求“重启游戏”并显示 `schema-7` 严重困惑普通玩家。
- 修复建议：
  1. 为 `LiveOutcome` 增加 `inline?: boolean`（`QuickPanel` 保持 `PanelSection` 布局，`GameDetail` 用紧凑内联态）；
  2. 将 `GameDetail` 顶部收敛为最多两层——**阻断/错误栏**（按 `restoreError` [保 `Retry`] > `config.error` > `requiredTargetMismatch` > `runtime_current === false` 取高优，删去子面板重复副本）与**单行保存/实时/重启状态栏**（仅在 `isThisGameRunning || Boolean(liveStatus?.attached)` 时显示实时结果与 `Restart now`，非运行态仅简短提示 `"Saved for next launch"`，不显示重启横幅与 `schema-7` 原因）；
  3. 删除 `BasicPanel.tsx:300, 721, 743-749` 冗余 `methodChanged` 状态与卡片内重启横幅，仅在非 `compact` `Method` 描述中保留 `"Takes effect on next launch."`（重启提示统一由 `useConfig.restartRequired` 承接）。验证：在 `testharness/run.tsx` 与 `live-fields.tsx` 验证非运行态与运行态修改配置均仅单行提示、0 重复告警。

#### [UI-05] `GameDetail` 监听 `installed` 自动切换 Tab，打断手动安装、启动项补救与异常安装修复流程，且卸载态未兜底
- 维度：UI 与交互、产品、代码 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`；合并 CD-12 部分1）
- 位置：src/components/GameDetail.tsx:149, 307-308, 480-482，src/components/InstallPanel.tsx:212-218，src/components/SetupChecklist.tsx:680-687
- 现象：`GameDetail` 在 `installed` 变为 `true` 时无条件 `setActiveTab(advanced ? TABS[0].id : "basic")`，导致：（1）手动安装调用 `onChanged()` 立刻卸载 `InstallPanel`，`LaunchOptionsPrompt` 悬在 `Settings` 页且回调指向已卸载组件；（2）引导安装写入启动项失败时立刻切离 `Setup` 页，掩盖启动项补救区块；（3）打开只读旧版或 PBZ 错目录已安装游戏直接落到全灰禁用页；（4）卸载后 `installed` 变 `false` 未复位 `activeTab` 回 `"install"`。
- 依据：`GameDetail.tsx:480-482` 仅依赖 `[installed]` 强切。经质证特别核出：`GameDetail.tsx:307-308` 的 `runtimeCurrent` 依赖异步 `useConfig.runtimeCurrent`（首帧恒为 `undefined`），首次落页判断不可使用该组合变量。
- 影响：中断安装收尾与补救流程，异常游戏默认落全灰页，卸载态存在悬空 Tab ID 风险。
- 修复建议：用 `ref` 记录“已完成首次加载落页”，仅在 `detail` 首次到达且**同步可得**的 `detail.install.runtime_current === true && !requiredTargetMismatch` 时默认落到配置 Tab，安装/操作中途不再强切；同时当 `!installed && activeTab !== "install"` 时自动切回 `"install"`。

#### [UI-06] 运行态界面未拦截“社区 FSR 4.1.2 Lite”与 `Fsr4Panel` DLL 替换，且离线切换 FSR4 后 `GameDetail` 状态滞后
- 维度：UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`）
- 位置：src/components/BasicPanel.tsx:318, 412-419, 951-989，src/components/QuickPanel.tsx:251-255，src/components/NowPlaying.tsx:163-181，src/components/Fsr4Panel.tsx:143-226，src/components/InstallPanel.tsx:570-579，src/components/GameDetail.tsx:670，src/hooks/useConfig.ts:826-848，py_modules/optiscaler/service.py:493
- 现象：运行态专属页面（`QuickPanel`/`NowPlaying`）仍将 `"FSR 4.1.2 Lite — community"` 暴露为可选且 `compact` 隐藏了 `"Close the game first."`，选中必被后端 `require_stopped_install` 拒收；`InstallPanel` 未传 `running` 给 `Fsr4Panel` 导致 3 个 DLL 替换按钮运行态均可点且前两个成功无 toast；离线在 `GameDetail` 切社区 FSR4 后未调用 `load()`，导致顶部 `FFX` 徽章、`BasicPanel.ffx` 与还原点状态滞后。
- 依据：`service.py:493`、`installer.py:1536, 1770` 强制要求停止游戏；`BasicPanel.tsx:318, 418`、`InstallPanel.tsx:570-579`、`GameDetail.tsx:670` 逐行核实。
- 影响：游戏中尝试切 FSR 4.1.2 Lite 必报错；离线切换后版本信息与还原点失步（并放大 `PD-07` 风险）。
- 修复建议：向 `BasicPanel` 与 `Fsr4Panel` 传入 `running`：运行中保留已选中的 `fsr4-int8` 展示但拦截切入操作并提示先关游戏，`Fsr4Panel` 运行态禁用全部 DLL 按钮并补齐成功 toast；`GameDetail` 的 `onEnableFsr4` 完成后调用 `await load()` 刷新详情。

#### [UI-07] `QuickPanel`（`NowPlayingTab`）与全屏 `NowPlaying` 全套重复维护且已发生行为漂移，实时指标在三处重复实现（精简）
- 维度：UI 与交互、产品、代码 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`9af6499`；合并 PD-10）
- 位置：src/components/QuickPanel.tsx:79-317，src/components/NowPlaying.tsx:22-242，src/components/LiveStats.tsx:98-243，src/components/LivePanel.tsx:43-127，src/components/ManagerPage.tsx:38, 189-202
- 现象：运行中游戏控制在 `QuickPanel.NowPlayingTab`（220 行）和全屏 `NowPlaying.tsx`（221 行）各维护一套完整代码，已出现 6 处行为漂移（`NowPlaying` 漏传 `appid`、裸露 `live · ${liveView.code}`、错误位置与有无 `"Reload settings"` 按钮不一致、重启形态不同、底部按钮文案分裂、未找到态处理不同）；`LiveStats` 与 `LivePanel.Measurements` 高度重叠，且 `LiveStats.tsx:171-182` 在 `coreIntervals === true` 时会多渲染一行 `"Frame rate: unknown"` 紧挨着 `"Present path FPS"`。
- 依据：上述文件逐行对照，且经用户确认（2026-11-28，Q2 方案 A）：移除全屏独立 `Now Playing` 标签页，在 `Games` 顶部以高亮卡片直达 `GameDetail`。
- 影响：同一游戏在两个入口体验分裂；每次修运行态 bug 需双份同步（直接导致 `UI-01`）。
- 修复建议：
  1. 删除 `src/components/NowPlaying.tsx`，将全屏 `ManagerPage` 顶层收窄为 `Games / Libraries / Settings`（默认落 `Games`），并在 `GamesList` 顶部当 `runningGame` 存在时展示一张「Running now · `<Game>` · Open」高亮卡片（显式携带 `appid` 直达 `GameDetail`）；同时把 `"Reload settings"` 错误重试补入 `QuickPanel.NowPlayingTab`；
  2. 将 `LiveStats` 与 `LivePanel.Measurements` 合并为共享 `<LiveTelemetryList diagnostic?: boolean />`（保留窄栏 `LiveTiles` 独立呈现；非诊断态保留 `PanelSection`、`Upscaler`/`Switching to` 并复用三路帧率分支修复 `"Frame rate: unknown"`；诊断态保留 `Intervals`、`In-game plugin` 与 `"on, but no frames are being generated"`）；
  3. 验证：更新 `testharness/run.tsx` 与 `testharness/live-fields.tsx`，覆盖 Quick Access 运行态、全屏 `Games` 顶部卡片直达与遥测渲染。

#### [UI-08] `SetupChecklist.tsx`（1676 行）与 `InstallPanel`/`Fsr4Panel` 存在大面积同屏重复告警与信息过载（精简）
- 维度：UI 与交互 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`5349e4c`, `373f90d`）
- 位置：src/components/SetupChecklist.tsx:221-304, 339-394, 1075-1166, 1380-1437, 1530-1597，py_modules/optiscaler/autoplan.py:459-470，src/components/InstallPanel.tsx:342-357, 404-419, 697-704，src/components/Fsr4Panel.tsx:64-70, 97-141
- 现象：单屏内同一约束重复 2–3 次：REFramework/`PDPerfPlugin.dll`/Known Issues 在清单步骤、`PluginStep`（Notice + 逐字重复的 Field description）与 `PlanRequirements`（Known issues + `plan.warnings` 甚至写着 `"read them on the Setup tab"`）三重重复；未安装态 `runtimeBlocked` 顶部与底部双红框；双同标题 `"Wiki notes"` 框且两套清洗函数不一致；`Manual setup` 出现三处只读横幅（文案还相互指去对方页）；`Fsr4Panel` 启用 Lite 常规即连续堆叠 3 个 Notice（叠加只读/异常/外部源时达 4–5 个）。
- 依据：逐行对照上述组件与 `autoplan.py:459-470`（`SetupChecklist.tsx:238` 为 `plan.warnings` 唯一消费方）。
- 影响：1280×800 手柄滚动视图中重复告警占满 2–3 屏，淹没核心操作按钮并导致警告疲劳；1676 行单文件极难维护。
- 修复建议：
  1. 合并 `PluginStep` Notice 与 Field description 为单一警告项；
  2. `PlanRequirements` 仅在 `!installed`（顶部已有 1098-1101 红框）时省略重复的 `runtimeBlocked` 红框（已安装态保留），并对已被清单/Known issues 承接的 `plan.warnings` 去重（保留 `❌ not working` 等独立告警）；
  3. 合并双 `"Wiki notes"` 框并抽取共用 `stripWikiMarkup()` 替代 `plainWikiText` 与 `stripMarkdown`；
  4. 删去 `Fsr4Panel` 与 `InstallPanel` 重复的只读横幅，合并 `Fsr4Panel` 两张 Lite 说明卡片（在 `PD-07` 未改前保留「仅切预设不自动还原 DLL」约束并核对 `live-fields.tsx:2142`）；
  5. 将 `SetupChecklist.tsx` 拆分为 `PreInstallChecklist`、`InstalledChecklist`、`RecoverySection`。验证：在 `testharness/run.tsx`、`recovery-ui.tsx`、`live-fields.tsx` 验证 RE Engine + `runtimeBlocked`（未安装/已安装）+ 只读 Manual setup 均无重复告警。

#### [UI-09] `BasicPanel`（1252 行）与 `LiveOutcome`/`liveControl` 暴露过多内部协议术语，且 Upscaler 区域提示卡片堆叠重复（精简）
- 维度：UI 与交互 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`9af6499`；已剔除 `LivePanel.tsx:109` 与 `Fsr4Panel.tsx:101` 两处误报）
- 位置：src/components/BasicPanel.tsx:584, 645-654, 898-906, 938-944, 1135-1242，src/liveControl.ts:346, 391, 473, 492，src/components/LiveOutcome.tsx:16-18, 40-43，src/components/LiveStats.tsx:127, 131, 197，src/hooks/useConfig.ts:544，py_modules/optiscaler/live.py:885, 961, 967, 1415, 1573
- 现象：面向玩家的调参界面直接暴露 `"schema 7"`、`"verified session and capabilities"`、`"explicit FFX FG capability"`、`"live authorization changed"` 等协议术语；点击 `"Switch now, without restarting"` 后局部 `switchOutcome` 与顶部 `LiveOutcome` 重复报同一次结果，且 `sent === false` 时第 1202 行还会误显 `"Waiting for OptiScaler"` 与 `switchError` 并存；第 1171-1173 行含确定永假死分支；非 `compact` 模式多出一张与顶部 `LiveStats` 重叠的 `"Live control is connected"` 绿框。
- 依据：上述行号逐一核实；经用户确认（2026-11-28，Q4 方案 A）：Quick Access 窄栏瓷砖 `"Present path FPS"` 改用 `"Est. FPS"`，`LivePanel` 诊断区保留精确的 `"Present path FPS"`。
- 影响：普通玩家看不懂协议提示；窄栏 Upscaler 卡片冗长重复；`BasicPanel` 1252 行混杂底层状态机难维护。
- 修复建议：
  1. 分离玩家自然语言文案与诊断协议文案（将 `schema 7`/`capability`/`directory authorization` 转为清晰可操作提示，原始原因下沉到 `LivePanel` Diagnostics；窄栏 `LiveTiles` 用 `"Est. FPS"`，`LivePanel` 保留 `"Present path FPS"`）；
  2. 删除 `BasicPanel.tsx:1187-1208` `switchOutcome`（`sent === true` 由顶部 `LiveOutcome` 承接，`sent === false` 由 `switchError` 承接，一并消除 1202 行误显）、删除 1171-1173 死分支与 938-944 重复绿框；
  3. 抽离 `useLiveBackendSwitch` hook 承接 `BasicPanel.tsx:285-344, 507-683, 990-1071`，并同步更新 `testharness/live-fields.tsx:548, 1108, 1123, 1143, 2045, 2090` 与 `run.tsx:1307` 字面断言后回归验证。

#### [UI-10] 配置加载竞态导致每次打开运行中游戏都闪现“Settings are read-only”警告，且读配置失败被误标为“Could not save settings”
- 维度：UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`）
- 位置：src/components/QuickPanel.tsx:144-145, 214-236，src/components/NowPlaying.tsx:76-77, 150-162, 184-197，src/hooks/useConfig.ts:115, 255-263
- 现象：每次在游戏运行中打开 Quick Access（或全屏 `Now Playing`），在 `readConfig` 完成前的加载窗口（后端还会哈希 26 MB DLL）都闪现黄色 `"Settings are read-only — Upgrade the OptiScaler runtime in Setup"`；若读配置失败，错误标题硬编码为 `"Could not save settings"` 且下方仍并存只读升级提示。
- 依据：`useConfig.ts:115` 初始化 `runtimeCurrent: undefined`，渲染条件 `!runtimeCurrent` 未排除 `config.loading` 与 `config.error`；读失败也写入同一 `config.error`。
- 影响：每次正常打开都闪现错误告警，读失败时双重误导。
- 修复建议：只读提示条件改为 `!config.loading && !config.error && !runtimeCurrent`；`useConfig` 区分 `errorKind: "read" | "write"` 展示 `"Could not load settings"` vs `"Could not save settings"`。

#### [UI-11] `ManagerPage` 载荷解压失败时状态卡死或错误被吞，且 `resolveError` 选完游戏后永不清除
- 维度：UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`）
- 位置：src/components/ManagerPage.tsx:47-85, 96-115, 164-220，main.py:41-47
- 现象：首次挂载自动解压内置 OptiScaler 压缩包时，`preparePayload(false)` 返回 `{ok: false, error}` 被丢弃，异常时 `setPreparing(false)` 不在 `finally` 中导致 `"Unpacking OptiScaler…"` 永久卡死；右键快捷方式解析失败产生的红框 `resolveError` 在之后从列表打开正常游戏后仍永久粘在 `GameDetail` 顶部挤压视口。
- 依据：`ManagerPage.tsx:96-115, 164-220` 逐行核实。
- 影响：首次安装解压异常无原因无重试；解析失败红框永久占顶。
- 修复建议：新增 `payloadError` 状态、校验 `preparePayload` 返回值并在 `finally` 复位 `preparing`，失败时展示带 `"Retry"` 按钮的错误框；在 `onOpenGame`、`onBack` 与 `onShowTab` 时调用 `setResolveError(null)`。

#### [UI-12] 高风险操作缺少确认且错误处理缺失：`Reset settings`/`Restore previous install` 一键覆盖、`doReset` 无 `catch`、`LibraryBrowser` 删自定义库无异常与反馈
- 维度：UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`）
- 位置：src/components/SetupChecklist.tsx:971-989, 1580-1589, 1626-1661，src/components/LibraryBrowser.tsx:25-31, 63-68, 101-116
- 现象：`Reset settings` 紧挨 `Remove` 无二次确认且 `doReset()` 无 `catch`；`Restore previous install` 单按即覆写 DLL/INI/启动项无确认；`LibraryBrowser` 加载失败 `catch` 直接 `setLibraries([])` 误报 `"No libraries found"`，删自定义库无 `busy` 禁用、`try/catch`、`result.ok` 检查与 toast。
- 依据：逐行核实上述位置。
- 影响：手柄误触瞬间丢失全部调参或覆写游戏文件；操作异常静默无反馈。
- 修复建议：为 `Reset settings` 与 `Restore previous install` 增加 `ConfirmModal`（后者附版本/启动项摘要），为 `doReset` 补 `catch` toast；`LibraryBrowser` 增加错误态与重试按钮，删除补 `busy`、`try/catch`、`result.ok` 与 toast。

#### [UI-13] 高级模式 `ConfigTab` 中全量置顶分区（`Sharpness`）无法重置回 `auto`，且折叠区改动计数与重置范围错位
- 维度：UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`）
- 位置：src/components/ConfigTab.tsx:52-67, 108-154，src/config/tabs.ts:105-112，src/components/OptionControl.tsx:44-55, 102-126，src/components/GameDetail.tsx:245-256
- 现象：高级模式 `Image` 页修改 `Override Sharpness` 或 `Sharpness` 后无任何入口能单区恢复 `auto`（2 项全在 `FEATURED` 中致折叠区返回 `null`，且 bool/slider 无 `auto` 选项）；其余 Tab 仅改 `Main Settings` 时下方折叠区仍显示 `· N changed`（展开无改动项），点折叠区底部重置反而会把外部 `Main Settings` 一并清空。
- 依据：`ConfigTab.tsx:108-117, 140-150` 用 `countOverrides(values, all)` 统计全分区并调用 `resetSection(section)`。
- 影响：锐化微调后无法单区还原 `auto`；折叠区计数与重置范围违背所见即所得。
- 修复建议：将 `onResetSection` 改为按选项列表重置，折叠区仅统计并重置本区可见选项；为 `Main Settings` 区块按需提供 `"Reset main settings to auto"` 覆盖 `Sharpness` 等全量置顶分区。

#### [UI-14] `MonitorTab` 日志开关回调为空操作且未同步 `useConfig`，造成配置状态漂移、只读可点与轮询竞态
- 维度：UI 与交互、产品、代码 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`；合并 CD-12 MonitorTab 部分、PD-06 MonitorTab 部分）
- 位置：src/components/GameDetail.tsx:623-628，src/components/MonitorTab.tsx:33-52, 77-90, 127-135，py_modules/optiscaler/service.py:1391-1400
- 现象：在 `Logs` 页切换 `"Write OptiScaler log"`：运行态不提示重启、高级 `Overlay` 页 `LogToFile` 仍显示旧值、旧版只读 runtime 仍可点，且 3 秒轮询每次置 `setLoading(true)` 与 `setError(null)`（抹掉操作报错）且缺取消守卫。
- 依据：`GameDetail.tsx:627` 传 `onNeedsRestart={() => undefined}`；`MonitorTab.runLogging` 未冲刷队列或重载配置；`MonitorTab.tsx:33-52` 无请求序与卸载守卫。
- 影响：日志开关与配置页状态漂移、遗漏重启提示、轮询闪烁抹报错。
- 修复建议：向 `MonitorTab` 传入 `readOnly={!runtimeCurrent}`、`onBeforeMutation`，写成功后调用 `config.authoritativeReload()` 并在运行中触发 `config.markDirty()`；轮询加取消守卫、仅首次无 `report` 时置 `loading` 且不抹掉操作错误。

#### [UI-15] Steam Deck 手柄焦点与触控交互存在多处死路或不可达元素
- 维度：UI 与交互 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`）
- 位置：src/components/SetupChecklist.tsx:1357-1371, 1545-1559, 1564-1576, 1604-1616，src/components/GamesList.tsx:71-81, 159-168，src/components/LibraryBrowser.tsx:70-86，src/components/OptipatcherPanel.tsx:28-40, 75-79
- 现象：（1）`SetupChecklist` 4 处在只读 `<Notice>`（本身是 `<Focusable>`）内冗余嵌套 `<Focusable><DialogButton>`（受 `opacity: 0.9` 弱化，与同文件 189-206、1261-1280 放外部的约定不一致）；（2）`GamesList` `"Back to the first 20"` 只绑 `onActivate` 缺 `onClick` 致触屏无响应，且扫描报错无重试按钮；（3）`LibraryBrowser` 列表项全设为 `disabled`（`focusable={false}`）致长列表 D-pad 不可回滚阅读；（4）`OptipatcherPanel` 写死 `if (!status) return null` 致首次查询报错时错误卡片永不渲染。
- 依据：上述精确行号及 `Common.tsx:26, 107-109`、`SettingsTab.tsx:213, 233` 核实。
- 影响：触屏分页按钮失效、长库列表手柄无法回滚、OptiPatcher 初始化错误被静默吞掉、只读提示内按钮焦点路由不统一。
- 修复建议：将 4 处按钮移至 `<Notice>` 外独立 `PanelSectionRow`；`GamesList` 补 `onClick` 与 `"Try again"` 按钮；`LibraryBrowser` 列表改用 `<Field focusable bottomSeparator="standard">`；`OptipatcherPanel` 在 `error && !status` 时渲染错误卡片。

#### [UI-16] `OptionControl` 文本/键码校验静默丢弃输入且未校验整数与半开区间，已编写的 `keys.ts` 键名辅助未接入
- 维度：UI 与交互 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`）
- 位置：src/components/OptionControl.tsx:104-105, 141-171，src/config/keys.ts:1-23
- 现象：快捷键与无边界/半开区间数值选项（如 `FSRFG.FPTHybridSpinTime >= 0`、`OptiFG.HUDLimit >= 1`、`FSR.CameraNear/Far >= 0.0`）使用 `TextOption` 渲染：非法输入失焦静默回退无提示；`int`/`keycode` 未校验 `Number.isInteger` 允许小数直达后端致整批写入拒收；半开区间未校验 `min`/`max`；仓库已有的 `src/config/keys.ts` 键名映射 0 引用（且 `keys.ts:21` 将 `0x3A..0x40` 误映射为 ASCII 符号）。
- 依据：`OptionControl.tsx:149-159`、`schema.py:87-93` 与 `keys.ts:21` 核实。
- 影响：用户改热键摸不着头脑；输小数或越界值触发后端整批保存失败。
- 修复建议：为 `TextOption` 补 `Number.isInteger` 与 `option.min`/`option.max` 校验并在失败时给出明确格式提示；将 `keys.ts` 接入 `OptionControl` 的 `keycode` 描述展示可读键名，并修复 `keys.ts:21` 为 `(0x30..0x39) || (0x41..0x5A)`。

#### [UI-17] `SetupChecklist` 与 `LivePanel` 存在局部文案病句与边界条件遗漏
- 维度：UI 与交互 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`）
- 位置：src/components/SetupChecklist.tsx:519-521, 1185-1189, 1258-1282, 1347，src/components/LivePanel.tsx:133, 162-169, 190-213
- 现象：（1）复杂启动项无法自动合并时，`launchPreview` 设为整句 `"Manual merge required..."`，插值进 1188/1347 行产出 `"Without Manual merge required... Proton loads..."` 病句；（2）无 Wiki 计划时，1258-1282 行仍在页底渲染 `"Read Steam launch options before setup"`；（3）`LivePanel` 仅在游戏关闭态允许安装 Live 桥，成功后却提示 `"Restart the game — Close and relaunch"` 且 `restartNeeded` 不随 `targetDir`/`status.attached` 复位。
- 依据：上述精确行号核实。
- 影响：界面出现不通顺病句、无计划多余提示或与当前游戏关闭态矛盾的提示。
- 修复建议：拆分 `launchPreview` 命令与手动合并提示；将 1258-1282 行移入 `planned` 分支；`LivePanel` 改提示 `"Start the game to activate live control"` 并在 `status.attached`/`targetDir` 变更时重置 `restartNeeded`。

#### [UI-18] 导航层级、样式色值与通用 UI 辅助不统一（双层同款 `TabStrip`、硬编码色值分散、重复 `shorten()`）（精简/统一）
- 维度：UI 与交互 | 严重度：S2 | 工作量：M | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`）
- 位置：src/components/QuickPanel.tsx:43-50，src/components/GamesList.tsx:100-108，src/components/GameDetail.tsx:509-560, 759-823，src/components/Common.tsx:6-11, 61-78，src/components/Fsr4Panel.tsx:75-77, 233-236，src/components/BasicPanel.tsx:839, 1078，src/components/SetupChecklist.tsx:116-118, 139-142, 1656，src/components/InstallPanel.tsx:689-692
- 现象：Quick Access 切到 `Games` 时上下紧贴两排完全同款 `TabStrip`（第二排 3 按钮在 ~282px 宽下每项仅 ~91px 易截断）；`src/components/` 散落 35+ 处硬编码 hex 色值，同一语义色存在 3–4 种变体；`shorten(path, keep = 3)` 在 3 个组件逐字复制 3 份。
- 依据：逐文件对照（已排除 `TabStrip` vs `@decky/ui Tabs` 的合理框架限制差异）。
- 影响：窄栏导航层级混淆；主题色与通用辅助维护分散。
- 修复建议：为 `TabStrip` 增加 `variant?: "tabs" | "filter"` 拉开视觉层级；在 `Common.tsx` 收敛语义色表、`Pill tone`（保留背景/边框/文字明度层次）与共享 `shortenPath()`；联动 `UI-04` 消除 `GameDetail` 手写横幅。

---

### 4.3 代码实现

#### [CD-01] `LibraryContextMenu` 嵌套原型补丁无去重且插件卸载时泄漏，且闭包捕获了过时的 `appid`
- 维度：代码、UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`9af6499`）
- 位置：src/libraryContextMenu.tsx:93-106, 140-233
- 现象：`inner` 回调每次触发都会对 `ret.type.prototype.render`（167 行）和 `shouldComponentUpdate`（180 行）再次调用 `afterPatch` 且不保存句柄、不去重；`onDismount`（221-232 行）从未卸载这两个原型补丁；闭包永久捕获首次触发时的 `appid` 作为 `resolveAppid` 的 `fallback`。
- 依据：`src/libraryContextMenu.tsx:140-233` 逐行核实。
- 影响：反复右键游戏菜单或插件热重载导致包装函数堆积与全局原型泄漏；`props.appid` 缺失时可能误跳转至首次打开的游戏。
- 修复建议：按原型去重并保存 `renderPatch`/`scuPatch` 句柄，在清理函数中统一 `unpatch()`；改用共享可变 ref 记录当前外层 `appid` 并在菜单关闭后清空。

#### [CD-03] 单个游戏的损坏 manifest、launch record 或 restore point 会导致整个游戏列表或详情页崩溃（缺乏故障隔离）
- 维度：代码 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`2eaa21b`, `5349e4c`）
- 位置：py_modules/optiscaler/service.py:284-295, 321-331, 353-379, 1000，py_modules/optiscaler/installer.py:414-426, 1260-1279, 1386, 1411, 1743，py_modules/optiscaler/restorepoint.py:322-379
- 现象：`read_manifest()`、`read_launch_record()` 与 `restorepoint._load()` 遇损坏 JSON 或非法文件抛出 `ValueError`，但 `installer.detect()`、`installer.runtime_current()`（1743 行）、`service.list_all_games()`、`service.get_game()`（含 375 行 `runtime_current` 与 379 行 `restorepoint.info`）及 `service.read_config()`（1000 行）均未做单游戏异常隔离。
- 依据：上述调用链逐行核实，任一游戏元数据损坏即中止整次 `list_all_games` RPC 或导致详情页无法打开（连排障/卸载界面都进不去）。
- 影响：掌机断电造成单文件损坏即拖垮全部游戏列表。
- 修复建议：在只读探测路径（`detect`、`list_all_games`、`get_game` 含 `runtime_current`/`restorepoint.info`、`read_config`）按单游戏捕获 `ValueError` 并返回可读诊断字段供 UI 提示，同时所有写操作继续严格拒绝；补充损坏元数据回归单测。

#### [CD-04] `live.status()` 每次轮询对 26 MB 代理 DLL 和 Live ASI 执行 15 次无缓存 SHA-256，游玩期间每 4 秒重复执行
- 维度：代码 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`2eaa21b`, `5349e4c`）
- 位置：src/hooks/useLiveStatus.ts:6, 58-63，py_modules/optiscaler/live.py:178-183, 201-294, 384-395, 540-605, 748-776，py_modules/optiscaler/installer.py:922-979, 1739-1764, 2031，py_modules/optiscaler/service.py:1073, 1083, 1158, 1165
- 现象：游玩期间前端每 4 秒轮询 `get_live_status`，单次 `live.status()` 执行 15 次无缓存 SHA-256（26.05 MB 代理 DLL ×1、`decky_optiscaler_live.asi` ×7、`live-profile.json` ×3、两次 `_preflight_live_control` ×4）+ 最多 400 KB 日志读；每次配置写入/重置还连续两次调用 `_config_preflight_error` 重复哈希 26 MB DLL。
- 依据：临时目录只读 Python 探针复验单次调用确为 15 次无缓存哈希（>27 MB 读取）；对比 `payload.py`、`fsr4build.py`、`restorepoint.py` 已采用 `(st_dev, st_ino, st_size, st_mtime_ns)` 缓存。
- 影响：Steam Deck 游玩期间持续产生约 6.7 MB/s 后台磁盘读与 CPU 哈希开销，增加帧时间抖动与功耗。
- 修复建议：抽取共享带 stat 指纹 LRU 缓存的 `sha256_file`；消除 `live.py:579, 588` 与 `service.py:1073, 1083, 1158, 1165` 重复预检；对 `OptiScaler.log` 检测按 stat 缓存。

#### [CD-05] 全局 `_mutation_lock` 在 15 秒 Live ACK 轮询期间全程占用，且 `fsr4_build_cache()` 在事件循环线程同步执行 13 MB 哈希与复制
- 维度：代码 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`）
- 位置：py_modules/optiscaler/service.py:50, 457-473, 500, 763, 1115-1148, 1357-1366，py_modules/optiscaler/live.py:1151-1162, 1208-1298, 1361-1368
- 现象：（1）`write_config` 与 `switch_upscaler` 在持有服务级单一全局 `_mutation_lock` 期间调用 `live.apply_changes` / `switch_backend`，后者在 `_await_ack()` 中同步睡眠轮询最长 15s（上限 120s），阻塞整个插件所有写 RPC；（2）`set_fsr4_build`（500 行）先在 asyncio 事件循环主线程同步调用 `self.fsr4_build_cache()` 哈希并复制 12.4 MiB（~13 MB）压缩包再传入 `self._run(...)`。
- 依据：上述行号逐一核实（`live.py:1151-1162` 的 `_target_lock` 不覆盖 `uninstall`/`rollback`/`install_live`）。
- 影响：游戏加载/卡顿时改参全局阻塞所有写操作长达 15s；切 FSR4 阻塞整个事件循环致只读 RPC 停摆。
- 修复建议：将 `_mutation_lock` 拆分为按规范化目标目录粒度的 `asyncio.Lock`（全局设置操作独立锁），优于提前释放全局锁；将 `self.fsr4_build_cache()` 移入 `self._run(...)` 工作线程内部。

#### [CD-06] 安全类，详情见私下渠道
- 维度：代码 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`, `39a9973`；安全类，公开仓库占位；细节与已确认修复方案见本地 `.audit/2026-11-28/security.md`）

#### [CD-07] 手动刷新 Wiki 列表在网络失败时误弹“Compatibility list downloaded”成功提示
- 维度：代码、UI 与交互 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`5349e4c`, `9af6499`, `373f90d`）
- 位置：src/components/SettingsTab.tsx:89-96，src/components/SetupChecklist.tsx:762-769，py_modules/optiscaler/service.py:617-619，py_modules/optiscaler/wiki.py:701-705
- 现象：离线或所有源站/镜像失败时，`wiki.load_entries(force=True)` 回退到内置/缓存数百条记录并在 `meta.error` 记录错误，但前端两处仅判 `if (result.count > 0)`，仍误弹 `"Compatibility list downloaded"`。
- 依据：`SettingsTab.tsx:92`、`SetupChecklist.tsx:765`、`wiki.py:701-705`。
- 影响：离线或代理失效时向用户发出虚假刷新成功提示。
- 修复建议：前端优先检查 `result.meta?.error`（或后端增加 `ok: not bool(meta.get("error"))`），有错时提示刷新失败并继续使用缓存列表，补充 harness 断言。

#### [CD-08] 后端核心模块过度膨胀且存在跨模块循环懒导入、私有符号耦合与多处重复实现（精简）
- 维度：代码 | 严重度：S1 | 工作量：L | 置信度：高 | 状态：已修复（`2eaa21b`, `5349e4c`）
- 位置：py_modules/optiscaler/installer.py:1-3140，py_modules/optiscaler/live.py:1-1606，py_modules/optiscaler/service.py:1-1419，py_modules/optiscaler/restorepoint.py:1-766，py_modules/optiscaler/payload.py:142-152, 232-240，py_modules/optiscaler/fsr4build.py:58-72，py_modules/optiscaler/steam.py:107-150
- 现象：`installer.py`（3140 行，`install` 351 行/CC=123）、`live.py`（1606 行，`status` CC=78）、`service.py`（1419 行）职责过重；`live`/`restorepoint` 含 14 处函数内懒导入 `installer` 并跨模块访问 10+ 个下划线私有符号；存在 4–5 处 SHA-256 实现、3 套独立哈希缓存、2 份相对路径校验、2 份相同 `userdata` 遍历、`apply_auto_settings` 双重事务嵌套及 `list_all_games` 双重扫描。
- 依据：AST 统计与跨文件引用逐项核实。
- 影响：底层路径安全/哈希规则需同步 3–4 处（直接诱发 `CD-04`），大游戏库扫描双倍开销，维护与演进成本高。
- 修复建议：分 2–3 个增量步骤拆分：（1）抽无业务依赖底层 `fsutil.py` 统一安全路径、原子写入与带 stat 缓存 `sha256_file`；（2）拆出 `transaction.py` 与 `manifest.py` 切断循环懒导入与私有符号耦合，并分离 `service.install` 的 `upgrade_only` 编排；（3）合并 `steam.py` `userdata` 遍历、`service.py` 事务封装并消除 `list_all_games` 双重扫描。保持事务崩溃恢复与对外 RPC 契约不变，每步跑全量 Python 套件验证。

#### [CD-09] 前端巨型组件与钩子耦合过重：`BasicPanel` 绕过 `useConfig` 直读未订阅全局状态，`InstallPanel` 重复调 `useAutoPlan`（精简）
- 维度：代码 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`9af6499`, `373f90d`）
- 位置：src/components/BasicPanel.tsx:40-41, 537-548, 610-617, 1026-1042，src/hooks/useConfig.ts:573-576, 674-678，src/config/writeRecord.ts:106-136，src/components/InstallPanel.tsx:121-126，src/components/GameDetail.tsx:316, 608-621
- 现象：`BasicPanel` 直接导入并在渲染期读取未订阅的 `getTargetLiveRecord`/`getTargetConfigQueue`（`writeRecord.ts` 无订阅机制），且 live record 新鲜度判断在 `BasicPanel` 与 `useConfig` 重复 5 处；`InstallPanel` 重复调用 `useAutoPlan`，而其唯一父组件 `GameDetail` 已持有同一状态未下传。
- 依据：上述行号逐一核实。
- 影响：队列状态变化时 `BasicPanel` 视图可能滞后；打开 `Manual setup` 重复发起 `getAutoPlan` RPC。
- 修复建议：由 `useConfig` 派生并下传只读持久化状态，收敛 5 处新鲜度判断为 `config/liveRecord.ts` 单一纯函数；`GameDetail` 将 `autoPlan` 下传给 `InstallPanel`（独立 harness 保留可选 prop 兜底）。

#### [CD-10] 安全类，详情见私下渠道
- 维度：代码 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`2eaa21b`, `39a9973`；安全类，公开仓库占位；细节见本地 `.audit/2026-11-28/security.md`）

#### [CD-11] `gameprofiles.py` 对 PBZ 运行时版本的检查硬编码为 `== "0.9.5"` 而非 `>= 0.9.5`
- 维度：代码 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`2eaa21b`）
- 位置：py_modules/optiscaler/gameprofiles.py:51, 72-75
- 现象：文案声明 `"Requires OptiScaler 0.9.5+"`，但代码写死 `supported = OPTISCALER_VERSION == "0.9.5"`。
- 依据：`py_modules/optiscaler/gameprofiles.py:72-75`。
- 影响：后续升级内置 OptiScaler 至 `0.9.5.1`/`0.9.6` 将直接阻断 PBZ 自动配置。
- 修复建议：改为语义版本比较（`>= (0, 9, 5)` 且排除预发布版）并补充 `0.9.5-pre5`/`0.9.5`/`0.9.6` 单测。

#### [CD-12] `SetupChecklist` 监控异步加载缺少取消守卫且卸载后未清空旧 `report`
- 维度：代码 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`373f90d`）
- 位置：src/components/SetupChecklist.tsx:493-502
- 现象：`getMonitor(detail.install.path)` 异步副作用缺少取消标志，且 `!installed` 时直接返回未清空旧 `report`。
- 依据：`src/components/SetupChecklist.tsx:493-502`（对比上方 `465-487` 已用 `launchRequest` 守卫）。
- 影响：快速切目标或卸载后残留旧日志诊断状态。
- 修复建议：补 `cancelled` 守卫并在 `!installed` 时调用 `setReport(null)`。

#### [CD-13] PBZ 识别、RDNA2 APU 判定、社区 FSR 4 预设键表与 FFX 回退标签在前后端多处各自维护，且已出现规则漂移（精简）
- 维度：代码 | 严重度：S2 | 工作量：M | 置信度：高 | 状态：已修复（`2eaa21b`, `5349e4c`, `9af6499`, `373f90d`）
- 位置：py_modules/optiscaler/gameprofiles.py:14-17，src/gameTarget.ts:24-26，src/components/SetupChecklist.tsx:215-219，py_modules/optiscaler/sysinfo.py:17-44, 150-157，src/config/basic.ts:88, 111-121, 309-314，py_modules/optiscaler/constants.py:238，py_modules/optiscaler/installer.py:1787-1792，src/config/labels.ts:52-56, 85，src/components/BasicPanel.tsx:482
- 现象：4 组核心业务规则在 Python 与 TypeScript 各自维护且已漂移：PBZ 标点标题在前端 3 处规则不一；前端 `isRdna2Apu()` 忽略后端 `gpu.gfx` 仅用字符串正则；社区 FSR4 构建 ID 与 7 键表双端硬编码；`labels.ts` 残留 `"0": "FSR 4.0.2"` 导致高级模式展示过时标签。
- 依据：上述文件逐行核实。
- 影响：升级运行时或新增设备/游戏规则易遗漏且已出现前后端判定不一致。
- 修复建议：确立后端为单一事实来源，由 `sysinfo`/`get_game`/元数据接口下发 `is_rdna2_apu`、`is_pbz`、预设元数据与当前 FFX 版本标签，去除前端重复实现，跑全量 harness 与 `selftest.py` 验证。

#### [CD-14] 存在无生产调用方的生成文件（随 zip 分发）、未受保护的死函数及废弃前后端 RPC/导出（精简）
- 维度：代码、产品 | 严重度：S2 | 工作量：M | 置信度：高 | 状态：已修复（`2eaa21b`, `5349e4c`, `9af6499`, `f874e94`；合并 PD-11，已剔除 `set_game_target`/`get_reframework_status` 及内部方法 `service.get_recommendation`）
- 位置：py_modules/optiscaler/live_fields.json，scripts/generate_asi_layout.py:25, 382，scripts/package.py:21，asi/generated/config_mirror.h:313-614，py_modules/optiscaler/live.py:296-322，src/config/tabs.ts:115，src/liveControl.ts:115，src/libraryContextMenu.tsx:38，src/api.ts:26, 49, 119，main.py:59, 66, 104, 146-148，py_modules/optiscaler/service.py:244-297, 752-796，py_modules/optiscaler/settings.py:14-15, 150, 169，py_modules/optiscaler/restorepoint.py:224, 230
- 现象：（1）30 KB `live_fields.json` 随发布 zip 分发但运行时 0 读取，`config_mirror.h` 中 ~300 行 `OPTI_CONFIG_FIELDS` 零引用；（2）`live.install_asi()`（0 引用）与 `live.install_plugin_asi()`（仅 1 单测，绕过 manifest/backup/preflight）；（3）死导出 `QUICK_KEYS`、`liveContextForAction`、`menuPatchState`、`BrowseResult`/`listGames`/`getRecommendation`；（4）无前端调用方的旧 RPC `browse`、`list_games`、`get_recommendation`（外层 RPC）、`setup_deck_experiment` 及 `expanded_libraries`/`last_library` 键。
- 依据：全仓引用排除间接调用核实；经用户确认（2026-11-28，Q6 方案 A）：移除 `setup_deck_experiment` RPC 及写路径，由 `set_fsr4_build` 承接。
- 影响：扩大后端接口与未受保护函数表面、打包携带无用 30 KB 文件，且 `verify_package.py:56` 仍在测已退役的 `setup_deck_experiment` 而非真实生产路径。
- 修复建议：删除上述确认死代码/死 RPC（**保留** `service.py:587` 的内部方法 `get_recommendation` 供 `get_auto_plan` 使用）；停止将 `live_fields.json` 输出到 `py_modules/`（先将 `selftest.py:2217` 成员名校验迁移至 `asi/generated/` 或 `generate_asi_layout.py`）；`restorepoint.py` 将 `experiment` 改为向后兼容可选字段，更新 `verify_package.py` 与 `test_recovery.py` 改为验证 `set_fsr4_build` + `write_config`，全量回归验证。

#### [CD-15] `README.md` 构建验证步骤遗漏 `generate_asi_layout.py` 与生成物一致性检查
- 维度：代码 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`f874e94`）
- 位置：README.md:33-56，.github/workflows/build.yml:39-48
- 现象：`README.md` 本地验证清单仅列 `generate_schema.py`，遗漏了 CI 强制执行的 `generate_asi_layout.py` 与 `git diff --exit-code` 生成物漂移检查。
- 依据：对照 `README.md:33-54` 与 `.github/workflows/build.yml:39-48`。
- 影响：按 README 本地验证通过但提交后可能在 CI 漂移检查失败。
- 修复建议：在 `README.md` 补齐 `python3 scripts/generate_asi_layout.py` 与生成物 `git diff --exit-code` 步骤。

#### [CD-17] `IniFile` 与 `live.load_enabled()` 未使用 `utf-8-sig` 读取 `OptiScaler.ini`，带 UTF-8 BOM 且首行为 `[Section]` 时丢首节并写重复节
- 维度：代码 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`2eaa21b`）
- 位置：py_modules/optiscaler/inifile.py:11, 29, 34-108，py_modules/optiscaler/live.py:362-381，py_modules/optiscaler/installer.py:2091-2110
- 现象：当用户保留/手改的 `OptiScaler.ini` 带 UTF-8 BOM（`\xef\xbb\xbf`）且首行无注释直接为 `[Section]`（如 `\ufeff[Plugins]`）时，`IniFile` 丢弃首节、`set()` 写盘在末尾追加重复节、`live.load_enabled()` 误判 `False`；若首节为 `[Plugins]`/`[Libraries]` 且写入受保护路径键，后续 `installer._simple_ini_values()`（使用 `utf-8-sig`）直接抛出 `ValueError: repeats a load-path setting`。（注：默认首行为注释 `; ---` 的模板不受影响。）
- 依据：只读 Python 探针完整复现两类场景，对照 `installer.py:2093` 已用 `utf-8-sig`。
- 影响：特定带 BOM 的自定义/Windows 编辑 INI 在 UI 丢失首节、写坏文件或触发保存报错。
- 修复建议：将 `inifile.py:29` 与 `live.py:367` 读取编码统一改为 `encoding="utf-8-sig", errors="replace"`，写盘保持无 BOM `encoding="utf-8"`（`CSimpleIniA` 与全仓解析器原生兼容无 BOM，代价仅是编辑后去掉原 BOM），并补充 UTF-8 BOM 首节回归单测。

#### [CD-16] `asi/live.cpp` 与 `asi/directory.h` 使用固定 `MAX_PATH` 缓冲区且启动校验漏检 `.status.tmp` 长度
- 维度：代码 | 严重度：S3 | 工作量：S | 置信度：高 | 状态：已修复（`b1a4cd2`, `7d8be8c`）
- 位置：asi/directory.h:8, 55-66，asi/live.cpp:619-629, 665-670, 710-720
- 现象：`OwnControlDirectory()` 校验 `.status`（28 字符）拼接后 `< 260`，未校验 `WriteStatus()` 使用的 `.status.tmp`（32 字符）；当含 `\\?\` 前缀的规范化目录长为 226–229 字符时，启动通过但状态文件静默停写。
- 依据：`asi/directory.h:59-64`、`asi/live.cpp:620, 665` 精确长度核算。
- 影响：极深 SD 卡/自定义路径下 Live 桥无状态输出且缺诊断原因。
- 修复建议：扩大缓冲区至 1024 并在启动校验中包含 `.status.tmp`。

---

### 4.4 测试

#### [TS-01] `testharness/run.tsx` 靠 `console.log` 正则抓取结果导致回归断言静默失效，且包含仅校验 mock 自身的假断言
- 维度：测试 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`ef3e915`）
- 位置：testharness/run.tsx:65-71, 109-131, 337-347, 426-428, 2106-2107，testharness/all-options.tsx:13-18，testharness/live-fields.tsx:323-324, 2152，testharness/auto-upgrade.tsx:10-17，.github/workflows/build.yml:74-86
- 现象：（1）`run.tsx:339` 正则要求行尾为 `:(true|false)$`，导致第 2106 行带 `(${asked - afterFirst} reloads in 9s)` 尾缀的防无限重载断言即使为 `false` 也不计入失败、进程仍退出 `0`；（2）`run.tsx:426-428` 断言仅检验局部常量 `runLiveKeys` 与 mock 自身过滤写入的 `runLiveStatus.accepted_keys`，与生产代码完全无关；（3）4 个 React harness 仅拦截 `console.error` 未拦截 `console.warn` 且静默过滤 `"not wrapped in act"` 警告。
- 依据：静态正则与常量流向完全确证，配合基线 `12-harness-run.log:49-81, 294` 与 `13-harness-all-options.log:9-29`。（注：本次因后期 `node_modules` 不可用未保留有效动态变异日志，静态证据已充分确证。）
- 影响：高风险回归（无限 2s 重载、FG 启动项误报实时生效）可绕过 CI 静默合入。
- 修复建议：用显式 `check(label, cond, detail?)` + 非 0 退出码取代 `console.log` 正则劫持并精简 CI `grep`；重写 426-428 行为真实 DOM/RPC 断言；4 个 harness 补齐 `console.warn` 捕获与 `act()` 包裹。

#### [TS-02] `scripts/test_recovery.py` 存在 2 处路径未 `.resolve()` 导致的不可移植故障注入失败，且 2 处大小写别名用例缺少文件系统大小写敏感守卫
- 维度：测试 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`f874e94`）
- 位置：scripts/test_recovery.py:203-228, 246-260, 1003-1055
- 现象：基线 `test_recovery.py`（101 用例）在 macOS 报 3 FAIL / 1 ERROR：（1）2 条崩溃注入用例子进程内未对 `target` 调用 `.resolve()`，在 `/var -> /private/var` 符号链接 `$TMPDIR` 下路径比较恒为 `False`，`os._exit(86/87)` 不触发致退出码为 `0`；（2）2 条大小写别名用例在大小写不敏感 APFS 上缺少运行时探测与 `skipUnless`。
- 依据：`baseline/08-test-recovery.log:310-358`；`TMPDIR=/private/tmp` 聚焦运行前 2 条 `2/2 OK (0.79s)`；`package.json:56-59` 声明支持 `darwin`。
- 影响：macOS 或符号链接 `$TMPDIR` 下恢复测试套必红，干扰真实回归排查。
- 修复建议：在 203/214/246/250 行统一使用 `.resolve()`；为 1003/1042 行补充临时目录大小写敏感探测并加 `@unittest.skipUnless`。

#### [TS-03] `scripts/selftest.py` 依赖实时外网 GitHub Wiki 且离线跳过守卫失效
- 维度：测试 | 严重度：S1 | 工作量：S | 置信度：高 | 状态：已修复（`f874e94`）
- 位置：scripts/selftest.py:158-183, 390-416
- 现象：因 `OptiScalerService` 默认加载内置 `compat-list.json` 种子，离线时 `list_meta["error"]` 为 `None`、`matched` 为 `True`，导致第 160 行离线跳过守卫恒为假，强制等待真实 GitHub Wiki 下载 `Cyberpunk-2077.asciidoc` 并硬断言下载完成；390-416 行同样在 mock 前触发后台外网刷新。
- 依据：`scripts/selftest.py:158-183`、`service.py:45-48` 与基线 `11-selftest.log:28-31`。
- 影响：离线、网络受限、GitHub 限流或上游 Wiki 词条变更将令 CI 必跑入口 `selftest.py` 失败。
- 修复建议：在 `selftest.py` 前置统一 mock `wiki._http_get` 返回固定 `Cyberpunk-2077` AsciiDoc fixture，实现全程离线确定性通过。

#### [TS-04] `testharness/` 被排除在 TypeScript 类型检查之外，导致 19 处无效 `settle(ms)` 传参、错误 RPC mock 键名与缺失必选 Props 长期潜伏
- 维度：测试 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`f874e94`, `ef3e915`）
- 位置：tsconfig.json:19，testharness/run.tsx:37-38, 349-355, 700, 1460, 1755，testharness/auto-upgrade.tsx:241，testharness/all-options.tsx:63，testharness/mock-decky-api.ts:5-12
- 现象：`tsconfig.json` 仅包含 `src`，导致 19 处调用无参 `settle(80/100)` 被静默忽略、`auto-upgrade.tsx:241` 拼错 RPC 键 `get_wiki_status`（应为 `wiki_status`）、`run.tsx:1755` 渲染 `<InstallPanel>` 漏传必选 `running`、重复键 `directory_generation`（esbuild 警告）、缺 `get_optipatcher_status` 致 `OptipatcherPanel` 静默返回 `null`、`mock-decky-api.ts` 对未注册 RPC 静默返回 `undefined`。
- 依据：`tsconfig.json:19`、基线 `12-harness-run.log:1-11, 316` 与全文件精确扫描。
- 影响：生产 Props/RPC 变更无编译期告警，mock 拼错静默跳过真实组件测试。
- 修复建议：新增 `tsconfig.test.json` 纳入 `tsc --noEmit`；修复上述拼错/缺参/fixture；`mock-decky-api.ts` 对未注册 RPC 抛错。

#### [TS-05] `mock-decky-ui.tsx` 对 `Tabs`、`SliderField`、`TextField`、`ConfirmModal` 过度简化，导致核心控件交互与页签切换未被验证
- 维度：测试 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`f874e94`, `ef3e915`）
- 位置：testharness/mock-decky-ui.tsx:87-88, 115-137，testharness/all-options.tsx:58-83，testharness/recovery-ui.tsx:112-122，src/components/OptionControl.tsx:102-171，src/components/ManagerPage.tsx:185-219，src/components/RemovePrompt.tsx:45-95，src/components/InstallPanel.tsx:50-91
- 现象：`Tabs` 忽略 `activeTab`/`onShowTab` 一次渲染全页；`SliderField`/`TextField` 无输入/失焦事件致 `all-options.tsx` 仅数 289 节点从未测 `OptionControl` 校验与回退；`ConfirmModal` 未绑 `onOK`/`onCancel`，`RemovePrompt` 与 `LaunchOptionsPrompt` 确认/勾选交互链未验证。
- 依据：上述文件与基线 `13-harness-all-options.log:7, 19` 核实。
- 影响：高级设置校验、弹窗勾选状态传递与顶层页签切换回归无法被现有 harness 检出。
- 修复建议：增强 `mock-decky-ui.tsx` 中这 4 个控件并补全 `all-options.tsx`、`recovery-ui.tsx` 与 `run.tsx` 真实交互断言。

#### [TS-06] 多条前端核心用户交互与错误态仅有只读渲染或完全零测试
- 维度：测试 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`ef3e915`）
- 位置：src/components/LibraryBrowser.tsx:37-115，src/components/WikiSearch.tsx:22-90，src/components/OptipatcherPanel.tsx:42-73，src/components/Fsr4Panel.tsx:143-228，src/components/MonitorTab.tsx:77-105，src/components/SettingsTab.tsx:76-112，src/components/GamesList.tsx:145-168，src/hooks/useRunningGame.ts:44-168
- 现象：自定义库增删、Wiki 手动搜索固定、FSR4 官方恢复/导入、OptiPatcher 开关、日志开关与清空、`SettingsTab` 偏好/刷新 Wiki、`GamesList` 分页/Recent 筛选及 `useRunningGame` 生命周期在 UI harness 中均为 0 点击覆盖。
- 依据：全量 48 个前端 RPC 覆盖矩阵与基线 `12-harness-run.log:315-316`（本次审出的 `UI-12`/`UI-14`/`UI-15`/`CD-07` 正落于此）。
- 影响：大量关键 UI 按钮与错误态缺乏自动化保护。
- 修复建议：新增独立 `testharness/ui-flows.tsx`（避免继续膨胀 2200 行的 `run.tsx`）补齐上述组件交互、错误态与 `useRunningGame` 单测。

#### [TS-07] 后端核心硬件识别 `sysinfo.py` 零测试，高频服务入口与 `main.py` 41/46 公开 RPC 转发缺少测试保护
- 维度：测试 | 严重度：S1 | 工作量：M | 置信度：高 | 状态：已修复（`f874e94`）
- 位置：py_modules/optiscaler/sysinfo.py:1-157，py_modules/optiscaler/service.py:240, 299-338, 411-435, 581-585, 1150-1190, 1381-1395，main.py:38-217，scripts/test_live_rpc.py:37-235
- 现象：`sysinfo.py` 0 单测；`list_all_games`、`find_running_game`、`set_game_target`、`remove_custom_library`、`set_logging`、`prepare_payload` 及 `reset_config`/`clear_log` 成功路径 0 测试；`main.py` 46 个公开 RPC 中 41 个无转发契约验证。
- 依据：全仓模块与 RPC 覆盖矩阵精确统计核实。
- 影响：GPU 探测错误或前后端 RPC 签名漂移无法离线提前发现。
- 修复建议：新增 `sysinfo.py` 模拟 sysfs/KFD 单测、补齐核心服务入口集成测试及 `src/api.ts` ↔ `main.py` ↔ `service.py` 反射契约测试。

#### [TS-08] 多套核心测试存在大量真实墙钟等待与重复 84 MB 解压，拖慢基线总耗时至 4 分钟以上
- 维度：测试 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`f874e94`, `ef3e915`）
- 位置：scripts/test_fsr4.py:149-159，testharness/live-fields.tsx:347-353，testharness/run.tsx:1936-2129，scripts/selftest.py:72, 80, 1753, 1784
- 现象：基线 18 项带计时步骤总耗时 **267.13s**，其中 4 个套件合计占 **185.65s（69.5%）**：`test_fsr4.py`（64.83s，重复解压 84 MB 7z ×10）、`live-fields.tsx`（63.14s，含 22 处 `settle(200)` = 35.2s / 全部 67 处 `settle()` 43.0s 名义睡眠）、`run.tsx`（34.65s，含 28.0s 真实 `setTimeout`）、`selftest.py`（23.03s，重复解压 ×3 + 写 140 MiB 零字节）。
- 依据：基线实测耗时与代码统计核实。
- 影响：拉长本地与 CI 反馈周期，真实计时器在负载波动时易引入偶发竞态。
- 修复建议：`test_fsr4.py` 将只读解压提至 `setUpClass()`、`selftest.py` 复用解压并用稀疏文件；UI harness 改用可控虚拟定时器推进时钟。

#### [TS-09] UI Harness 固定输出 `testharness/.bundle.mjs` 阻碍并发执行，且 `selftest.py` 中 `check_live_bridge_contract` 与专项测试多处重复（精简）
- 维度：测试 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`f874e94`）
- 位置：testharness/build-and-run.mjs:27-28, 37，scripts/selftest.py:2193-2237，scripts/live_metadata.py:48-56，scripts/test_live.py:1039-1050，scripts/test_recovery.py:1928-1958
- 现象：`build-and-run.mjs` 固定写仓库内 `testharness/.bundle.mjs` 且不清理，阻碍 7 套 harness 并行；`selftest.py:check_live_bridge_contract` 中部分断言与 `live_metadata.py --check`、`test_live.py:1039`、`test_recovery.py:1928` 重叠。
- 依据：逐文件核实；经质证探针验证，因 `build-and-run.mjs:28` 将 `react` 等标为 `external`，临时 bundle 不可迁至 `os.tmpdir()`（会报 `ERR_MODULE_NOT_FOUND`）；且 `test_live.py:1039` 仅测了 3/14 个键的 `.member` 映射、`selftest.py:2202-2204` 无其他测试承接。
- 影响：阻碍前端 harness 并行运行并残留产物；live 协议变更需多处维护测试。
- 修复建议：将临时 bundle 改为写入 `testharness/.bundle-<pid>-<uuid>.mjs`（`.gitignore` 扩为 `.bundle*.mjs`）并在 `try/finally` 删除；先将完整 14 键 `key -> member` 映射迁入 `test_live.py:1039`、保留 `selftest.py:2202-2204` 与 `2221-2227`，再删除与 `live_metadata.py --check`（2205）和 `test_recovery.py`（2228-2236）重叠的段落。验证：并发运行多套 harness 无残留，全量 Python 测试通过。

#### [TS-10] `inifile.py`、`monitor.py` 与 `payload.py` 缺少边界值与异常回退路径的单元测试
- 维度：测试 | 严重度：S2 | 工作量：S | 置信度：高 | 状态：已修复（`f874e94`）
- 位置：py_modules/optiscaler/inifile.py:11, 25-108，py_modules/optiscaler/monitor.py:16-195，py_modules/optiscaler/payload.py:252-399
- 现象：`inifile.py` 缺 UTF-8 BOM/CRLF/重复键单测；`monitor.py` 仅 6 行日志冒烟，缺 >512 KB 截断、3 条故障 `HINTS` 与其余正则测试；`payload.py` 缺解压器回退链、SHA-256 校验失败与 `_commit_staged` 回滚单测。
- 依据：全仓测试检索核实。
- 影响：边界文件格式或解压异常缺乏单测回归保护。
- 修复建议：补充离线单元测试覆盖上述 3 个模块的边界与异常回退路径。

---

## 五、需要决策的事项

无（全部 6 项集中确认问题均已获用户明确答复并融入正文修复建议，详见附录 A）。

---

## 六、审查范围与局限

- **已覆盖**：
  - 前端 `src/` 全量 46 个手写 TS/React 文件（含全部 23 个页面与组件、4 个 hooks、状态/启动项/实时控制/配置映射模块）；
  - 后端 `main.py` 及 `py_modules/optiscaler/` 全量 18 个手写 Python 模块；
  - 原生桥 `asi/live.cpp`、`asi/directory.h`、`asi/identity.h`、`asi/msvc_abi.h`、`asi/build.sh` 与 `asi/tests/live_tests.cpp`（静态阅读）；
  - 全部测试与脚本（`scripts/`、`testharness/`、`.github/workflows/build.yml`）及全部用户/工程文档（`README.md`、`CHANGELOG.md`、`docs/*.md`、`plugin.json`、`package.json`）；
  - 跨维度精简核对已覆盖全部 6 条核心用户路径。
- **未覆盖**：
  - 第三方参考源码 `asi/optiscaler_ref/` 及自动生成文件（`src/config/generatedSchema.ts`、`py_modules/optiscaler/schema_generated.py`、`asi/generated/`）的手写代码风格与复杂度；
  - Windows 原生 C++ 测试编译与运行（需 Windows + Zig 0.15.2，仅静态阅读）。
- **局限**：
  1. **无真实 SteamOS / Steam Deck Gaming Mode 运行环境**：本机为 macOS，UI 审查基于全量静态源码阅读 + React/jsdom harness，未在真实 CEF 310px Quick Access 窄栏、1280×800 全屏、真实 Steam 手柄 `GamepadNavTree` 焦点树及 Proton/Wine 游戏进程下实机验证。
  2. **工具链与文件系统差异**：本机 `pnpm 11.5.2` 与 CI 声明 `pnpm 10` 版本不一致，导致 `pnpm build` 触发 `ERR_PNPM_IGNORED_BUILDS`（直接运行 `npx rollup -c` 通过）；本机 macOS APFS 为大小写不敏感文件系统，无法真实验证 2 条依赖同目录双大小写别名的 `test_recovery.py` 用例。
  3. **无内置代码覆盖率工具**：仓库未配置前端/Python 覆盖率采集，测试覆盖以 RPC/模块/行为静态对照结合实跑基线评估。
- **待查线索**（证据不足暂不列为问题，建议后续留意）：
  1. **`DropdownItem` 改值重挂载的真实手柄焦点表现**（`BasicPanel.tsx:225`、`OptionControl.tsx:74`）：使用 `key={shown}`/`key={selected}` 强制重挂载绕过 `@decky/ui` 刷新缺陷，需在真机 Steam Deck 验证选完下拉项后焦点是否跳回页首。
  2. **外置 exFAT/NTFS SD 卡大小写不敏感分区上的事务行为**（`installer.py`）：在 macOS APFS 上触发的 2 条 casefold 用例提示外置大小写不敏感分区值得在 SteamOS 实机专项验证。
  3. **`package.json` 中 `react: ^18.3.1` 与 `@types/react: 19.1.1` 大版本错配**：当前 `tsc --noEmit` 通过，但后续新增组件时可能引入 `useRef`/JSX 类型差异。
  4. **`scripts/assemble_runtime.py` 使用入口不明确**：未在 README 或 CI 中引用，疑似维护者更新上游 OptiScaler 运行时的一次性工具脚本。

---

## 附录

### A. 内部评审记录

- **质证轮数**：2 轮（第 1 轮 4 名独立 Verifier 覆盖全部 50 条去重候选，补报 2 条新条目 `PD-13`、`CD-17`；第 2 轮 1 名独立 Verifier 独立复核 2 条补报条目）。
- **整条驳回**：0 条。
- **局部子项驳回（4 处）**：
  1. `PD-09` 子项 (3)（`InstallPanel.tsx:165-169` 已安装切 `.asi` 仍要求读启动项）—— 经核查 `InstallPanel.tsx:177-184` 与 `launchOptions.ts:684-692`，为 `preserveExistingInstall()` 写入还原点的有意前置保护，驳回。
  2. `UI-09` 中 `LivePanel.tsx:109`（`format 7 · current`）—— 本就位于 `LivePanel` 诊断面板而非玩家主界面，驳回。
  3. `UI-09` 中 `Fsr4Panel.tsx:101`（`4.1.2l-exact`）—— 为 OptiScaler 游戏内浮层实显校验标识，并非无操作价值的协议术语，驳回。
  4. `CD-14` 原草案中的 `set_game_target`、`get_reframework_status` 及 `service.get_recommendation()` —— 前两者为漏接缺陷（分别归 `UI-03`、`PD-04`），后者被 `get_auto_plan` 内部调用，均不可删除。
- **补报遗漏（2 条，经第 2 轮复核全部确认）**：
  - `PD-13`（S1）：`SetupChecklist` `reapply()` 重应用 Wiki 方案时不更新 Steam 启动项且 `overrideSet` 忽略 `launch_flags`。
  - `CD-17`（S2，第 2 轮由 S1 下调为 S2）：`inifile.py` 与 `live.py` 未用 `utf-8-sig` 导致带 UTF-8 BOM 且首行为 `[Section]` 的自定义 INI 丢首节并写重复节。
- **用户确认的决策（2026-11-28，全部 6/6 已答）**：
  - Q1（交付与推送）：仅本地保留报告与 `audit/2026-11-28` 分支，暂不推送、不开公开 PR。
  - Q2（`UI-07`）：移除全屏 `NowPlaying.tsx`，在 `Games` 列表顶部放「Running now」高亮卡片直达 `GameDetail`，顶层收窄为 `Games / Libraries / Settings`。
  - Q3（`PD-07`）：从社区 FSR 4.1.2 Lite / legacy 4.1.1b 在 Basic 下拉框选回官方 `FSR 3.X/4` 时，游戏关闭态弹窗确认后原子还原内置官方 DLL 并写入官方配置（运行态拦截）。
  - Q4（`UI-09`）：Quick Access 窄栏瓷砖改用 `"Est. FPS"`，`LivePanel` 诊断区保留精确的 `"Present path FPS"`。
  - Q5（`CD-06`，脱敏记录）：同意采用安全优先修复方案（详情见本地私下渠道）。
  - Q6（`CD-14`）：移除 `setup_deck_experiment` RPC 与写路径（保留历史快照兼容读取），`verify_package.py` 改为覆盖真实 `set_fsr4_build` 路径。

### B. 基线数据

- **测试与校验基线摘要（`main@401feef`，macOS）**：
  - `generate_schema.py` / `generate_asi_layout.py` 漂移检查、`live_metadata.py --check`、`verify_runtime_profile.py`、`npx tsc --noEmit`：全部通过（6.44s）。
  - `pnpm build`：因审查主机 `pnpm 11.5.2` vs CI `pnpm 10` 触发 `ERR_PNPM_IGNORED_BUILDS` 失败（环境局限）；对照直接执行 `npx rollup -c` 以 exit=0（1.7s）通过。
  - `scripts/test_fsr4.py`：18/18 通过（64.83s）。
  - `scripts/test_recovery.py`：97 pass / 3 FAIL / 1 ERROR（57.19s），全部 4 项已归因于 `TS-02`（2 项未 `.resolve()` 路径，2 项缺 APFS 大小写敏感守卫）。
  - `scripts/test_live.py`（25/25，8.87s）、`scripts/test_live_rpc.py`（9/9，1.28s）、`scripts/selftest.py`（全 `[ok]`，23.03s）：全部通过。
  - 7 套前端 UI harness（`run`、`all-options`、`live-fields`、`use-config`、`launch-options`、`recovery-ui`、`auto-upgrade`）：全部 exit=0（合计 101.46s）。
  - `scripts/package.py` + `scripts/verify_package.py`：离线打包（83.9 MB）与离线全生命周期验证通过（exit=0）。
- **代码体量与复杂度 Top N（手写模块，排除生成文件与 `asi/optiscaler_ref/`）**：
  1. `py_modules/optiscaler/installer.py`：3,140 行（`install` 351 行 / CC=123，`_validate_transaction_records` CC=67，`uninstall` CC=62）
  2. `src/components/SetupChecklist.tsx`：1,676 行（近 6 月改动 10 次）
  3. `py_modules/optiscaler/live.py`：1,606 行（`status` 294 行 / CC=78，`apply_changes` CC=59）
  4. `py_modules/optiscaler/service.py`：1,419 行（`install` CC=67，近 6 月改动 15 次）
  5. `src/components/BasicPanel.tsx`：1,252 行（近 6 月改动 11 次）
  6. `py_modules/optiscaler/wiki.py`：1,039 行（近 6 月改动 9 次）
  7. `src/hooks/useConfig.ts`：950 行
  8. `src/components/GameDetail.tsx`：835 行
  9. `py_modules/optiscaler/restorepoint.py`：766 行（`_validate_entry_inventory` CC=47）
  10. `src/components/InstallPanel.tsx`：704 行

### C. 修复后验证与 Steam Deck 实机交付记录

- **修复范围**：全部 **52/52** 条审查项已修复（含 `CD-06`、`CD-10` 占位项），并在实机验证基础上额外落地：
  - `7d8be8c`：将上一发布版 0.0.9 的 Live ASI SHA-256 纳入 `UPGRADE_LIVE_ASI_SHA256` 并补齐单测，支持旧版无缝升级与卸载；
  - `897f951`：在 `BasicPanel` 为可升级旧版 Live ASI 提供明确引导，同时精简设置与安装向导中的冗长表述；
  - `3b0a867`、`dd9dc73`：新增自动识别 Steam / 系统语言的自然简体中文（`zh-CN`）界面（非简体中文默认英文）与「插件设置 → `Language / 语言`」即时切换器。
- **本地全量验证**：
  - 生成物与桥校验：`generate_schema.py`、`generate_asi_layout.py` diff 为空，`live_metadata.py --check`、`verify_runtime_profile.py` 全部通过；
  - 编译与类型检查：`npx tsc --noEmit`、`npx tsc -p tsconfig.test.json --noEmit`、`npx rollup -c` 均 0 错误通过；
  - 后端 6 套测试：`test_units.py`、`test_fsr4.py`、`test_recovery.py`、`test_live.py`、`test_live_rpc.py`、`selftest.py` 全部通过；
  - 前端 9 套 UI harness（`run.tsx`、`all-options.tsx`、`live-fields.tsx`、`use-config.tsx`、`launch-options.tsx`、`recovery-ui.tsx`、`auto-upgrade.tsx`、`ui-flows.tsx`、`i18n.tsx`）：全部通过，React 错误与警告均为 0；
  - 离线打包：`scripts/package.py` 与 `scripts/verify_package.py 'out/Decky OptiScaler.zip'`（83.9 MB，39 个文件）离线全生命周期验证通过。
- **Steam Deck OLED 实机验证（`dd9dc73`，SteamOS 内核 `7.2.7-valve2-2-neptune-72-g31504582a073`、Mesa `26.1.2` / `vulkan-radeon 26.2.0_devel`、Decky Loader `v3.3.1`、Proton `11.0-100`）**：
  - **部署与后端校验**：Decky Loader 加载零报错；`sysinfo.gpu_info()` 识别 `is_rdna2_apu: true`（`Galileo`/`Rembrandt`/`gfx1033`）；`CD-04` 稳态轮询 `hashlib.sha256` 调用由冷启动 4 次降至 0 次；独立临时目录全新安装确认不写入 `Licenses/`；
  - **旧版 0.0.9 ASI 升级实测**：升级前准确识别可更新状态且无 `"unknown bytes"` 报错；通过 `install_live` 平滑升级至 `CD-16` 版 ASI 后恢复 `supported: true, asi_current: true, live_write_safe: true`；
  - **Gaming Mode 界面与中英文切换**：Steam 简体中文环境下自动呈现自然简体中文（`游戏列表` / `游戏库` / `插件设置` 三顶层标签、无重复 `Now Playing`、`PBZ 安装向导` 无误报启动项告警、设置文案精简无截断重叠）；通过 `Language / 语言` 下拉菜单实时切换至英文并还原跟随系统均即时生效；
  - **《影之刃零》（Phantom Blade Zero）3D 实机游玩与实时控制**：通过 Steam 启动并进入 3D 实机游玩画面；`OptiScaler v0.9.5-final (90d9568)` 加载 `decky_optiscaler_live.asi` 与 `OptiPatcher.asi`，`CheckForGPU RDNA2: true, APU: true, Fsr4Update: true`，FFX 4.1.2 正常工作；Quick Access 面板显示 `预估帧率`、`超分辨率 FSR 3.X/4` 与 `实时 · 已连接` 且无只读闪现；实测实时切换 `Menu.ShowFps=true/false` 均返回 `ack: config_request_accepted` 并肉眼可见浮层实时显隐，随后恢复原配置并干净退出，退出后 `OptiScaler.ini` 与测试前逐字节一致。
