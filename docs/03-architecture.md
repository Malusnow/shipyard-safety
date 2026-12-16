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
| dashboard | 四角色工作台概览与待办数量 | 现有业务表，只读 |
| statistics | 安全统计分析 | 现有业务表，只读 |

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

### 5.1 现状与本次范围

当前代码采用前端统一的 `app/routes.config.tsx`，Router 注册全部配置路由，Sidebar 按当前角色过滤同一配置，RequireRole 使用对应配置的角色列表校验页面访问。菜单现已支持独立一级菜单与包含二级页面的分组。保留全部现有 URL、页面组件、叶子路由角色权限、登录与 403 机制，不修改后端接口和数据库。

PRD 第 2.4、2.10 节及 API 文档的 `/auth/menus` 仍描述服务端菜单，与现有实现存在差异。沿用本节既有决策：不新增、不调用 `/auth/menus`，不使用后端 ROLE_MENUS 或前端 pageRegistry；本次仅记录差异，不修改其他设计文档的接口契约。

### 5.2 四种角色的完整菜单

表中“→”表示一级分组下的二级菜单；分组自身无页面、无 URL。未标注分组的项目为独立一级菜单，顺序即展示顺序。

| 角色 | 侧边栏菜单结构 |
|---|---|
| WORKER（作业人员） | 工作台 `/dashboard`；作业申请 → 我的申请 `/permits/mine`、新建申请 `/permits/create`；我的整改 `/hazards/tasks` |
| APPROVER（审批员） | 工作台 `/dashboard`；作业审批 → 待审批 `/permits/pending`、审批历史 `/permits/approvals` |
| SAFETY_MANAGER（安全管理员） | 工作台 `/dashboard`；作业监管 `/permits/monitor`；隐患治理 → 隐患管理 `/hazards`、整改复查 `/hazards/review`；基础数据 → 作业类别 `/basic-data/types`、作业地点 `/basic-data/locations`；统计分析 `/statistics` |
| ADMIN（系统管理员） | 工作台 `/dashboard`；用户管理 `/users`；角色查看 `/roles` |

全部角色的个人中心 `/profile` 保留 Header 入口，不出现在侧边栏。业务角色 WORKER、APPROVER、SAFETY_MANAGER 继续共享隐藏详情路由 `/permits/:id`、`/hazards/:id`；ADMIN 不增加业务权限。菜单分组只组织已有页面，不增加历史整改等当前未配置的页面。

### 5.3 统一配置数据结构

采用页面项与分组项的判别联合；仅顶层允许分组，`children` 只能包含页面项，从类型上限定两级。页面项沿用现有字段并增加 `kind`，隐藏详情页可声明按角色区分的 `activeMenuByRole`。分组不声明路径、组件或角色，权限完全取自页面项，避免重复维护。

```tsx
type RoleCode = CurrentUser['roleCode'];

interface PageRoute {
  kind: 'page';
  path: string;
  title: string;
  component: ComponentType<{ title: string }>;
  roles: RoleCode[];
  hidden?: boolean;
  icon?: ReactNode;
  activeMenuByRole?: Partial<Record<RoleCode, string>>;
}

interface MenuGroup {
  kind: 'group';
  key: string; // 使用 menu: 前缀，与页面路径区分
  title: string;
  icon?: ReactNode;
  children: PageRoute[];
}

type AppRoute = PageRoute | MenuGroup;

export const appRoutes: AppRoute[] = [
  {
    kind: 'page', path: '/dashboard', title: '工作台',
    component: HomePage, roles: allRoles,
  },
  {
    kind: 'group', key: 'menu:basic-data', title: '基础数据',
    children: [
      {
        kind: 'page', path: '/basic-data/types', title: '作业类别',
        component: PagePlaceholder, roles: ['SAFETY_MANAGER'],
      },
      {
        kind: 'page', path: '/basic-data/locations', title: '作业地点',
        component: PagePlaceholder, roles: ['SAFETY_MANAGER'],
      },
    ],
  },
  {
    kind: 'page', path: '/permits/:id', title: '作业详情',
    component: PagePlaceholder,
    roles: ['WORKER', 'APPROVER', 'SAFETY_MANAGER'], hidden: true,
    activeMenuByRole: {
      WORKER: '/permits/mine',
      APPROVER: '/permits/pending',
      SAFETY_MANAGER: '/permits/monitor',
    },
  },
  // 其余页面和分组按 5.2 节配置，原有页面组件及 roles 不变。
];
```

