# MetaDesk

一个可以自己部署的通用管理平台。装好之后打开浏览器，跟着向导配置几步就能用；然后在后台定义"实体"和"字段"，系统会自己生成增删改查的接口和页面。不用写业务代码。

如果你用过 Halo 或 Wiki.js，思路差不多——区别是它们管的是文章和页面，MetaDesk 让你先定义要管什么。

![license](https://img.shields.io/badge/license-MIT-blue.svg)
![go](https://img.shields.io/badge/Go-1.21+-00ADD8.svg)
![react](https://img.shields.io/badge/React-18-61DAFB.svg)

## 能做什么

- 下载即用：Docker Compose 起服务，浏览器里完成初始化向导（站点、管理员、存储、认证、邮件）。
- 定义实体就能用：比如建一个"设备管理"，加几个字段，发布，立刻有了列表页、表单页和一套 REST API。
- 改字段不用改代码：字段类型、必填、枚举值都在后台配。
- 权限：用户、角色、部门，菜单和按钮权限。
- 配置存在数据库里：站点信息、字典、系统参数后台可改。
- 审计：操作日志、登录日志都有记录。
- 默认 SQLite，零依赖；需要 PostgreSQL 也可以切。

现在还是早期版本（v0.1），有些能力在方案里但没实现，后面会写清楚。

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

GET    /api/data/:entity          查数据（?page=1&size=20&filter.status=active）
POST   /api/data/:entity          新增
GET    /api/data/:entity/:id      详情
PUT    /api/data/:entity/:id      更新
DELETE /api/data/:entity/:id      删除

GET    /api/system/dashboard      控制台统计
GET    /api/system/configs        系统配置
GET    /api/system/logs/operations 操作日志
```

比如发布了一个编码为 `device` 的实体后，`GET /api/data/device` 就是查设备列表，`POST /api/data/device` 就是新增设备。字段校验按你定义的规则来。

Swagger 文档还没接，接口短期内可能会有小调整。

## 数据库存储的实现

业务数据统一存在 `md_data` 表里，字段值放在 JSON 列（`payload`）。加字段不用改表结构。查询走 JSON 函数，SQLite 下用 `json_extract`，高频过滤可以后面加表达式索引。

这是灵活性优先的取舍：好处是改元数据不用动数据库，代价是超大数据量下的复杂查询性能不如物理表。如果以后有需要，可以再给指定实体开"独立表"模式。

## 当前进度

已经能用的：

- 初始化向导、登录、JWT
- 实体 / 字段的增删改、发布、版本回滚
- 动态数据的 CRUD 和基础校验
- 控制台、元数据设计器、数据管理页面
- 操作日志、登录日志、系统配置

还没做的（在 [设计方案](docs/DESIGN.md) 里有完整规划）：

- 细粒度权限（数据行权限、字段级脱敏）—— 现在只有粗粒度的角色
- 插件系统
- 视图设计器（列表列、表单布局的拖拽配置）—— 现在是按字段自动生成
- 文件存储的具体上传下载接口
- 通知中心、监控指标
- 多租户

## 已知问题

- 前端 build 后单个 JS 包偏大（Ant Design 全量引入），后面按需加载优化。
- 实体发布后不能改字段，要先"撤销发布"。这是有意的保护，不是 bug。
- 枚举字段的校验目前只检查必填和数字范围，枚举值的一致性校验还没做。

## 贡献

直接提 issue 或 PR 就行。代码没什么特殊约定，Go 走 `gofmt`，TS 跟着现有风格走。

## 协议

MIT。随便用，改了也不用告诉我，但也欢迎告诉。
