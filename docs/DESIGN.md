# MetaDesk 架构设计方案

> 元数据驱动的通用后台管理平台 · 自建、可配置、可扩展
>
> 版本：v0.1（设计稿）　|　协议：MIT　|　状态：方案评审中

---

## 目录

1. [项目概述](#1-项目概述)
2. [设计原则与架构理念](#2-设计原则与架构理念)
3. [开箱体验与初始化向导](#3-开箱体验与初始化向导)
4. [整体架构](#4-整体架构)
5. [元数据模型设计（核心）](#5-元数据模型设计核心)
6. [动态数据引擎](#6-动态数据引擎)
7. [权限与组织模块](#7-权限与组织模块)
8. [动态配置模块](#8-动态配置模块)
9. [运维与审计模块](#9-运维与审计模块)
10. [插件系统设计](#10-插件系统设计)
11. [前端架构](#11-前端架构)
12. [后端架构](#12-后端架构)
13. [数据库设计](#13-数据库设计)
14. [API 设计规范](#14-api-设计规范)
15. [部署与配置](#15-部署与配置)
16. [安全设计](#16-安全设计)
17. [项目目录结构](#17-项目目录结构)
18. [开发路线图](#18-开发路线图)
19. [开源运营规范](#19-开源运营规范)
20. [关键决策与权衡](#20-关键决策与权衡)
21. [快速开始（设计目标）](#21-快速开始设计目标)

---

## 1. 项目概述

### 1.1 一句话定位

**MetaDesk 是一套像 Halo / Wiki.js 一样"下载即用、浏览器向导式配置"的通用管理平台**：部署后打开浏览器，跟着向导配置站点、管理员与基础能力即可上线；之后在可视化后台定义"实体、字段、关系、视图、动作"，系统自动生成数据库结构、REST API 和管理界面——不用写一行业务代码，就能管理任何平台和体系。

### 1.2 要解决的问题

| 痛点 | 传统做法 | MetaDesk 做法 |
| --- | --- | --- |
| 每来一个业务就要写一套 CRUD | 重复造轮子，代码膨胀 | 定义实体与字段，自动生成 CRUD |
| 后台页面千篇一律又各不相同 | 前端逐个页面手写 | 元数据驱动列表/表单/详情，统一渲染 |
| 权限、日志、文件等基础设施重复建设 | 每个项目重新集成 | 平台级开箱即用 |
| 部署者想改功能必须改源码 | 改代码、重新编译 | 后台可视化配置 + 插件扩展 |
| 无法适配"任何体系" | 系统被写死 | 一切皆元数据，自由度极高 |

### 1.3 核心特性

- **元数据驱动**：实体、字段、关系、视图、动作皆可配置，改配置即改系统。
- **自动生成**：根据元数据自动生成数据表、API、管理界面。
- **融合架构**：以元数据驱动为主，融合低代码配置、插件化扩展与通用后台底座。
- **完整权限体系**：RBAC + 数据行权限 + 字段级权限 + 按钮权限。
- **可视化配置**：系统配置、字典、菜单、主题全部后台可视化修改，即时生效。
- **运维可观测**：操作日志、登录日志、文件存储、通知、健康检查、指标监控。
- **向导式开箱体验**：对标 Halo / Wiki.js —— 安装后浏览器内完成初始化向导，配置站点、管理员与核心能力，无需改配置文件。
- **高自由度部署**：Docker Compose 一键起、单机脚本部署，配置优先级清晰。
- **开源友好**：MIT 协议、结构清晰、文档完整、贡献流程规范。

### 1.4 明确非目标（第一版不做）

- 不做 B 端复杂流程编排引擎（留给插件/后续版本）。
- 不做即时通讯、直播等实时业务。
- 不做代码生成器的"导出源码"能力（元数据即运行时）。
- 不做多租户 SaaS 计费（架构预留，业务不实现）。

> 说明：以上非目标是范围控制，不代表架构不支持，而是第一版不投入实现。

---

## 2. 设计原则与架构理念

### 2.1 融合架构：四种思想各司其职

经需求确认，本项目采用"以元数据驱动为核心，融合其他三种架构思想"的融合路线：

| 架构思想 | 在 MetaDesk 中的角色 | 落地方式 |
| --- | --- | --- |
| **元数据驱动引擎**（主） | 系统的心脏，决定"能管理任何体系" | 实体/字段/关系/视图/动作模型 + 运行时动态生成 API 与界面 |
| **低代码配置平台** | 交互层，决定"配置自由度" | 可视化设计器（表单设计、列表设计、页面编排） |
| **插件化模块** | 扩展层，决定"生态可扩展" | 前端扩展点 + 后端钩子 + 插件清单 |
| **通用后台框架** | 底座层，决定"开箱即用" | 权限、组织、日志、文件、配置等基础设施内置 |

四者关系：**底座提供能力 → 元数据描述业务 → 低代码提供配置手段 → 插件突破边界**。

### 2.2 设计原则

1. **元数据优先（Metadata First）**：任何业务对象先抽象为元数据，再谈具体实现。
2. **约定优于配置**：通用 CRUD、字段命名、API 路径有默认约定，特殊场景再覆盖。
3. **配置与代码分离**：运行时行为尽量由配置驱动，避免重新编译。
4. **稳定内核 + 可变外壳**：内核只认元数据与插件协议，不认识具体业务。
5. **渐进式复杂度**：简单场景零配置可用，复杂场景逐层开放高级能力。
6. **可观测、可回滚**：所有配置变更与数据变更留痕，支持回滚。
7. **部署简单**：下载即用是硬指标，依赖尽量少。

### 2.3 核心抽象：五层元模型

```
体系（Platform）
 └── 应用 / 模块（App）
      └── 实体（Entity）  ── 字段（Field）
      │                  ── 关系（Relation）
      │                  ── 视图（View）
      │                  ── 动作（Action）
      └── 页面（Page）    ── 组件（Component）
```

- **实体（Entity）**：一个可被管理的业务对象，如"客户""订单""设备"。
- **字段（Field）**：实体的属性，含类型、校验、显示规则。
- **关系（Relation）**：实体之间的关联（一对一、一对多、多对多）。
- **视图（View）**：实体的呈现方式（列表页、表单页、详情页）。
- **动作（Action）**：可对实体执行的操作（含内置 CRUD、脚本、API 调用、工作流）。

---

## 3. 开箱体验与初始化向导

> 产品目标：像 Halo / Wiki.js 一样——**下载、运行、浏览器里配置几步，就能用起来**。这是本项目区别于"开发框架"的关键体验定位。

### 3.1 对标产品体验拆解

| 体验环节 | Halo | Wiki.js | MetaDesk（本方案） |
| --- | --- | --- | --- |
| 安装 | 一键脚本 / Docker | Docker Compose | Docker Compose / 单机脚本 |
| 首次启动 | 浏览器访问进入初始化页 | 浏览器向导 5 步 | 浏览器向导 5 步（见 3.2） |
| 初始化内容 | 站点信息 + 管理员账号 | 站点、管理员、数据库、存储、认证 | 站点、管理员、存储、认证、邮件 |
| 后台定位 | 文章/页面/附件/主题/插件/设置 | 内容/用户/扩展/设置 | 实体数据/元数据/权限/外观/扩展/系统 |
| 配置驱动 | 主题、插件、设置项 | 扩展（认证/存储/编辑器/搜索）皆可配 | 一切皆元数据 + 配置中心 |
| 核心差异 | 管理"文章/页面"固定模型 | 管理"知识库页面"固定模型 | **先定义模型，再管理任意体系** |

### 3.2 首次启动向导（5 步）

```
访问 http://服务器IP
   │  系统检测未初始化 → 重定向到 /setup
   ▼
┌──────────────────────────────────────────────┐
│ Step 1  环境自检                              │
│  · 数据库连通性 / 表结构迁移                   │
│  · 存储目录可写 / 依赖服务状态                 │
│  · 不通过则给出明确修复指引                    │
├──────────────────────────────────────────────┤
│ Step 2  站点配置                              │
│  · 站点名称、Logo、语言、时区                  │
│  · 访问地址、HTTPS 设置                        │
├──────────────────────────────────────────────┤
│ Step 3  管理员账号                            │
│  · 用户名 / 密码（强度校验）/ 邮箱             │
│  · 安全提醒：修改默认密钥                      │
├──────────────────────────────────────────────┤
│ Step 4  核心能力配置（像 Wiki.js 一样先配好）  │
│  · 文件存储：本地 / S3 / OSS / MinIO          │
│  · 认证方式：本地 / LDAP / OAuth / OIDC       │
│  · 邮件服务：SMTP 参数（用于通知与找回密码）    │
│  · 缓存：内存 / Redis                          │
├──────────────────────────────────────────────┤
│ Step 5  完成                                  │
│  · 写入初始化标记 → 生成初始菜单与权限          │
│  · 跳转控制台 + 新手引导清单                   │
└──────────────────────────────────────────────┘
```

### 3.3 向导状态机与断点续配

- 初始化状态持久化到 `sys_install_state` 表（步骤、已填数据、完成标记）。
- 未完成初始化时，所有管理接口强制重定向到 `/setup`（白名单：静态资源、setup API）。
- 向导支持**中断续配**：刷新页面或下次访问自动回到上次步骤。
- 完成后写入安装锁，向导入口关闭；如需重配走后台"系统设置"。

### 3.4 控制台与新手引导

进入后台后首先看到控制台，降低"配置完不知道干什么"的门槛：

| 区块 | 内容 |
| --- | --- |
| 概览 | 实体数、记录总数、用户数、近 7 日操作趋势 |
| 新手引导清单 | 创建第一个实体 → 添加字段 → 发布 → 配权限 → 邀请成员 |
| 快捷入口 | 新建实体、导入数据、主题设置、插件市场 |
| 动态 | 最近操作日志、系统通知 |

### 3.5 后台信息架构（配置即产品）

```
MetaDesk 后台
├── 控制台           概览 / 引导清单 / 动态
├── 内容             ← 各实体自动生成的数据管理入口
├── 元数据           实体 / 字段 / 关系 / 视图 / 动作 / 版本发布
├── 用户与权限       用户 / 角色 / 部门 / 岗位 / 权限项
├── 外观             主题 / 菜单 / 站点信息 / 国际化
├── 扩展             插件 / 存储驱动 / 认证驱动 / 通知渠道
└── 系统             系统配置 / 字典 / 日志 / 备份 / 健康检查
```

> **体验闭环**：安装向导完成"能跑起来"，元数据设计器完成"能管任何体系"，配置中心完成"随时能改"，插件系统完成"没有边界"。

### 3.6 关键设计约束

1. **零命令行配置**：部署者不需要编辑 `.env` 或配置文件即可完成基础配置；环境变量仅作为高级覆盖手段。
2. **向导可回滚**：任一步失败不写入半成品数据，事务保证原子性。
3. **默认安全**：管理员密码强制强度校验；初始化完成后提示修改 JWT 密钥。
4. **引导优先**：向导结束后直接给出"创建第一个实体"的引导，把用户带入核心价值路径。

---

## 4. 整体架构

### 3.1 分层架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端层                              │
│   Web 管理后台(React)   移动端(可选)   开放 API 消费者        │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS / REST
┌──────────────────────────▼──────────────────────────────────┐
│                        接入层                                │
│   Nginx(静态资源 + 反向代理)  网关(鉴权/限流/日志)            │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│                     应用服务层 (Go)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │ 元数据引擎│ │ 动态数据  │ │ 权限中心  │ │ 配置中心  │        │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │ 查询引擎  │ │ 审计中心  │ │ 文件服务  │ │ 插件运行时│        │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
│         通用能力：认证 / 校验 / 事务 / 缓存 / 事件总线         │
└──────────┬───────────────────────────┬──────────────────────┘
           │                           │
┌──────────▼──────────┐    ┌───────────▼──────────────────────┐
│   插件层 (可选)       │    │           数据层                  │
│  前端插件(bundle)     │    │  PostgreSQL(JSONB) / SQLite      │
│  后端插件(模块/WASM)  │    │  Redis(缓存/配置广播)             │
│  Hook 钩子订阅        │    │  对象存储(本地/S3/MinIO/OSS)      │
└─────────────────────┘    └──────────────────────────────────┘
```

### 3.2 技术栈选型

| 层次 | 技术 | 版本 | 选型理由 |
| --- | --- | --- | --- |
| 前端框架 | React + TypeScript | 18 + 5.x | 生态成熟、类型安全、组件化 |
| 构建工具 | Vite | 5.x | 启动快、配置简单 |
| UI 组件库 | Ant Design + Pro Components | 5.x | 企业级后台组件齐全，表格/表单契合元数据渲染 |
| 服务端状态 | TanStack Query | 5.x | 缓存、失效、重试开箱即用 |
| 客户端状态 | Zustand | 4.x | 轻量、无模板代码 |
| 路由 | React Router | 6.x | 支持动态路由注册 |
| 后端语言 | Go | 1.22+ | 高性能、单文件部署、适合网关与引擎 |
| Web 框架 | Gin | 1.9+ | 轻量、中间件生态丰富 |
| ORM | GORM | 1.25+ | 支持 JSONB、动态查询、SQLite 兼容 |
| 权限 | Casbin | 2.x | 成熟的 RBAC/ABAC 模型 |
| 配置 | Viper | 1.x | 多来源配置、环境变量覆盖 |
| 日志 | Zap | 1.x | 结构化高性能日志 |
| 认证 | JWT (golang-jwt) | 5.x | 无状态认证，access + refresh |
| 数据库 | PostgreSQL | 15+ | JSONB 是元数据引擎的关键基础设施 |
| 轻量数据库 | SQLite | 3.x | 单机零依赖部署场景 |
| 缓存 | Redis | 7.x | 缓存、配置广播、限流（可降级为内存） |
| 搜索 | 内置查询引擎 | - | 第一版基于 SQL/JSONB，可选接 Elasticsearch |
| 文档 | Swagger/OpenAPI | 3.0 | 自动生成 API 文档 |
| 部署 | Docker + Docker Compose | - | 一键部署、依赖隔离 |

> **数据库说明**：用户已授权我选型。采用 **PostgreSQL 为主、SQLite 为轻量备选**。PostgreSQL 的 JSONB + GIN 索引是元数据引擎灵活性和性能的关键；SQLite 用于"下载即用、零依赖"的极简部署场景。通过 GORM 抽象层屏蔽差异。

### 3.3 部署形态

| 形态 | 适用场景 | 依赖 |
| --- | --- | --- |
| Docker Compose（推荐） | 绝大多数自建用户 | Docker |
| 单机二进制 + 脚本 | 无 Docker 环境 | 仅 PostgreSQL/SQLite |
| 前后端分离部署 | 已有 nginx/CDN | 自带数据库 |
| Kubernetes（预留） | 规模化/高可用 | K8s 集群 |

---

## 5. 元数据模型设计（核心）

本章是整个系统的灵魂。所有"管理任何体系"的能力都源于此。

### 4.1 元模型全景

```
App（应用）
  │
  ├── Entity（实体）                ← 业务对象
  │     ├── Field（字段）× N         ← 属性定义
  │     ├── Relation（关系）× N      ← 与其他实体的关联
  │     ├── View（视图）× N          ← 列表/表单/详情布局
  │     └── Action（动作）× N        ← 可执行操作
  │
  └── Page（页面）                  ← 自定义页面
        └── Component（组件树）      ← 低代码编排
```

### 4.2 实体（Entity）

一个实体代表一类可被管理的业务对象，是对现实世界的抽象。

**关键属性：**

| 属性 | 说明 | 示例 |
| --- | --- | --- |
| code | 实体唯一编码（用于 API 路径） | `customer` |
| name | 显示名称 | `客户` |
| table_name | 物理表名（自动生成） | `md_data_customer` |
| primary_field | 主键字段 code | `id` |
| title_field | 列表/下拉展示字段 | `name` |
| is_system | 是否系统内置（不可删除） | `false` |
| is_tree | 是否树形结构（如部门、分类） | `false` |
| status | 状态：草稿/已发布 | `published` |
| options | 扩展配置（JSON） | 见下文 |

**实体 options 示例：**

```json
{
  "softDelete": true,
  "timestamps": true,
  "audit": true,
  "orderField": "sort",
  "rowPermission": "dept",
  "icon": "TeamOutlined",
  "description": "客户档案"
}
```

### 4.3 字段（Field）

字段定义实体的属性，是元数据中最精细、最关键的部分。

**字段类型系统：**

| 类别 | 类型 | 说明 |
| --- | --- | --- |
| 基础 | `string` `text` `integer` `number` `boolean` | 标量类型 |
| 时间 | `date` `datetime` `time` | 日期时间 |
| 选择 | `enum` `dict` `multiselect` | 枚举 / 字典 / 多选 |
| 关联 | `reference` `references` | 单选 / 多选关联其他实体 |
| 媒体 | `file` `image` | 文件 / 图片 |
| 复杂 | `json` `array` `richtext` | 结构化 / 数组 / 富文本 |
| 计算 | `formula` `autoNumber` | 公式 / 自动编号 |

**字段定义示例：**

```json
{
  "code": "amount",
  "name": "金额",
  "type": "number",
  "required": true,
  "default": 0,
  "validation": { "min": 0, "max": 99999999, "precision": 2 },
  "widget": "InputNumber",
  "visible": true,
  "editable": true,
  "listVisible": true,
  "searchable": true,
  "sort": 10
}
```

**关联字段示例：**

```json
{
  "code": "owner_id",
  "name": "负责人",
  "type": "reference",
  "refEntity": "user",
  "refField": "name",
  "widget": "Select"
}
```

### 4.4 关系（Relation）

| 类型 | 标识 | 存储方式 |
| --- | --- | --- |
| 一对一 | `one2one` | 外键字段 |
| 多对一 | `many2one` | 外键字段（最常见） |
| 一对多 | `one2many` | 反向引用 |
| 多对多 | `many2many` | 中间表 |

### 4.5 视图（View）

视图定义实体的呈现与交互方式，是低代码配置的核心载体。

| 视图类型 | 说明 | 可配置项 |
| --- | --- | --- |
| `list` | 列表页 | 列、筛选、排序、批量操作、行操作 |
| `form` | 表单页 | 分组、字段布局、联动规则、校验 |
| `detail` | 详情页 | 字段展示、关联tab、操作区 |

**列表视图配置示例：**

```json
{
  "type": "list",
  "columns": ["name", "amount", "owner_id", "status", "created_at"],
  "filters": ["status", "owner_id", "created_at"],
  "defaultSort": { "field": "created_at", "order": "desc" },
  "pageSize": 20,
  "rowActions": ["edit", "delete"],
  "batchActions": ["delete", "export"]
}
```

### 4.6 动作（Action）

动作扩展实体的行为边界。

| 类型 | 说明 |
| --- | --- |
| `builtin` | 内置 CRUD、导入导出、批量操作 |
| `api` | 调用外部/内部 API |
| `script` | 执行脚本（沙箱） |
| `workflow` | 触发工作流（预留） |

### 4.7 元数据版本与发布

- 元数据修改先进入**草稿**，点击**发布**后生效。
- 每次发布生成版本号，支持**回滚**到历史版本。
- 运行时读取已发布版本，配置变更通过事件总线通知各节点刷新缓存。

### 4.8 动态表单渲染链路

```
元数据 Field 定义
   ↓ 转换
JSON Schema（统一中间格式）
   ↓ 渲染引擎
Ant Design 表单组件（Input/Select/DatePicker/...）
   ↓ 校验
前端校验 + 后端二次校验
   ↓ 提交
动态数据 API
```

> **关键设计**：前端与后端共享同一份"字段 Schema"，保证校验规则、选项来源、显示逻辑一致。

---

## 6. 动态数据引擎

动态数据引擎负责把元数据"翻译"为可执行的数据库操作与 API。

### 5.1 存储方案决策

业务数据如何落库，是元数据系统的核心难题。三种候选方案对比：

| 方案 | 优点 | 缺点 | 结论 |
| --- | --- | --- | --- |
| A. 动态建表（一实体一表） | 查询性能最好、类型直观 | DDL 频繁变更、迁移复杂、SQLite 兼容差 | 不采用 |
| B. EAV（实体-属性-值） | 极度灵活 | 查询性能差、SQL 复杂、索引困难 | 不采用 |
| C. JSONB 统一表（推荐） | 灵活、无需 DDL、GIN 索引强、跨库兼容 | 需精心设计索引 | **采用** |

**最终方案：JSONB 统一数据表 + 表达式索引。**

- 所有实体数据存入 `md_data` 表，通过 `entity_code` 区分。
- 核心固定列（`id`、`entity_code`、`created_at`、`updated_at`、`created_by`、`deleted_at`）用于通用查询与审计。
- 业务字段全部存于 `payload JSONB` 列。
- 高频查询字段由系统在字段设为 `searchable: true` 时自动创建 **表达式索引 / GIN 索引**。

```sql
-- 统一数据表
CREATE TABLE md_data (
  id           BIGSERIAL PRIMARY KEY,
  entity_code  VARCHAR(64) NOT NULL,
  payload      JSONB NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by   BIGINT,
  updated_by   BIGINT,
  deleted_at   TIMESTAMPTZ
);
CREATE INDEX idx_md_data_entity ON md_data(entity_code);
CREATE INDEX idx_md_data_payload ON md_data USING GIN(payload jsonb_path_ops);
-- 按字段自动创建的表达式索引示例：
CREATE INDEX idx_md_data_customer_status
  ON md_data((payload->>'status')) WHERE entity_code = 'customer';
```

> **SQLite 降级**：`payload` 存为 TEXT（JSON 字符串），用 JSON1 扩展查询；高频字段通过生成列（generated column）建索引。功能一致，性能略低。

### 5.2 通用查询引擎

前端把查询意图编码为结构化查询对象（QO），后端解析为 SQL：

```json
{
  "entity": "customer",
  "fields": ["id", "name", "amount", "status"],
  "filter": {
    "and": [
      { "field": "status", "op": "eq", "value": "active" },
      { "field": "amount", "op": "gte", "value": 1000 },
      { "or": [
        { "field": "name", "op": "contains", "value": "张" },
        { "field": "name", "op": "contains", "value": "李" }
      ]}
    ]
  },
  "sort": [{ "field": "created_at", "order": "desc" }],
  "page": 1,
  "size": 20
}
```

**支持的操作符：** `eq` `ne` `gt` `gte` `lt` `lte` `contains` `notContains` `in` `notIn` `isNull` `notNull` `between`。

**引擎处理流程：**

```
查询对象 QO
   ↓ 1. 权限过滤（注入数据行权限条件）
带权限的 QO
   ↓ 2. 字段映射（code → JSONB 路径）
内部查询描述
   ↓ 3. SQL 生成（参数化，防注入）
SQL + 参数
   ↓ 4. 执行 + 结果裁剪（字段权限脱敏）
响应数据
```

### 5.3 校验引擎

- 提交数据时，后端根据字段 Schema 执行二次校验（类型、必填、范围、枚举、正则、唯一性）。
- 前端校验用于即时反馈，后端校验是安全底线，二者规则来自同一 Schema。
- 校验失败返回结构化错误，前端自动定位到对应字段。

### 5.4 钩子与副作用

数据变更时触发事件（`before_create`、`after_create`、`before_update`、`after_update`、`before_delete`、`after_delete`），供插件订阅实现审计、通知、同步等横切逻辑。

---

## 7. 权限与组织模块

### 6.1 权限模型：RBAC + 数据权限 + 字段权限

采用 Casbin 实现主体-角色-权限模型，并叠加两层细粒度控制。

```
用户(User) ──多对多── 角色(Role) ──多对多── 权限(Permission)
   │                                        │
   └──属于── 部门(Dept) / 岗位(Position)      └── 类型：
                                              菜单 / 按钮 / 实体 / 字段 / 数据行
```

### 6.2 组织模型

- **部门（Dept）**：树形结构，支持层级数据权限。
- **岗位（Position）**：用户可拥有多个岗位。
- **用户（User）**：认证主体，归属部门，可分配多角色。

### 6.3 四类权限

| 权限类型 | 粒度 | 示例 |
| --- | --- | --- |
| 菜单权限 | 路由/菜单可见性 | 能否看到"客户管理"菜单 |
| 按钮权限 | 页面操作 | 能否点击"删除""导出" |
| 字段权限 | 字段级 | 手机号对某角色脱敏、成本价不可见 |
| 数据行权限 | 记录级 | 只能看本人/本部门/全部数据 |

### 6.4 数据行权限规则

预置 5 级范围，并支持自定义表达式：

| 范围 | 说明 |
| --- | --- |
| `all` | 全部数据 |
| `dept_and_below` | 本部门及下级 |
| `dept` | 仅本部门 |
| `self_and_below` | 本人及下级 |
| `self` | 仅本人 |
| `custom` | 自定义条件表达式 |

自定义表达式示例：`payload.department_id == user.deptId && payload.amount < user.quota`

**实现方式**：查询引擎在生成 SQL 前，将当前用户的数据权限条件自动注入到 `filter` 中，用户无感知。

### 6.5 字段级脱敏

对标记为敏感的字段（手机号、身份证、金额），按角色应用脱敏策略：

```json
{ "field": "phone", "mask": "phone" }   // 138****5678
{ "field": "idcard", "mask": "idcard" } // 110***********1234
{ "field": "cost", "policy": "hidden" } // 完全不可见
```

---

## 8. 动态配置模块

### 7.1 配置分类

| 分类 | 内容 | 存储 |
| --- | --- | --- |
| 系统配置 | 站点名称、logo、上传限制、邮件服务 | `sys_config` |
| 字典 | 通用选项（状态、类型、地区） | `sys_dict` / `sys_dict_item` |
| 菜单 | 菜单名称、图标、排序、路由 | `sys_menu` |
| 主题 | 主色、布局、暗色模式 | `sys_theme` |
| 国际化 | 多语言词条 | `sys_i18n` |

### 7.2 配置即时生效机制

```
后台修改配置
   ↓ 写入数据库 + 递增配置版本号
发布配置变更事件（事件总线 / Redis PubSub）
   ↓ 各服务节点收到事件 → 刷新本地缓存
前端下次请求配置接口 → 拿到新版本 → 局部更新 UI
```

- 服务端用内存缓存 + 版本号，避免每次查库。
- Redis 不可用时降级为本机内存广播（单机）或轮询版本号（多机）。
- 前端通过 TanStack Query 的配置查询 + 定时失效，实现准实时更新。

### 7.3 配置优先级

```
命令行参数 > 环境变量 > 数据库配置 > 配置文件 > 内置默认值
```

> 数据库配置可通过后台可视化修改，这是"下载后自己配置、自由度高"的关键落点。

---

## 9. 运维与审计模块

### 8.1 日志体系

| 日志 | 记录内容 | 用途 |
| --- | --- | --- |
| 登录日志 | 登录时间、IP、UA、结果、失败原因 | 安全审计 |
| 操作日志 | 操作人、时间、对象、动作、前后值 diff、IP、UA | 追责与回滚 |
| 访问日志 | 请求路径、方法、耗时、状态码 | 性能分析 |

**操作日志 diff 示例：**

```json
{
  "entity": "customer",
  "action": "update",
  "recordId": 1024,
  "before": { "status": "active", "amount": 1000 },
  "after":  { "status": "inactive", "amount": 2000 },
  "changes": [
    { "field": "status", "from": "active", "to": "inactive" },
    { "field": "amount", "from": 1000, "to": 2000 }
  ]
}
```

### 8.2 文件服务

- 统一文件接口，存储后端可插拔：本地磁盘 / S3 / MinIO / 阿里云 OSS。
- 上传自动鉴权、类型白名单、大小限制、病毒扫描钩子（插件）。
- 文件元数据入库，支持按实体字段关联。

### 8.3 通知中心

- 渠道：站内信、邮件、Webhook（钉钉/飞书/企业微信）。
- 触发：事件订阅（如"客户创建后通知负责人"）。

### 8.4 可观测性

- 健康检查：`GET /health`（存活）、`GET /ready`（就绪）。
- 指标：`GET /metrics`（Prometheus 格式），含 QPS、延迟、错误率、缓存命中率。
- 结构化日志：Zap 输出 JSON，便于采集。

---

## 10. 插件系统设计

插件是突破"配置边界"的扩展手段，让自由度接近无限。

### 9.1 插件架构

```
插件包 Plugin
├── manifest.json        ← 插件清单（ID、版本、依赖、扩展点声明）
├── backend/             ← 后端扩展（Go 模块 / WASM）
│   └── hooks.go         ← 钩子实现
└── frontend/            ← 前端扩展（UMD/ESM bundle）
    └── index.js         ← 组件与扩展点注册
```

### 9.2 插件清单示例

```json
{
  "id": "com.example.approval",
  "name": "审批流插件",
  "version": "1.0.0",
  "minPlatformVersion": "0.1.0",
  "dependencies": [],
  "backend": { "entry": "hooks.so", "hooks": ["after_create"] },
  "frontend": { "entry": "index.js", "extensionPoints": ["entity.list.toolbar"] },
  "permissions": ["entity:order:update"]
}
```

### 9.3 后端扩展机制

| 方案 | 说明 | 适用 |
| --- | --- | --- |
| 编译期注册 | 插件作为 Go module 编译进主程序 | 稳定、高性能（推荐起步） |
| 钩子 + HTTP 回调 | 插件独立进程，主程序通过 HTTP 调用 | 语言无关、隔离好 |
| WASM 沙箱 | 插件编译为 WASM，安全沙箱执行 | 高安全、跨语言（演进方向） |

> 起步采用**编译期注册 + 钩子**，降低复杂度；后续演进 WASM 沙箱支持第三方插件安全运行。

### 9.4 前端扩展机制

- **扩展点（Extension Point）**：平台在关键位置预留插槽，如 `entity.list.toolbar`、`entity.form.beforeFields`、`app.menu.bottom`。
- 插件在 manifest 声明要挂载的扩展点，运行时动态加载 bundle 并注册组件。
- 通过 Module Federation 或动态 import 加载，支持热插拔。

### 9.5 插件生命周期

```
上传 → 校验(依赖/版本/权限) → 安装 → 启用 → 运行 → 禁用 → 卸载
                                    ↑___________↓
                                      升级
```

- 安装前校验依赖与平台版本，避免不兼容。
- 插件权限受平台统一权限体系约束，最小权限原则。
- 插件市场（预留）：后续可支持在线安装社区插件。

---

## 11. 前端架构

### 10.1 目录结构

```
web/
├── src/
│   ├── app/                 # 应用入口、路由、Provider
│   ├── layout/              # 整体布局（侧边栏、顶栏、内容区）
│   ├── pages/               # 页面
│   │   ├── login/           # 登录
│   │   ├── dashboard/       # 首页
│   │   ├── entity/          # 元数据驱动通用页面（列表/表单/详情）
│   │   ├── meta/            # 元数据设计器（实体/字段/视图）
│   │   └── system/          # 系统管理（用户/角色/部门/配置/日志）
│   ├── components/          # 通用组件
│   │   ├── render/          # Schema 渲染引擎（核心）
│   │   │   ├── FormRenderer.tsx
│   │   │   ├── TableRenderer.tsx
│   │   │   └── fields/      # 各字段类型组件
│   │   └── business/        # 业务组件
│   ├── hooks/               # 自定义 hooks
│   ├── services/            # API 请求封装
│   ├── stores/              # Zustand 状态（用户、权限、主题）
│   ├── types/               # TypeScript 类型定义
│   ├── utils/               # 工具函数
│   └── plugin/              # 插件运行时、扩展点注册
└── vite.config.ts
```

### 10.2 Schema 渲染引擎（前端核心）

前端不是为每个实体写页面，而是用一套引擎渲染所有实体页面：

```
路由 /entity/:code
   ↓ 拉取实体元数据（字段 + 视图配置）
生成统一 Schema
   ↓ FormRenderer / TableRenderer
渲染列表、表单、详情
   ↓ 统一提交到动态数据 API
```

**优势：** 新增一个业务实体 = 后台配置几张表，前端零改动。

### 10.3 权限的前端落地

- 路由守卫：根据菜单权限动态生成可访问路由。
- 按钮权限：`<Auth code="customer:delete">` 组件包裹操作按钮。
- 字段权限：渲染引擎根据字段权限控制显示/只读/脱敏。

### 10.4 主题与国际化

- Ant Design `ConfigProvider` + CSS 变量实现主题切换（含暗色模式）。
- i18n 词条后台可配，前端按需加载语言包。

---

## 12. 后端架构

### 11.1 分层设计

```
handler（HTTP 接入、参数校验、响应封装）
   ↓
service（业务逻辑、事务编排）
   ↓
repository（数据访问、GORM 查询）
   ↓
model / entity（数据结构）
```

横切关注点（认证、鉴权、日志、限流、事务）通过 Gin 中间件实现。

### 11.2 动态路由注册

- 系统启动时加载已发布的实体元数据。
- 为每个实体注册通用路由：`/api/data/:entityCode`（GET/POST/PUT/DELETE）。
- 元数据发布变更时，热更新路由表，无需重启。

### 11.3 模块划分

| 模块 | 职责 |
| --- | --- |
| `meta` | 元数据 CRUD、发布、版本管理 |
| `data` | 动态数据 CRUD、查询引擎、校验 |
| `auth` | 认证、JWT、登录 |
| `rbac` | 用户/角色/部门/权限、Casbin 策略 |
| `config` | 配置中心、字典、主题、i18n |
| `audit` | 日志、操作 diff、指标 |
| `file` | 文件存储抽象 |
| `notify` | 通知渠道 |
| `plugin` | 插件加载、钩子、扩展点 |
| `event` | 事件总线（进程内 + Redis） |

### 11.4 关键技术点

- **事务**：数据变更 + 操作日志写入同一事务，保证一致性。
- **缓存**：元数据、配置、权限策略缓存于内存，版本号失效。
- **并发**：元数据发布用乐观锁（版本号），避免并发覆盖。

---

## 13. 数据库设计

### 12.1 核心表清单

| 表名 | 说明 | 类别 |
| --- | --- | --- |
| `sys_user` | 用户 | 组织权限 |
| `sys_role` | 角色 | 组织权限 |
| `sys_dept` | 部门（树形） | 组织权限 |
| `sys_position` | 岗位 | 组织权限 |
| `sys_user_role` | 用户-角色关联 | 组织权限 |
| `sys_permission` | 权限项 | 组织权限 |
| `sys_role_permission` | 角色-权限关联 | 组织权限 |
| `md_app` | 应用 | 元数据 |
| `md_entity` | 实体定义 | 元数据 |
| `md_field` | 字段定义 | 元数据 |
| `md_relation` | 关系定义 | 元数据 |
| `md_view` | 视图定义 | 元数据 |
| `md_action` | 动作定义 | 元数据 |
| `md_version` | 元数据版本 | 元数据 |
| `md_data` | 统一业务数据表 | 数据 |
| `sys_config` | 系统配置 | 配置 |
| `sys_dict` / `sys_dict_item` | 字典 | 配置 |
| `sys_menu` | 菜单 | 配置 |
| `sys_theme` | 主题 | 配置 |
| `sys_i18n` | 国际化 | 配置 |
| `sys_login_log` | 登录日志 | 审计 |
| `sys_operation_log` | 操作日志 | 审计 |
| `sys_access_log` | 访问日志 | 审计 |
| `sys_file` | 文件元数据 | 运维 |
| `sys_notification` | 通知 | 运维 |
| `sys_plugin` | 插件记录 | 扩展 |

### 12.2 关键表 DDL 示例

```sql
-- 用户
CREATE TABLE sys_user (
  id          BIGSERIAL PRIMARY KEY,
  username    VARCHAR(64) UNIQUE NOT NULL,
  password    VARCHAR(128) NOT NULL,       -- bcrypt 哈希
  nickname    VARCHAR(64),
  email       VARCHAR(128),
  phone       VARCHAR(32),
  dept_id     BIGINT,
  status      SMALLINT DEFAULT 1,          -- 1启用 0禁用
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);

-- 实体定义
CREATE TABLE md_entity (
  id           BIGSERIAL PRIMARY KEY,
  app_id       BIGINT NOT NULL,
  code         VARCHAR(64) NOT NULL,
  name         VARCHAR(128) NOT NULL,
  table_name   VARCHAR(64),
  title_field  VARCHAR(64) DEFAULT 'id',
  is_system    BOOLEAN DEFAULT false,
  is_tree      BOOLEAN DEFAULT false,
  status       VARCHAR(16) DEFAULT 'draft', -- draft/published
  options      JSONB DEFAULT '{}',
  version      INT DEFAULT 1,
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now(),
  UNIQUE(app_id, code)
);

-- 字段定义
CREATE TABLE md_field (
  id          BIGSERIAL PRIMARY KEY,
  entity_id   BIGINT NOT NULL,
  code        VARCHAR(64) NOT NULL,
  name        VARCHAR(128) NOT NULL,
  type        VARCHAR(32) NOT NULL,
  required    BOOLEAN DEFAULT false,
  default_val JSONB,
  options     JSONB DEFAULT '{}',          -- 校验/关联/显示规则
  sort        INT DEFAULT 0,
  status      SMALLINT DEFAULT 1,
  UNIQUE(entity_id, code)
);

-- 操作日志
CREATE TABLE sys_operation_log (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT,
  module      VARCHAR(64),
  action      VARCHAR(32),
  entity_code VARCHAR(64),
  record_id   BIGINT,
  diff        JSONB,
  ip          VARCHAR(64),
  user_agent  TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_oplog_created ON sys_operation_log(created_at);
CREATE INDEX idx_oplog_user ON sys_operation_log(user_id);
```

---

## 14. API 设计规范

### 13.1 通用约定

- RESTful 风格，JSON 交互，UTF-8。
- 统一响应结构：

```json
{
  "code": 0,
  "message": "ok",
  "data": { },
  "traceId": "9f2c1a...",
  "timestamp": 1730000000
}
```

- `code = 0` 表示成功，非 0 为业务错误码。
- 分页响应：`{ list: [], total: 100, page: 1, size: 20 }`。

### 13.2 认证

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/auth/login` | POST | 登录，返回 access + refresh token |
| `/api/auth/refresh` | POST | 刷新 token |
| `/api/auth/logout` | POST | 登出 |
| `/api/auth/profile` | GET | 当前用户信息 |

### 13.3 元数据 API

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/meta/entities` | GET/POST | 实体列表/创建 |
| `/api/meta/entities/:id` | GET/PUT/DELETE | 实体详情/更新/删除 |
| `/api/meta/entities/:id/fields` | GET/POST | 字段管理 |
| `/api/meta/entities/:code/publish` | POST | 发布（生成版本） |
| `/api/meta/entities/:code/rollback` | POST | 回滚版本 |

### 13.4 动态数据 API

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/data/:entity` | GET | 查询列表（带 QO 参数） |
| `/api/data/:entity` | POST | 创建记录 |
| `/api/data/:entity/:id` | GET | 查询详情 |
| `/api/data/:entity/:id` | PUT | 更新记录 |
| `/api/data/:entity/:id` | DELETE | 删除记录 |
| `/api/data/:entity/batch` | POST | 批量操作 |
| `/api/data/:entity/import` | POST | 导入 |
| `/api/data/:entity/export` | GET | 导出 |

### 13.5 其他 API

- 权限：`/api/rbac/*`（用户、角色、部门、权限分配）
- 配置：`/api/config/*`（系统配置、字典、菜单、主题、i18n）
- 审计：`/api/audit/logs/*`
- 文件：`/api/files/*`（上传、下载、删除）
- 插件：`/api/plugins/*`（安装、启用、禁用、卸载）
- 系统：`/health`、`/ready`、`/metrics`

完整 API 通过 Swagger/OpenAPI 自动生成文档。

---

## 15. 部署与配置

### 14.1 Docker Compose 一键部署（推荐）

```yaml
version: "3.8"
services:
  api:
    image: metadesk/api:latest
    env_file: .env
    depends_on: [db, redis]
    ports: ["8080:8080"]
  web:
    image: metadesk/web:latest
    ports: ["80:80"]
    depends_on: [api]
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: metadesk
      POSTGRES_USER: metadesk
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes: ["pgdata:/var/lib/postgresql/data"]
  redis:
    image: redis:7-alpine
volumes:
  pgdata:
```

### 14.2 环境变量（.env）

```env
MD_DB_DRIVER=postgres
MD_DB_DSN=host=db user=metadesk password=xxx dbname=metadesk port=5432 sslmode=disable
MD_REDIS_ADDR=redis:6379
MD_JWT_SECRET=please-change-me
MD_FILE_STORAGE=local
MD_FILE_LOCAL_PATH=/data/uploads
MD_LOG_LEVEL=info
MD_SERVER_PORT=8080
```

### 14.3 首次启动流程

```
1. cp .env.example .env 并修改密钥
2. docker compose up -d
3. 访问 http://服务器IP，进入初始化向导
4. 创建管理员账号
5. 进入后台，开始定义实体与配置
```

### 14.4 升级与回滚

- 镜像版本化，升级前自动备份数据库。
- 配置/元数据版本化，支持回滚。
- 提供备份/恢复脚本。

---

## 16. 安全设计

| 风险 | 防护措施 |
| --- | --- |
| 身份伪造 | JWT 签名 + 短有效期 access + refresh + 登出黑名单 |
| 密码泄露 | bcrypt 哈希，禁止明文存储 |
| SQL 注入 | 全参数化查询，QO 字段白名单映射 |
| XSS | 前端转义、富文本白名单、CSP 策略 |
| CSRF | Token 校验 + SameSite Cookie |
| 越权 | RBAC + 数据行权限 + 字段权限三层校验 |
| 敏感信息泄露 | 字段脱敏、日志脱敏、HTTPS 强制 |
| 暴力破解 | 登录限流、失败锁定、验证码（可选） |
| 恶意文件 | 类型白名单、大小限制、隔离存储、扫描钩子 |
| 插件风险 | 权限最小化、清单校验、沙箱演进 |
| 配置误操作 | 配置版本化 + 回滚 + 操作审计 |

> 默认安全：默认启用鉴权，禁止匿名访问管理接口；JWT 密钥必须由部署者修改。

---

## 17. 项目目录结构

```
metadesk/
├── api/                     # 后端 Go 服务
│   ├── cmd/                 # 入口
│   ├── internal/
│   │   ├── handler/         # HTTP 层
│   │   ├── service/         # 业务层
│   │   ├── repository/      # 数据层
│   │   ├── engine/          # 元数据引擎、查询引擎、校验引擎
│   │   ├── model/           # 数据结构
│   │   ├── middleware/      # 中间件
│   │   └── module/          # 各业务模块
│   ├── migrations/          # 数据库迁移
│   ├── go.mod
│   └── Dockerfile
├── web/                     # 前端 React 应用（结构见 10.1）
│   └── Dockerfile
├── plugins/                 # 示例插件
│   └── example/
├── deploy/                  # 部署配置
│   ├── docker-compose.yml
│   ├── .env.example
│   └── scripts/             # 备份、恢复、部署脚本
├── docs/                    # 文档
│   ├── DESIGN.md            # 本设计文档
│   ├── API.md
│   ├── DEPLOY.md
│   └── CONTRIBUTING.md
├── .github/                 # CI/CD、Issue/PR 模板
├── LICENSE                  # MIT
├── README.md
└── Makefile
```

---

## 18. 开发路线图

| 阶段 | 目标 | 关键交付 | 优先级 |
| --- | --- | --- | --- |
| **Phase 0** | 基础框架 + 开箱向导 | 前后端骨架、认证、统一响应、日志、Docker Compose、**浏览器初始化向导 5 步** | P0 |
| **Phase 1** | 元数据引擎 MVP | 实体/字段元数据、发布、JSONB 数据表、通用 CRUD API | P0 |
| **Phase 2** | Schema 渲染 | 列表/表单/详情渲染引擎、元数据设计器 | P0 |
| **Phase 3** | 权限与组织 | 用户/角色/部门、RBAC、菜单与按钮权限 | P0 |
| **Phase 4** | 数据权限与字段权限 | 行级权限注入、字段脱敏 | P1 |
| **Phase 5** | 动态配置 | 系统配置、字典、菜单、主题、即时生效 | P1 |
| **Phase 6** | 运维审计 | 操作/登录/访问日志、文件服务、通知、监控 | P1 |
| **Phase 7** | 插件系统 | 扩展点、钩子、插件安装与生命周期 | P2 |
| **Phase 8** | 生态与文档 | 示例实体、插件示例、完整文档、站点 | P2 |
| **未来** | 增强 | WASM 插件、工作流、Elasticsearch、K8s、插件市场 | P3 |

> 第一版聚焦 Phase 0–3（可运行的元数据驱动 MVP），其中 Phase 0 必须交付"浏览器初始化向导"，确保像 Halo / Wiki.js 一样下载后即可配置使用，符合"先出设计方案 + 模块优先级 + 上来先配置"的确认结果。

---

## 19. 开源运营规范

- **协议**：MIT（已在需求中确认），保留版权声明。
- **README**：中英双语，含特性、截图、快速开始、架构、贡献指引。
- **CONTRIBUTING.md**：分支策略、提交规范（Conventional Commits）、PR 流程。
- **CODE_OF_CONDUCT.md**：社区行为准则。
- **Issue 模板**：Bug 报告、功能建议。
- **PR 模板**：变更说明、测试、关联 Issue。
- **CI/CD**：GitHub Actions —— 代码检查（golangci-lint、ESLint）、测试、构建镜像、发版。
- **版本号**：语义化版本 SemVer（如 v0.1.0）。
- **文档站**：可选，用 VitePress 搭建。

---

## 20. 关键决策与权衡

| 决策点 | 选择 | 理由 | 代价 |
| --- | --- | --- | --- |
| 架构路线 | 融合式，元数据驱动为主 | 兼顾自由度与开箱即用 | 复杂度高于单一框架 |
| 数据存储 | JSONB 统一表 | 灵活、免 DDL、易扩展 | 需精心设计索引 |
| 主数据库 | PostgreSQL | JSONB 能力强 | 部署者需准备 PG；提供 SQLite 降级 |
| 后端插件 | 编译期注册起步 | 稳定、低复杂度 | 第三方插件需重编译；演进 WASM |
| 前端渲染 | Schema 驱动 | 新增实体零前端改动 | 渲染引擎开发量大 |
| 权限 | Casbin + 自定义数据权限 | 成熟 + 灵活 | 策略需缓存优化 |
| 配置生效 | 版本 + 事件广播 | 准实时、可回滚 | 多机需 Redis |
| 范围控制 | 先做 MVP | 快速验证、可持续迭代 | 高级能力延后 |

---

## 21. 快速开始（设计目标）

> 以下为设计完成后的目标体验，用于验收标准参考。

```bash
# 1. 获取代码
git clone https://github.com/<your-org>/metadesk.git
cd metadesk

# 2. 一键启动
cp deploy/.env.example deploy/.env
# 修改 .env 中的 MD_JWT_SECRET 等密钥
docker compose -f deploy/docker-compose.yml up -d

# 3. 初始化
# 浏览器访问 http://服务器IP → 创建管理员账号

# 4. 创建第一个业务实体
# 后台 → 元数据 → 新建实体"设备" → 添加字段(名称/编号/状态/负责人)
# → 发布 → 菜单自动生成 → 立即可用 CRUD 与界面

# 5. 配置权限
# 系统管理 → 角色 → 分配"设备"实体的菜单/按钮/字段/数据权限
```

**验收标准：** 完成第 4 步后，无需写任何代码，即可对"设备"进行增删改查，拥有列表页、表单页、详情页，并可配置权限。

---

> **文档版本**：v0.1　|　最后更新：2026-11-26　|　下一步：方案评审 → 确认后进入 Phase 0 开发