其他分组 key 分别为 `menu:permit-application`、`menu:permit-approval`、`menu:hazard-management`。ADMIN 已实现的用户管理和角色查看保留为独立一级菜单，不增加系统管理分组。页面路径作为叶子菜单 key；分组 key 仅用于展开收起，不参与导航。

隐藏路由菜单归属统一在同一配置声明：

| 隐藏路由 | WORKER | APPROVER | SAFETY_MANAGER | ADMIN |
|---|---|---|---|---|
| `/permits/:id` | `/permits/mine` | `/permits/pending` | `/permits/monitor` | 无权限 |
| `/hazards/:id` | `/hazards/tasks` | `/permits/approvals` | `/hazards` | 无权限 |
| `/profile` | 不选中菜单 | 不选中菜单 | 不选中菜单 | 不选中菜单 |

申请详情优先使用 React Router location state 的 `permitFrom` 保留进入来源（本人申请、新建、待审批、审批历史、全厂列表）。Sidebar 仅在来源为当前角色可见的申请菜单时采用；详情返回入口也限制在当前角色对应的来源页面。刷新和前进后退沿用浏览器路由 state，不增加全局状态。直接访问或来源不适用时按上表的默认归属定位；隐患详情仍使用原默认规则。导航来源不改变详情数据权限。

### 5.4 路由注册、权限过滤与菜单生成的数据流

1. `routes.config.tsx` 声明全部页面及两级菜单组织，是页面注册、菜单组织与页面角色权限的唯一配置来源。
2. 从 `appRoutes` 通过一次 `flatMap` 提取页面：独立页面直接保留，分组取 `children`。结果 `pageRoutes` 是派生数据，不单独维护；不递归。
3. Router 遍历全部 `pageRoutes` 注册原路径，每个页面继续由 `RequireRole roles={roles}` 包裹。不能按当前角色过滤路由注册，否则越权直达会丢失现有 403 行为。分组不生成 Route，也不增加 URL 层级。
4. Sidebar 从 `appRoutes` 生成 Ant Design `Menu.items`：独立页面检查 `!hidden && roles.includes(role)`；分组对 children 做相同过滤，过滤后为空则移除分组。分组生成带 `children` 的原生 SubMenu 项，不使用 `type: 'group'` 的静态分组标题。
5. URL 定位使用 React Router `matchRoutes` 对全部 `pageRoutes` 做完整路径匹配，沿用静态路径优先于动态路径的规则，避免 `/permits/create`、`/hazards/review` 等被详情模式误匹配。普通可见页面以自身 path 选中；隐藏申请详情优先读取可用的 `permitFrom`，否则读取当前角色的 `activeMenuByRole`。无权限、无归属或归属不可见时 `selectedKeys=[]`，不使用字符串前缀猜测菜单。
6. 从过滤后的两级菜单查找选中项所属分组，得到当前分组 key。首次加载、刷新、URL 切换及角色变化时展开该分组；用户仍可手动收起当前分组。使用原生 `selectedKeys`、`openKeys`、`onOpenChange` 控制选中和展开；仅在 Sidebar 使用 React State 保存用户展开操作，不将可推导的选中项存入状态。
7. MainLayout 保留原有 Sider 折叠状态。Sidebar 折叠时交由 Ant Design 呈现子菜单浮层，避免将内联展开 key 强制灌入浮层；恢复展开时还原用户展开项，并展开当前 URL 所属分组。展开 key 仅保留当前可见分组，不跨角色残留。

统一 MainLayout + Header + Sidebar + Outlet。RequireAuth 通过 `/auth/me` 获取最新用户并由 TanStack Query 缓存，通过 Outlet context 传给 MainLayout；MainLayout 读取该用户并向下级 Outlet 继续传递，供 RequireRole 和页面使用，不重复发起用户查询。MainLayout 通过 props 向 Header 传递姓名、角色和折叠、退出回调，向 Sidebar 传递角色与折叠状态。依赖方向为 Router → MainLayout、路由配置，Sidebar → 路由配置，路由配置 → 页面组件；页面组件不反向依赖 Router 或布局。

