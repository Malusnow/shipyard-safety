# 船舶修造厂危险作业许可与隐患闭环系统 — 系统概要设计

版本 1.0；依据 `01-prd.md`、`02-database-design.md` 和现有 `database/schema.sql`。

本文包含后续模块的目标架构，目录及职责不代表功能均已实现；当前实现范围与验证状态见 [progress.md](progress.md)。

## 1. 技术架构

采用 B/S、前后端分离、模块化单体。前端 React + TypeScript + Vite + Ant Design + React Router + TanStack Query + Zustand + Axios + Day.js；后端 NestJS + TypeScript + mysql2/promise + JWT + bcrypt；数据库 MySQL 8.0.46。使用 REST JSON 接口，不引入 ORM、Redis 或微服务。

```mermaid
flowchart LR
 Browser[React 浏览器应用] -->|HTTP /api| Controller[NestJS Controller + Guard]
 Controller --> Service[业务 Service]
 Service --> Repository[Repository]
 Repository -->|参数化 SQL / 连接池| DB[(MySQL)]
```

开发环境沿用已验证的 Vite `/api` 代理和后端数据库连接；部署时使用同源反向代理及 HTTPS。数据库及 JWT 配置通过环境变量提供，不提交真实密码、密钥或 token。

## 2. 模块职责

| 模块 | 职责 | 数据表 |
|---|---|---|
| auth | 登录、当前身份、个人密码修改 | users、roles |
| users | 用户创建、查询、角色分配、停用、重置密码 | users、roles |
| basic-data | 类别、地点维护及可选项 | work_types、work_locations |
| permits | 申请、审批、作业执行、状态转换、审批历史 | work_permits、approval_records |
| hazards | 隐患登记、任务分配、整改与复查 | hazards、rectifications、reinspection_records |
| statistics | 角色工作台及安全统计 | 现有业务表，只读 |

审批与作业执行作为 permits 内的业务行为，不独立拆分为重复的 CRUD 模块。统计不修改业务数据。跨模块事务由发起业务行为的 Service 统一管理；模块间共享必要的 Repository，不互相调用 Controller，不循环依赖 Service。

## 3. 后端目录

```text
backend/src/
  main.ts
  app.module.ts
  config/
  database/               # mysql2 pool、事务辅助函数
  common/
    guards/              # JWT、角色校验
    decorators/          # CurrentUser、Roles
    filters/             # 异常响应
    interceptors/        # 成功响应
  modules/
    auth/                # auth.controller/service/repository、DTO
    users/               # controller/service/repository、DTO
    basic-data/
    permits/
    hazards/
    statistics/
```

各业务模块按需要建立 `*.controller.ts`、`*.service.ts`、`*.repository.ts`、`*.module.ts` 和 `dto/`；不为无独立数据访问的模块强制建立 Repository。

- Controller：接收请求、DTO 校验、调用 Service；不写 SQL。
- Service：权限、数据归属、状态校验、事务及业务规则。
- Repository：参数化 SQL、行数据映射；接受事务连接，不自行决定业务状态。
- Database：连接池与事务生命周期。一次事务内全部 SQL 使用同一连接，失败回滚，finally 释放。

### 3.1 并发及安全

认证 Guard 验证 JWT 后按 sub 查询当前用户及角色，停用用户拒绝访问；角色 Guard 校验接口级权限，Service 校验具体记录归属。涉及作业与隐患的写入先锁作业行再锁隐患行（SELECT ... FOR UPDATE），使用锁定读检查当前状态及未关闭隐患；多行按 ID 顺序锁定。用户停用/角色调整与任务分配、申请创建等操作须协调锁定相关用户行并检查最新任务和角色，避免并发留下无人负责的任务；出现死锁回滚并提示重试。禁止直接更新通用 status 字段绕过动作接口。密码哈希不进入响应或日志。

## 4. 前端目录与状态

```text
frontend/src/
  app/                   # Router、routes.config、Providers、应用启动
  layouts/               # MainLayout、Sidebar、Header
  features/
    auth/
    users/
    basic-data/
    permits/
    hazards/
    statistics/
  shared/
    api/                 # Axios 实例、响应解包与错误处理
    components/          # 通用状态标签、分页等
    types/
  stores/                # 登录凭据等客户端状态
```

feature 内按需要划分 pages、components、api、hooks、types，不强制每个目录都存在。页面负责查询与动作编排；表格及表单通过 props 接收数据和回调；请求函数只处理 HTTP。TanStack Query 管理用户信息、业务列表与详情等服务端状态；Zustand 仅管理 token，并使用 sessionStorage 持久化；表单状态留在 Ant Design Form，避免重复保存同一业务数据。菜单来源于前端路由配置，不作为服务端状态缓存。

