# GHW Internship Tracker

一个中文实习投递管理工具。记录公司、岗位、投递日期和状态，按公司或岗位搜索，再按状态筛选。记录可编辑和删除，保存在当前浏览器、当前站点地址的 LocalStorage 中。

## 本地运行

需要 Node.js 22 或更新版本。项目没有第三方运行依赖。

```sh
npm test
npm start
```

打开 <http://localhost:3000>。`Ctrl+C` 可以停止服务器。投递记录在同一个浏览器地址下刷新后会保留。改用另一个浏览器、设备、端口或 Codespaces 地址时，使用各自独立的存储。

## GitHub Codespaces

1. 在仓库页面切换到 `internship-tracker` 分支，然后选择 **Code → Codespaces → Create a codespace**，确认使用当前分支。
2. 等待 `.devcontainer/devcontainer.json` 配置的 Node.js 24 环境就绪。首次创建会自动执行 `npm test`，同时安装 Prettier 扩展。
3. 在 Codespaces 终端运行 `npm start`。
4. 在 **Ports** 面板找到 **Internship Tracker (3000)**，选择 **Open in Browser**。预览端口可以保持私有。
5. 使用结束后，在 GitHub Codespaces 列表停止不再使用的环境。

## 功能

- 新增、编辑和删除投递记录。
- 状态包含待投递、已投递、笔试、面试、Offer 和拒绝。
- 搜索和状态筛选可以组合使用。
- 投递概览显示记录总数、进行中数量及已获 Offer 数量。

`npm test` 检查输入校验、组合筛选、本地存储读取以及开发服务器响应。HTTP 服务器只交付页面及其静态资源。应用无需账号、数据库或外部 API。