登录成功缓存返回的用户并保存 token，进入工作台；刷新时通过 `/auth/me` 恢复身份后渲染受保护路由。退出或受保护请求返回 401 时取消查询、清除 token 和 Query 缓存；登录接口的 401 仅显示登录错误。前端角色校验只控制页面与交互，后端每次请求仍根据数据库中的最新角色和启用状态授权，不依赖前端配置。访问具体记录仍由后端校验归属。

不同场景列表复用 PermitTable、HazardTable，页面独立负责查询参数与操作；详情复用基本信息和历史组件，审批/整改/复查使用独立表单，避免一个组件承载所有角色逻辑。

### 5.5 实现文件与验证范围

| 文件 | 本次职责 |
|---|---|
| `docs/03-architecture.md` | 同步菜单结构、配置类型、数据流和实现边界 |
| `frontend/src/app/routes.config.tsx` | 新增页面/分组联合类型、重组菜单、声明隐藏页归属，导出派生 pageRoutes |
| `frontend/src/app/router.tsx` | 改为遍历 pageRoutes，保留 RequireAuth、RequireRole 及原有路由行为 |
| `frontend/src/layouts/Sidebar.tsx` | 生成原生二级 Menu，过滤权限与空组，实现 URL 定位和展开收起 |

不新增通用递归菜单工具、自定义 Hook、全局状态、依赖、菜单接口或数据库结构；RequireAuth、RequireRole、MainLayout、Header 及页面组件无需修改。

已通过前端类型检查及构建（`npm run build`）、lint（`npm run lint`）和 `git diff --check`。临时脚本对比修改前后全部 17 个页面的路径、标题、组件、角色及 hidden 配置，确认保持不变；使用真实 React Router 匹配和模拟 React State 检查四种角色菜单、空组过滤、静态与动态路径匹配、隐藏详情及个人中心定位、手动收起和折叠恢复逻辑。脚本未引入项目依赖或测试框架。

尚未进行浏览器端交互验收：需进一步检查原生子菜单浮层、刷新/前进后退、真实折叠动画及越权直达 403 的完整页面行为。构建通过，但 Vite 仍提示产物 chunk 超过 500 kB；本次未扩展到代码拆分。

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

## 9. 申请与审批后端实现（2026-12-15）

`permits` 模块包含申请 Controller、本人审批历史 Controller、PermitsService、PermitsRepository、DTO 和明确的响应类型。审批仍作为申请业务动作，不拆分审批 Service 或通用工作流。

`hazards` 本阶段仅注册并导出 HazardsRepository，负责关联隐患读取、未关闭隐患锁定检查及审批隐患插入，不注册任何隐患 Controller 或闭环业务 Service。审批事务由 PermitsService 组织。UsersModule 导出已有 UsersRepository；BasicDataModule 导出两个 Repository 并补充基础数据行锁查询，供创建申请协调并发。

写事务先锁当前用户并复核身份，再锁申请、隐患；新申请按用户、类别、地点顺序加锁。申请状态直接取锁定读结果，避免事务内先前身份查询建立的普通读快照导致读取旧状态；名称子查询不额外锁定申请人和基础数据。数据库 CHECK、外键和触发器继续保证底层完整性，不引入额外表或通用 Repository。

本阶段停止在申请与审批：含撤回、取消及审批隐患登记，不实现作业执行、巡查、整改、复查、统计和前端。具体验证情况见 progress.md。


## 10. 申请与审批前端（2026-12-15）

