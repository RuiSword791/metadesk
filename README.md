# MetaDesk

一个可以自己部署的通用管理平台。装好之后打开浏览器，跟着向导配置几步就能用；然后在后台定义"实体"和"字段"，系统会自己生成增删改查的接口和页面。不用写业务代码。

如果你用过 Halo 或 Wiki.js，思路差不多——区别是它们管的是文章和页面，MetaDesk 让你先定义要管什么。

![license](https://img.shields.io/badge/license-MIT-blue.svg)
![go](https://img.shields.io/badge/Go-1.21+-00ADD8.svg)
![react](https://img.shields.io/badge/React-18-61DAFB.svg)

## 能做什么

- 下载即用：Docker Compose 起服务，浏览器里完成初始化向导（站点、管理员、存储、认证、邮件）。
- 定义实体就能用：比如建一个"设备管理"，加几个字段，发布，立刻有了列表页、表单页和一套 REST API。
- 改字段不用改代码：字段类型、必填、枚举值、长度、正则、唯一性、数字范围都在后台配，保存时自动校验。
- 列表和表单可配：每个字段能设置是否显示在列表、是否出现在表单、是否只读、占位提示和帮助文字。
- 数据查询：精确/模糊/范围/in 过滤、全文搜索、排序、分页。
- 批量操作：勾选批量删除、CSV 导出、JSON/CSV 导入。
- 权限：用户、角色、部门的增删改查，角色分配，权限点控制菜单和接口。
- 配置存在数据库里：站点信息、字典、系统参数后台可改。
- 审计：操作日志、登录日志都有记录。
- 默认 SQLite，零依赖；需要 PostgreSQL 也可以切。

当前版本 v0.4。还有些能力在方案里没实现，后面会写清楚。

## 快速开始

### 方式一：Windows 单机版（不用装任何东西）

到 Releases 下载 `metadesk-windows.zip`，解压后双击 `启动.bat`，浏览器打开 `http://localhost:8080`。前端、后端、数据库都在这一个 exe 里，关掉窗口就停，数据留在同目录的 `data/`。

### 方式二：Docker Compose（推荐长期运行）

需要 Docker 和 Docker Compose。

```bash
git clone https://github.com/RuiSword791/metadesk.git
cd metadesk/deploy
bash scripts/install.sh
```

脚本会生成 `.env`（自动设置好 JWT 密钥）、构建镜像并启动。然后打开 `http://服务器IP`，会看到初始化向导：

1. 环境自检
2. 站点配置
3. 管理员账号
4. 核心能力（存储 / 登录方式 / 邮件）
5. 完成，进后台

进后台后点"创建第一个实体"，试着建一个"设备管理"，加两个字段（名称、状态），发布。然后到"数据管理"里就能录入数据了。

## 本地开发

不想用 Docker 的话：

后端：

```bash
cd api
go mod download
go run ./cmd/server
```

前端另开一个终端：

```bash
cd web
pnpm install
pnpm run dev
```

前端默认跑在 `http://localhost:5173`，API 在 `http://localhost:8080`，Vite 已经配好代理。后端默认用 SQLite，数据存在 `api/data/metadesk.db`。

技术栈：Go + Gin + GORM，React + TypeScript + Ant Design，数据库 SQLite / PostgreSQL。

## 目录

```
api/        Go 后端：认证、元数据引擎、动态数据、配置、日志
web/        React 前端：初始化向导、元数据设计器、Schema 渲染
deploy/     Docker Compose、.env 示例、一键脚本
docs/       架构设计方案（DESIGN.md）和可视化版本
```

## API 大概长这样

初始化完成后，所有接口都在 `/api` 下，需要带 `Authorization: Bearer <token>`（登录和向导接口除外）。

```
POST   /api/auth/login            登录
GET    /api/setup/status          初始化状态

GET    /api/meta/entities         实体列表
POST   /api/meta/entities         新建实体
GET    /api/meta/entities/:id     实体详情（含字段）
POST   /api/meta/entities/:id/fields     加字段
POST   /api/meta/entities/:id/publish    发布

GET    /api/data/:entity          查数据（?q=关键词&filter.status=active&filter.price_gte=10&sort=price&order=desc）
POST   /api/data/:entity          新增
GET    /api/data/:entity/:id      详情
PUT    /api/data/:entity/:id      更新
DELETE /api/data/:entity/:id      删除
DELETE /api/data/:entity/batch    批量删除 {"ids":[1,2]}
GET    /api/data/:entity/export   导出 CSV
POST   /api/data/:entity/import   导入 {"rows":[...]}
GET    /api/data/:entity/options  关联下拉选项（?q=搜索&limit=100）→ [{value,label}]
GET    /api/data/:entity/:id/related  反向关联：谁引用了这条记录
GET    /api/meta/entities/:id/view    视图配置（列表列 + 表单分组）
PUT    /api/meta/entities/:id/view    保存视图配置

GET    /api/admin/users           用户列表（需 admin:* 权限）
POST   /api/admin/users           新建用户
PUT    /api/admin/users/:id       编辑用户/改密码/分配角色
GET    /api/admin/roles           角色列表
POST   /api/admin/roles           新建角色（permissions 权限点数组）
GET    /api/admin/departments     部门列表

GET    /api/system/dashboard      控制台统计
GET    /api/system/configs        系统配置
GET    /api/system/logs/operations 操作日志
```

比如发布了一个编码为 `device` 的实体后，`GET /api/data/device` 就是查设备列表，`POST /api/data/device` 就是新增设备。字段校验按你定义的规则来。

**关联字段**：把字段类型设为 `relation`（设计器里叫"关联记录"），选好关联到哪个实体即可。存的值是目标记录的 ID，单选存数字、多选存数组。保存时会校验引用的记录真实存在；列表和详情返回时会带上 `_labels`，把 ID 换成可读的标题；点记录上的链接图标能看到"谁关联了这条数据"。比如"员工"实体加一个关联到"部门"的字段，就能实现员工属于部门、部门下有哪些员工的双向查看。

关联字段还能配"关联记录被删除时怎么办"：`保留编号`（默认，显示 #ID）、`清空引用`（自动清掉）、`禁止删除`（有引用就不让删）、`一起删除`（连带删掉引用方）。按业务需要选。

**视图配置**：在实体设计器的「视图配置」页，勾选列表显示哪些列、用箭头调顺序；把表单字段分成若干组、每组几列。保存后所有人立即生效，列表页和新增/编辑弹窗按你配的来。

Swagger 文档还没接，接口短期内可能会有小调整。

## 数据库存储的实现

业务数据统一存在 `md_data` 表里，字段值放在 JSON 列（`payload`）。加字段不用改表结构。查询走 JSON 函数，SQLite 下用 `json_extract`，高频过滤可以后面加表达式索引。

这是灵活性优先的取舍：好处是改元数据不用动数据库，代价是超大数据量下的复杂查询性能不如物理表。如果以后有需要，可以再给指定实体开"独立表"模式。

## 当前进度

已经能用的：

- 初始化向导、登录、JWT、角色权限
- 实体 / 字段的增删改、发布、版本回滚
- 字段校验：必填、枚举、数字范围、长度、正则、邮箱、URL、日期、唯一性
- 关联字段：单选/多选、引用完整性校验、下拉搜索、列表标签联动、反向关联查询、四种删除级联策略
- 视图设计器：列表列勾选排序、表单分组与分栏布局
- 动态数据 CRUD、过滤查询、排序分页、批量删除、导入导出
- 控制台、元数据设计器、数据管理、用户管理、角色权限、系统设置
- 操作日志、登录日志、系统配置

还没做的（在 [设计方案](docs/DESIGN.md) 里有完整规划）：

- 细粒度权限（数据行权限、字段级脱敏）—— 目前是角色 + 权限点
- 插件系统
- 真正的拖拽式视图设计（目前是勾选 + 箭头排序，够用但还不是拖拽）
- 文件存储的具体上传下载接口
- 通知中心、监控指标
- 多租户

## 已知问题

- 前端 build 后单个 JS 包偏大（Ant Design 全量引入），后面按需加载优化。
- 实体发布后不能改字段，要先"撤销发布"。这是有意的保护，不是 bug。
- 关联字段的 `cascade`（一起删除）只作用于直接引用方，不做多层级联。
- 视图设计器是勾选 + 箭头排序，不是鼠标拖拽（够用，但没那么炫）。

## 贡献

直接提 issue 或 PR 就行。代码没什么特殊约定，Go 走 `gofmt`，TS 跟着现有风格走。

## 协议

MIT。随便用，改了也不用告诉我，但也欢迎告诉。
