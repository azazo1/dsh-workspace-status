# dsh-workspace-status

为 DSH Web 侧边栏 workspace 图标显示会话状态.

- 活跃会话显示蓝色脉冲效果.
- 未读完成会话显示绿色静态光晕. 已归档, 侧对话和子代理会话的未读提醒不会染绿目录图标.
- 等待审核, 提权确认或用户回答时显示黄色呼吸闪烁.
- 会话有运行中或正在停止的后台任务时, 目录图标右上角叠加一个蓝色小圆点, 与上面三种状态同时成立.
- 同一个会话在会话列表行的时间左侧也显示这个蓝点.
- 活跃和任务状态按 workspace 的 sessionIds 归属计算; 目录未读色只统计普通, 非空白且未归档的会话.
- workspace 收起后仍保持状态效果.

## 已知限制

- 蓝点由 `sidebar.session.row.trailing` 槽使用会话 ID 渲染. 鼠标悬停或键盘操作时, 宿主会暂时用操作按钮替换时间和蓝点.
- 工作区目录没有专用装饰槽, 按 `data-row-key="workspace:<id>"` 匹配目录图标. 宿主更换行键格式或图标位置后需要重新验证.
- 只标记已渲染的普通非空白会话行, 搜索结果不注入蓝点. 本插件独立工作, 不依赖其他状态插件或其 DOM 标记.
- 只统计归属于该会话的任务, 无主任务不影响目录和会话蓝点.
- 后台任务只镜像当前连接期间登记的任务, 与官方任务列表的数据源一致.

## 构建

```shell
just install
just verify
```

## 安装

Web 端装进 `web` profile:

```shell
dsh plugin --profile web add azazo1/dsh-workspace-status
```

装完重启 `dsh web`, 浏览器里刷新一次页面.

桌面端装进 `desktop` profile. 它由 Electron 应用独占管理, `dsh plugin` 会拒绝 `--profile desktop`, 所以要用应用内的插件管理器: 在插件页的安装入口填上面命令里对应的包名或本地目录. 装上后重启应用, 窗口刷新一次.

要求 DSH `^0.3.0-rc.1` 和 React 19, 开发依赖固定为 DSH `0.3.0-rc.1`. 会话状态由 `@deepseek-ai/dsh-client-ui-session-status` 提供.

web 与 desktop 两个 profile 跑的是同一套 Web 应用, 桌面端只是多起一个 Host 子进程并给 `<html>` 打上平台标记, 所以同一份包在两边通用, 不需要分别构建.