- `features/permits/` 按既有用户管理、基础数据管理方式组织：六个 Page 编排场景；查询 Hook 管理申请列表、详情和本人审批历史；申请 mutation Hook 管理新建、编辑、撤回、取消及重提，审批使用独立 mutation Hook。表单与表格配置独立，不引入通用工作流或 CRUD 抽象。
- 三个申请列表共用 PermitFilterForm、PermitTable 与 permit-columns；待审批固定 PENDING。本人的审批历史按审批记录分页，单独使用 ApprovalFilterForm 和 approval-columns。安全管理员的作业监管入口本阶段仅实现全厂申请只读查询。
- 三种业务角色共用 PermitDetailPage、PermitInfo、ApprovalHistory 和 PermitHazards。后端决定数据范围，审批员非待审批详情只展示返回的本人审批记录。关联隐患仅在申请详情展示当前信息及状态，不连接尚未实现的隐患详情或闭环接口。
- PermitForm 共用新建与编辑字段，编辑由 PermitEditModal 承载，类别地点只读、只提交变化字段；编辑保存不自动重提。ApprovalForm 内通过 Form.List 登记零至多条隐患；退回切换为批准时卸载隐患输入区并由 Form 保留内容，不校验隐藏字段；批准请求显式仅发送 result、opinion，切回退回恢复原输入。
- 全部时间固定按 Asia/Shanghai 输入及展示，Day.js 使用既有 utc/timezone 插件；传输 ISO UTC，精确到秒。没有草稿、附件、申请快照或额外状态管理。
- Query key 为 `['permits', token, 'list', params]`、`['permits', token, 'detail', id]`、`['approvals', token, params]`；启用选项由 basic-data 模块的 options API/查询 Hook 提供，使用现有资源 key 前缀。所有查询传入 AbortSignal，不自动重试；用户身份沿用 Outlet context。
- 写成功失效会话内申请列表及详情；审批另失效本人审批历史，不乐观推进状态。不将 Permit 动作响应作为完整详情写缓存。403刷新身份，409/404刷新申请数据，401沿用公共请求层；写回调在异步刷新前后核对当前 Token。
- 完整调用链：筛选/分页 → Page 参数 → Query Hook → 模块 API → 公共 Axios → 既有 Controller → Service → Repository → MySQL → 响应解包 → Query 缓存 → 页面；表单/确认框 → mutation Hook → 同一后端链 → 缓存失效 → 详情刷新、关闭编辑弹窗或新建跳转。
- 修改现有 routes.config 注册实际页面、Sidebar 读取导航来源，以及 basic-data 选项请求与 Hook；不修改 Router、认证流程、后端、数据库和接口契约。不接入工作台统计或后续执行、巡查、整改、复查动作。

验证与未验证事项见 progress.md 的申请与审批前端实施记录。

## 11. 作业执行与监管后端（2026-12-16）

PermitsController/PermitsService 补齐 start、complete、suspend、resume、terminate；Repository 使用明确 SQL 同步写状态、实际时间及最近管控信息，不引入通用工作流。开始及恢复检查许可窗口；完成必须确认清理且无未关闭隐患，过期仍允许记录实际完成。暂停和终止不受隐患或过期阻断。

HazardsModule 注册 HazardsController、HazardsService，POST /hazards 仅登记作业巡查隐患。全部隐患必须关联作业，仅 APPROVAL/WORK_PATROL，地点从锁定的作业取得。审批隐患仍由审批事务写入。分配整改复查、独立隐患查询接口暂不实现。

PermitsDataModule 只注册并导出 PermitsRepository，供 PermitsModule 和 HazardsModule 共用，避免模块循环；不增加业务中间层。HazardsRepository 的写入字段类型归属 hazards，不依赖审批 DTO。

调用链：JWT/角色 Guard → Controller/DTO → PermitsService 或 HazardsService → Users/Permits/Hazards Repository → MySQL。写入先锁操作者并复核身份，再锁作业，需要阻断隐患时按 ID 锁隐患；使用锁定读最新状态，取得所需锁后判断许可时间。巡查与可选暂停共用事务连接，失败整体回滚；完成与巡查通过作业行锁串行。已有查询、统一响应和并发错误映射继续复用。

本阶段只同步前端隐患类型和来源文案，不开发执行监管交互；隐患均进入待分配状态，闭环功能仍留后续。

## 12. 作业执行与监管前端（2026-12-16）

- 沿用申请详情及监管列表，不新增路由。详情页协调查询、执行/巡查 mutation 与弹窗；PermitExecutionPanel 展示实际时间、最近管控信息及按角色/状态/许可窗口/未关闭隐患计算的入口。面板每秒更新当前时间以同步窗口边界，不推进持久化状态。
- PermitExecutionModal 负责完成清理确认及暂停/恢复/终止原因；PermitPatrolModal 固定当前作业及地点，一次登记一条隐患。仅作业中可主动选择同时暂停，明确选择后发送 suspendPermit=true 和 reason；取消选择后不发送原因。重大隐患仅提示现场安全要求，不自动暂停。
- usePermitExecutionMutation 和 usePermitPatrolMutation 通过 permits API 与 permit-patrol API 使用公共 Axios。成功失效当前 token 下 permits 列表与详情，再关闭弹窗；不乐观更新，不把部分动作响应覆盖完整详情。403 刷新身份，409/404 刷新作业，401 复用统一请求层；异步回调沿用 token 核对。请求及必要刷新期间禁用写操作，失败保留表单。
- 服务端状态属于 TanStack Query；身份来自 Outlet context；当前弹窗与操作属于 React State，输入属于 Ant Design Form。不增加全局状态或通用工作流。监管列表仅额外展示实际起止时间，所有写操作在详情进行。
- Permit 查询保留 lastControlBy，补充 nullable lastControlByName/lastControlByEmployeeNo，界面显示姓名（工号）。普通查询 LEFT JOIN users；锁定查询用现有标量子查询方式取管控人字段，保留原作业锁范围。无记录时两字段为 null，不增加数据库字段或独立接口。


