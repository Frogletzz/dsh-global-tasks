# dsh-global-tasks

DeepSeek Harness（DSH）插件：把常用规则保存为可独立开关的「全局任务」，并在侧栏面板、对话工具和斜杠命令中统一管理。开启的任务会进入系统提示，对所有会话生效。

## 功能特性

- **可视化面板**：DSH 侧栏的「全局任务」入口，任务卡片显示名称、简介与状态；右侧开关即时启用或停用任务。
- **专属对话**：每个全局任务可绑定一个工作区对话。点击任务卡片即可打开；没有绑定对话时会自动创建并绑定。面板右上角的「新建全局任务」会打开新对话并预填创建提示。
- **对话管理**：内置 `global_task` 工具，支持 `list`、`get`、`create`、`update`、`set_enabled`、`delete`。直接用自然语言让助手管理任务即可。
- **斜杠命令**：`/global-tasks list`、`/global-tasks on <名称或id>`、`/global-tasks off <名称或id>`。
- **持久化**：数据保存在 DSH 的 storage domain `global_tasks`（表 `tasks`）中，重启 DSH 后仍然存在。
- **零第三方依赖**：Host 与 Client 代码不引入额外的 npm 包，直接复用 DSH 内置服务与界面。

## 环境要求

- DeepSeek Harness `0.3.0-rc.1` 或兼容版本（见 `package.json` 的 `engines.dsh`）
- DSH 桌面版或 Web 界面

## 安装

1. 在本仓库点击 **Code → Download ZIP** 并解压（或克隆仓库）。
2. 在 DSH 中安装本地插件目录：打开插件页面，选择添加/安装本地插件，然后选择解压后的 `dsh-global-tasks` 目录（包含 `package.json` 的那一层）。
   - 在可以使用插件管理工具的会话中，也可以调用 `plugin_manager` 的 `install_bundle`，目标参数填写该目录的绝对路径。
3. 确认插件已启用（插件行 id 为 `include:global-tasks`）。
4. 刷新页面后，左侧栏会出现「全局任务」。

更新代码后，如果面板没有变化，在插件页面对该插件执行一次禁用再启用，以刷新 Host 与客户端代码。

## 使用

### 侧栏面板

- 点击任务卡片右侧的开关，立即启用或停用任务。
- 点击任务卡片的其他区域，打开该任务的专属对话。
- 点击「新建全局任务」，在新对话中描述任务名称、简介和规则，确认后创建并自动绑定当前对话。

### 对话工具

直接对助手说：

- 「列出全局任务」
- 「新增一个全局任务……」
- 「关闭整理文件夹」
- 「把整理文件夹的规则改成……」

### 斜杠命令

```text
/global-tasks list
/global-tasks on 整理文件夹
/global-tasks off 整理文件夹
```

## 数据与隐私

- 任务只保存在本机 DSH 的 `global_tasks` 存储域中，包含名称、简介、规则正文、开关状态与绑定的会话 id。
- 插件不包含遥测，也不会向外部服务发送任务内容。
- 首次启动时，如果存在旧版 `~/.dsh/task-manager/tasks.json`，会自动导入其中的任务。

## 项目结构

```text
dsh-global-tasks/
├── package.json          DSH bundle / plugin 清单
├── cordis.patch.yml      DSH 配置补丁（插入 global-tasks 行）
├── index.js              Host 侧：工具、命令、系统提示、存储与 HTTP 路由
├── client.js             Web/桌面客户端：侧栏入口与侧栏面板
├── locale/               中英文界面文案
├── icon.svg              插件图标
├── docs/DETAIL.md        详细设计与行为说明
├── LICENSE               MIT 许可证
└── README.md
```

更详细的实现说明见 [docs/DETAIL.md](docs/DETAIL.md)。

## 许可证

[MIT](LICENSE)
