# ReevesAgents 用户指南

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · [Français](GUIDE.fr.md) · [Español](GUIDE.es.md) · [Português](GUIDE.pt.md) · [Italiano](GUIDE.it.md) · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · **简体中文** · [العربية](GUIDE.ar.md)

这份指南从全新安装讲起，一路带你走到让一个智能体替你运行其余智能体的那一步。至于每条命令、每个选项的完整清单，都在[在线文档](https://reevesagents.com/zh-Hans/docs/)里。

## ReevesAgents 是什么

- 一个免费的本地工作区，你的 AI 编码智能体（Claude Code、Codex、Hermes、Oh My Hermes、DeepSeek、Kimi、Gemini CLI、Antigravity CLI、Cline CLI、Crush、Goose、Kilo Code、Letta Code、Mistral Vibe、Grok Build、Kiro CLI、Factory Droid、Qoder CLI、Warp、Junie CLI、GitHub Copilot CLI、Cursor CLI、Rovo CLI、Amp、Auggie CLI 等）在你的机器上并肩干活。
- 一个智能体可以通过 MCP 创建并驱动其他智能体。例如，一个 Claude Code 会话可以让 Codex 和 Claude Code 智能体分别处理不同任务。
- 你也可以把 ReevesAgents 当成普通工作区：生成你想要的智能体，再用 `reevesagents add` 不断往里加。它们并排运行，谁也不控制谁，直到你主动开启 MCP。
- 它架在你已有的 CLI 之上，所以每一份登录信息都待在原来的地方。ReevesAgents 从不持有 API 密钥，也从不碰你的模型流量。
- 它的全部状态就是 `~/.reeves` 下的一点 JSON。没有要跑的数据库，没有要拉的 Docker，后台也没有任何东西守着。

## 开始前

- macOS、Linux 或 Windows 10 1809+（原生 Windows 通过内置的 winmux（ConPTY）运行时支持；WSL 也可以）。
- Node.js 22.12 或更新版本。
- tmux 3.0 或更新版本（原生 Windows 不需要；winmux 随 reevesagents 一起提供）。
- 至少一个已安装并登录的提供方 CLI：Claude Code、Codex、OpenCode、Hermes、Oh My Hermes、Kimi、DeepSeek、Pi、Qwen、Aider、Gemini CLI、Antigravity CLI、Cline CLI、Crush、Goose、Kilo Code、Letta Code、Mistral Vibe、Grok Build、Kiro CLI、Factory Droid、Qoder CLI、Warp、Junie CLI、GitHub Copilot CLI、Cursor CLI、Rovo CLI、Amp 或 Auggie CLI。

## 工具

- 编码 CLI 之外还有五个工具：Perplexity CLI（网页搜索）、Google Colab CLI（CPU、GPU 和 TPU 运行时）、Firebase CLI（Web 应用托管）、Hugging Face CLI（Hub 上的模型和数据集）以及 Ollama（本地和云端模型）。智能体在自己的 shell 中运行它们。
- `reevesagents tools` 显示其中哪些已安装、你是否已登录（Ollama 则是服务是否响应），并为每个工具附上用途和示例命令。脚本场景可加 `--json`。
- 已附加 MCP 的智能体调用 `list_tools` 就能得到同一份列表。
- Firebase 只需设置一次：先运行 `npm install -g firebase-tools`，再运行 `firebase login`，然后在项目文件夹中运行 `firebase init hosting`。之后你可以让任意智能体把应用发布上线，它会给你一个 Firebase Hosting 预览链接。该链接是公开的，使用示例命令时 7 天后过期。

## 安装和检查

- 用 Homebrew 安装：`brew install mertkayacs/reevesagents/reevesagents`，或者用 pnpm 这类 Node 包管理器全局安装：`pnpm add -g reevesagents`
- 检查机器：`reevesagents doctor`（验证 Node、tmux、状态文件夹，以及它能看到哪些提供方 CLI）。
- 启动：`reevesagents`
- 更习惯 npm、Yarn、Bun 或 npx？见在线文档中的[安装](https://reevesagents.com/zh-Hans/docs/#install)。

## 第一次运行

最快、也最容易复现的启动方式是命令行。一个运行由一个主控智能体带任意数量的工作者组成，每个智能体写成 `provider[:nickname[:model]]`：

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` 是主控，`codex:worker` 是工作者。不指定任何智能体时，运行会按注册表顺序（即 `reevesagents providers` 列出的顺序）启动第一个已安装的提供方；如果一个都没有安装，则会失败。
- `--name` 给运行起名，`--cwd` 指定工作目录（默认就是你所在的位置），`--prompt` 会被粘贴进每个智能体。

想要可视化的入口？运行 `reevesagents` 打开 TUI，或者 `reevesagents web` 打开本地 Web UI，在那里把运行建出来。

不想一上来就把整支团队都规划好？那就先生成一个智能体，边走边扩充工作区。`add` 会加入你最近的那个运行，所以没有运行 id 需要你到处复制：

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## 五种使用方式

同一批运行可以从五个界面进去，哪个顺手用哪个：

- **TUI** (`reevesagents`)：多数人常驻的那个终端应用。所有东西都是菜单，方向键就够用了。
- **Web UI** (`reevesagents web`)：同一批运行摆在一个浏览器页面上，随时能实时看进任意一个智能体。它永远只应答回环地址。
- **CLI** (`reevesagents spawn`、`runs`、`peek`、`open`、`stop`)：写脚本时用，也留给你宁愿敲命令也不想开浏览器的那些日子。
- **tmux**：智能体真正住的地方。每个都是自己窗格里的真实 CLI，所以关掉 TUI 或 Web UI，谁都不会被打断。
- **智能体控制** (`reevesagents attach <cli>`)：按需启用的 MCP，让一个智能体驱动其余的。下一节展开讲。

## 让一个智能体驱动其他的

这是核心特性，在你亲手开启之前一直是关的。

- 用 `reevesagents attach cc` 给你的 CLI 开启，或者直接跑一句不带参数的 `reevesagents attach`，把它能托管的所有已安装 CLI 一口气接上。TUI 和 Web UI 里的**智能体控制**界面干的是同一件事。
- `reevesagents hosts` 让你看清现状：机器上有哪些 CLI，其中哪些已经接上了。
- 然后把那个 CLI 重启一次，因为工具只在会话启动时才会被加载（这就是普通的 MCP，一个智能体工具向另一个公开命令的标准方式）。
- 从这一刻起，你的智能体就能把新智能体放到任务上、往它里面打字、读它正在做什么，它请求什么就批准或拒绝什么。

举个完整的例子：附加到 Claude Code，重启，然后在这一个 Claude Code 会话里生成一个 Codex 智能体去处理某个议题，再生成第二个 Claude Code 智能体处理另一个，接着就可以同时观察和调度它们俩。

- 目前能托管它的 CLI：cc、codex、kimi、qwen、opencode、hermes、agy、grok。OpenCode 同样如此，使用 `reevesagents attach opencode` 或不带参数的 `reevesagents attach` 即可。
- 工作者默认拿不到这些工具，所以工作者没法再生成智能体。想让某个工作者驱动自己的子智能体，把 MCP 也附加到那个工作者的 CLI 上。
- 以后想断开：`reevesagents detach cc`。

## 日常任务

- 查看正在运行的内容：`reevesagents runs`（脚本可加 `--json`）。
- 不离开 shell 观察某个智能体：`reevesagents peek <agent> -n 40`。
- 等智能体完成，不用反复查询状态： `reevesagents wait <agent> --timeout 300`
  会等到窗格空闲，再把最后几行输出一次。退出码：0 表示空闲，1 表示超时，
  2 表示提供方没有经过验证的忙碌信号，3 表示智能体或其窗格已不存在。
- 进入某个智能体的 tmux 窗格：`reevesagents open <agent>`。
- 停止整个运行：`reevesagents stop <run> --yes`。
- 停止单个智能体：`reevesagents kill <agent> --yes`。
- 查看智能体在请求什么：`reevesagents approvals`，然后 `approve <id>` 或 `deny <id>`。
- `stop` 和 `kill` 结束工作，各个 `delete` 命令删除已结束的记录。不带 `--yes` 时它们一律拒绝执行。

## 运行 dev -> review -> fix 流程（flow）

flow 将 dev -> review -> fix 循环绑定到单个运行，并把状态保存在 `~/.reeves/flows/<run-id>.json`。TUI 中的运行行和 Web UI 中的运行卡片会显示徽章（例如 `flow: review (2/6)` 或 `flow: escalated`）；需要人工介入的 flow 会使用与过期运行相同的警告颜色高亮。

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — 为现有运行绑定 flow。两个智能体必须已属于该运行，`--repo` 默认指向运行的工作目录。使用 `--spec <file…>` 在首次 ACCEPT 后排入后续工作块。`--replace` 仅替换已关闭（`escalated` 或 `done`）的 flow。
- `reevesagents flow status --run <run>` — 查看状态、轮次预算、当前审查提交、上次结论、上次决策、当前等待原因（`hold`）与未决事件。脚本可加 `--json`。
- `reevesagents flow tick --run <run> --dry-run` — 预览引擎下一步会做什么，不发送内容也不写入状态。去掉 `--dry-run` 会执行空闲检查后发送；窗格不空闲则拒绝。
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — 启动后继续排入任务块。结构化块必须包含 `requirements` 和 `checks`；`--markdown <file…>` 会带着警告排入非结构化说明。
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — 移除尚未发送的工作块（`--reason <text>` 会记入日志）。已发送的块无法移除。使用导入计划时，请改用 `flow plan set --item <id> --status skipped`。
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — 暂停与恢复 flow。暂停期间不会 tick 也不会发送任何内容；对 `escalated` 的 flow 执行 `resume` 会授予新的轮次预算。
- `reevesagents flow stop --run <run> --yes` — 永久关闭 flow。文件会保留供 `flow status` 与 `flow logs` 查询；不带 `--yes` 会拒绝执行。
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — 读取 `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md` 中的审查发现。密钥与绝对路径会被移除。
- `reevesagents flow logs --run <run> [-n 20] [--json]` — flow 自身日志（状态切换、派发、结论、拒绝与升级），不包含提示词正文。
- `reevesagents flow incidents list --run <run>` — 列出未决事件及其负责人、严重程度、时长、次数和证据。通过 `claim`、`ack`（接手但未解决）和 `resolve --note <what changed>` 管理。警告发给编排器；阻塞事件给编排器十分钟 ACK，之后创建人工审批。
- **当智能体提问时：** `flow status` 会输出 `agent question <agent>: <text>`。请直接在其窗格中回答；flow 不会替你按键。超过 20 分钟无人回答会作为 `question_unanswered` 升级一次。
- **发送中断时：** `submit_retry` 和 `dispatch_retry_enter` 会记录重试 Enter，但绝不重复粘贴同一提示词。无法确认 Enter 时会显示 `dispatch_unconfirmed`；投递结果不明确时变为 `dispatch_unresolved`。
- **外部驱动：** 产品内部不会自动 tick。通过定时器（`reeves-flow-tick.timer`）或 cron 运行 `reevesagents flow tick --all`，每轮最多发送一条提示词。手动 `flow tick --run <id>` 或 MCP `flow_step` 也能推进 flow。
- **`flow logs` 中常见停止原因：** `review_unsubstantiated`（审查无证据）、`composer_dirty`（输入框有他人文本）、`target_not_ready`（窗格未就绪）、`dispatch_unconfirmed`（已粘贴但未确认开始）。所属运行已不存在的 flow 会标记为 `orphaned`。

### Web UI 中能看到的内容

顶部 **Logs** 按钮打开通知日志，可按运行、类型、严重程度及「仅未读」筛选，并支持 *全部标为已读*。运行卡片上的计划图标可打开计划（`done/total`、等待项与详情）。有未读消息的卡片会在 `agent_pulse_ms` 时长内闪烁（设为 `0` 关闭）。

### 通知日志

所有事件都会追加写入 `~/.reeves/notifications.jsonl`（`0600`，满 2000 条或 2 MiB 时轮转）：

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

`severity` 为 `error`、`warn` 或 `info`；`kind` 表示事件类型（如 `flow.escalated`、`flow.review_timeout`、`plan.item_done`、`plan.item_blocked`）。flow 与 plan 类型仅供产品自身写入；外部写入事件始终标记为 `source: external`。也可通过 `GET /api/notifications` 和 `GET /api/state` 读取。

### 当 flow 升级（escalate）时

升级绝不会静默发生：tick 会创建**一条审批**（`flow escalated: <reason>`），同时出现在 TUI 的 Approvals 界面与 Web UI 中。

- **Approve** 将该条目放回 `queued`，清零轮次计数并让 flow 回到 `idle`。
- **Deny** 将 flow 关闭为 `done`（附带 `close_reason` 和你的备注），并把条目标记为 `skipped`。

每次升级只生成一条审批；只有 `flow resume` 后再次升级才会产生新的审批。

### 机器标记不翻译

提示词统一使用英文。`VERDICT: ACCEPT|CHANGES_REQUESTED`、`BLOCKER|MAJOR|MINOR`、`file:line`、`no findings` 等机器标记属于契约的一部分，在任何语言中都不翻译。解析器仍兼容旧写法 `ВЕРДИКТ:`。

### 状态与恢复

flow 状态存放在 `<registry>/flows/<run-id>.json`，计划和笔记在 `<registry>/flows/<run-id>/`。`<registry>` 默认为 `~/.reeves`，可通过 `REEVES_REGISTRY` 切换。升级或恢复前请先停止外部调度器和手动操作，并备份注册表与仓库。无效 JSON 会直接报错而不会静默重置。排查时先查看 `flow status`、`flow logs` 和 `flow incidents list`。

### 计划工作流与定时执行

`reevesagents flow plan …` 将 `docs/implementation-plan.md` 中的清单镜像到 `~/.reeves/flows/<run-id>/plan.json`。文档决定有哪些条目，镜像记录它们的真实状态。仅**首次导入**会把已勾选的 `[x]` 视为 `done`；之后的差异都会记为冲突。

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` — 导入或重新导入计划（路径必须在仓库内；有冲突时退出码为 3）。
- `reevesagents flow plan --run <run> [--json]` — 查看进度（`done/total`）、等待队列（`needs_brief`、`blocked_owner`、`missing`、冲突）和下一项。
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` — 将校验后的说明作为快照附加（推荐位置：`docs/briefs/`）。
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — 查看某项的状态、提交、轮次、笔记和说明。
- `reevesagents flow plan next --run <run> [--json]` — 只读查看下一项；由下次 tick 派发。
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` — 手动调整状态（`done` 与 `skipped` 需要 `--yes`）。

对仓库的三项前提：必须是至少有一次提交的 git 仓库；任何提交都会被当作开发工作（因此请在 `flow start` 之前或暂停期间提交计划与说明）；说明文件必须位于仓库内。缺少说明或条目被阻塞时计划会等待；发生 `review_timeout`、`rounds_exhausted`、`total_rounds_exhausted` 或 `review_unsubstantiated` 时会升级。`--max-rounds` 限制单个条目，`--max-total-rounds` 限制整个 flow。

### 当条目卡在 `in_work` 时

如果某个提交从未被审查，五条命令可释放丢失的轮次：

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

`flow release-round` 仅在 `paused` 状态且没有进行中的审查时可用，会把条目放回 `queued` 并写入日志。

### 解读运行卡片上的计划徽章

徽章本身不可点击，旁边的小 **Plan** 图标用于打开计划。

- **`flow: plan 1/3`**（琥珀色）：flow 正在按计划推进。
- **`flow: done 3/3`**（绿色）：计划已完成。
- **`flow: needs attention`**（红色）：需要你处理（升级、`review_timeout`、缺少说明、条目被阻塞或派发未确认）。
- **`flow: paused (1/3)`** 与 **`flow: closed`**（中性）：已暂停或已关闭。

## 查看已保存的预设

启动已保存团队之前，先检查每个智能体将收到的配置：

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

文本输出依次显示描述、主控和工作者的昵称、提供方、模型、effort、认证模式、权限与工作目录；`--json` 返回包含提示词在内的完整预设对象。

## 控制成本

- 在最前面放一个便宜甚至免费的模型当路由，只有任务真配得上时才叫醒那个贵的。
- 日常代码和测试正是便宜模型的用武之地。把大模型留给规划和设计，别付钱让它写样板代码。
- 无论这些花了你多少，那都是各家提供方的正常账单。ReevesAgents 自己一分钱都不加。

## 出现问题时

- 先跑 `reevesagents doctor`，它通常会直接替你把问题点出来：Node、tmux、状态文件夹和每个提供方 CLI 都会检查一遍。
- **tmux 缺失：** 装上（`brew install tmux` 或 `apt install tmux`），让 doctor 确认一下。
- **某个提供方没被检测到：** 确认已安装它的 CLI，而且可执行文件在你的 `PATH` 中。然后重新运行 `reevesagents doctor`。
- **已检测到的提供方启动后卡住：** 运行 `reevesagents peek <agent-id>`，看看它是不是停在登录界面。如果是，就通过提供方的 CLI 登录。
- **Web UI 报告缺少包：** 可选模块 `ws` 和 `@lydell/node-pty` 在安装时被跳过了。按正常方式重装一遍通常就回来了。
- **端口已被占用：** 这不算故障，`reevesagents web` 会自己拿下一个空闲端口并打印 URL。在乎用哪个端口就传 `--port <n>`。
- 更多细节见[故障排查](https://reevesagents.com/zh-Hans/docs/#troubleshooting)。

## 下一步

- [文档主页](README.md)：完整的文档索引。
- [命令](https://reevesagents.com/zh-Hans/docs/#commands)：全部子命令与标志。
- [智能体控制](https://reevesagents.com/zh-Hans/docs/#agent-control)：完整的按需启用设计。
- [配置](https://reevesagents.com/zh-Hans/docs/#configuration)：`~/.reeves` 下有什么。
- [docs/mcp.md](mcp.md)：智能体控制的设计与工具列表。