## 隐患管理后端（2026-12-16）

扩展既有 hazards Controller/DTO/Service/Repository：列表、详情、人员选项、首次分配和重新分配。Controller 使用现有 JWT/Roles Guard、严格 DTO 和异常过滤器；Service 组织权限、历史可见范围及事务；Repository 实现参数化 SQL、分页、锁定读和数据映射。UsersRepository 新增仅返回启用作业人员姓名、工号和ID的分页方法，用户管理接口仍仅 ADMIN 可用。

复用现有 UsersModule、PermitsDataModule、DatabaseService.transaction，无新模块、依赖或通用工作流。写入依次锁定用户、作业、隐患，校验最新身份、状态及当前责任人。首次与重新分配共用必要内部逻辑，调用入口独立；同人重分配不写入。详情从授权隐患取得作业上下文，读取允许的整改复查历史，不调用完整 permits 详情造成重复查询。普通读不加写锁。

已有审批和巡查登记保持原调用链；共享隐患映射补齐人员姓名和工号。本阶段不修改前端，不实现整改提交、复查写入或增加数据库结构。


## 整改与复查后端实现（2026-12-16）

沿用 hazards Controller → DTO → Service → Repository。新增 POST /hazards/:id/rectifications（WORKER）和 POST /hazards/:id/reinspections（SAFETY_MANAGER），复用现有严格校验、JWT/Roles Guard、DatabaseService.transaction 和 ApiExceptionFilter。Service 复核身份、当前责任人、状态和整改轮次；Repository 参数化插入历史及更新隐患。用户→作业→隐患→整改/复查记录依次锁定，同一事务连接原子提交；不新增通用动作层、模块或依赖。

待复查列表使用现有 GET /hazards 的状态筛选；历史继续使用 GET /hazards/:id，不重复查询完整作业详情，不扩展已有历史权限。整改失败复查后保留责任人；通过只关闭隐患，不更新作业和审批。当前阶段仅后端，前端整改提交及复查入口留待后续。

### 工作台后端（2026-12-16）

dashboard 独立于 statistics，Controller 接收当前鉴权用户并拒绝查询参数，Service 直接按四角色分支，Repository 对现有表条件聚合。系统管理员仅查 users；其他角色各执行两次聚合，同表指标合并，无业务列表加载、策略框架、缓存或事务锁。调用链：JwtAuthGuard（数据库最新身份）→ RolesGuard → DashboardController → DashboardService → DashboardRepository → DatabaseService → MySQL。返回 roleCode/counts，不返回导航；计数口径见 API 第6节。多查询不承诺同一事务快照，业务操作继续由原接口校验。


## 统计分析后端（2026-12-16）

独立statistics模块仅提供GET /api/statistics/overview，限SAFETY_MANAGER。调用链为JwtAuthGuard（最新身份）→RolesGuard→StatisticsController/StatisticsQuery→StatisticsService→StatisticsRepository→DatabaseService.readSnapshot→MySQL。沿用严格DTO、统一成功响应和ApiExceptionFilter。app.module注册模块，不依赖dashboard或业务写Service，不修改已有业务规则。

statistics.dto校验日期格式/粒度，Service校验成对日期及范围、生成上海默认日期、转换UTC边界并补齐聚合时间桶；Repository执行六条参数化聚合并映射数值/null；types定义结构化响应；module组合鉴权与数据库依赖。数据库同连接显式REPEATABLE READ只读一致性快照覆盖整个聚合响应，不加业务行锁，不依赖服务器默认隔离级别。Service不遍历业务明细做统计，无通用统计引擎、缓存、定时任务或新增依赖。工作台继续负责当前状态及待办，统计仅提供日期范围趋势、分布及当前闭环效率；详细口径见API第6.1节。