## 5. 公共布局、角色菜单与路由

当前采用前端统一的 `app/routes.config.tsx`，每项声明路径、页面组件、菜单名称、允许角色及可选的 `hidden`。Router 注册全部配置路由，Sidebar 按当前用户角色过滤同一配置，RequireRole 使用对应配置的角色列表校验页面访问；无权限的菜单隐藏，直接访问已注册但无权限的页面显示 403。隐藏路由不显示于侧边栏，仍进行角色校验。当前不新增、不调用后端 `/auth/menus` 接口，不使用后端 ROLE_MENUS 或前端 pageRegistry；此前需求及接口设计中的服务端菜单描述以本节当前方案为准。

统一 MainLayout + Header + Sidebar + Outlet。RequireAuth 通过 `/auth/me` 获取最新用户并由 TanStack Query 缓存，通过 Outlet context 传给 MainLayout；MainLayout 读取该用户并向下级 Outlet 继续传递，供 RequireRole 和页面使用，不重复发起用户查询。MainLayout 通过 props 向 Header 传递姓名、角色和折叠、退出回调，向 Sidebar 传递角色与折叠状态。折叠状态由 MainLayout 的 useState 管理；菜单选中项直接根据当前路径推导。依赖方向为 Router → MainLayout、路由配置，Sidebar → 路由配置，路由配置 → 页面组件；页面组件不反向依赖 Router 或布局。

登录成功缓存返回的用户并保存 token，进入工作台；刷新时通过 `/auth/me` 恢复身份后渲染受保护路由。退出或受保护请求返回 401 时取消查询、清除 token 和 Query 缓存；登录接口的 401 仅显示登录错误。前端角色校验只控制页面与交互，后端每次请求仍根据数据库中的最新角色和启用状态授权，不依赖前端配置。

| 角色 | 可见菜单（路径） |
|---|---|
| 全部 | 工作台 `/dashboard`；个人中心 `/profile`（Header 入口） |
| WORKER | 我的申请 `/permits/mine`；新建申请 `/permits/create`；我的整改 `/hazards/tasks` |
| APPROVER | 待审批 `/permits/pending`；审批历史 `/permits/approvals` |
| SAFETY_MANAGER | 作业监管 `/permits/monitor`；隐患管理 `/hazards`；整改复查 `/hazards/review`；类别 `/basic-data/types`；地点 `/basic-data/locations`；统计 `/statistics` |
| ADMIN | 用户管理 `/users`；角色查看 `/roles` |

业务角色共享隐藏详情路由 `/permits/:id`、`/hazards/:id`，访问具体记录仍由后端授权。不同场景列表复用 PermitTable、HazardTable，页面独立负责查询参数与操作；详情复用基本信息和历史组件，审批/整改/复查使用独立表单，避免一个组件承载所有角色逻辑。

## 6. 数据流示例：提交作业申请

PermitCreatePage 渲染 PermitForm 并传入 onSubmit；Form 校验后调用回调 → useMutation 调用 createPermit → Axios 附带 JWT → Controller 校验 DTO → Service 校验身份、类别地点及时间 → Repository INSERT → MySQL 返回 insertId → Service 读取新记录并返回 → Axios 解包 → mutation onSuccess 失效 permits 列表及 dashboard 缓存，跳转详情 → useQuery 请求详情并渲染。失败时保留表单内容，显示错误；提交期间禁用按钮。

## 7. 开发与测试顺序

1. 公共数据库事务、响应、鉴权；初始化 admin；登录/me、前端统一路由与角色菜单、公共布局联调。
2. 用户管理、基础数据管理。
3. 作业创建、列表、详情、编辑和重新提交。
4. 审批及隐患登记；分配、整改、复查闭环。
5. 作业执行、人工管控和异常状态；统计与工作台。

每个模块按 `04-api-design.md` 实现 DTO → Controller → Service → Repository，先验证接口再联调页面。测试正常路径、无权访问、非法状态及并发重复提交。审批、复查等事务测试覆盖回滚。详细组件设计随模块开发补充，不预先编写全量实现文档。

## 8. 实现取舍

保持 9 张表；无完整暂停历史、申请快照、整改期限、动态权限配置。JWT 为短期访问 token，不新增刷新 token 表；前端使用 sessionStorage 保存 token（教学简化，存在 XSS 风险），不使用持久化 localStorage；密码修改不承诺撤销所有已签发 token，过期前仍可能有效。生产级会话撤销及实际安全合规不属于本期。具体接口契约见下一份文档。
