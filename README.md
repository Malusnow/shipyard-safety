# 船舶修造厂危险作业许可与隐患闭环系统

面向单个船舶修造厂的内部管理系统，用于《计算机软件综合课程设计》。采用前后端分离架构，将危险作业许可与隐患整改关联管理。

## 项目背景与目标

船舶修造涉及动火、高处、有限空间等危险作业。申请、审批、巡查和整改信息分散时，容易出现审批难以追溯、整改责任不明确和处理进度不透明的问题。

本项目提供以下能力：

- 作业申请、现场检查与审批、撤回与重新提交，以及作业开始、暂停、恢复、完成和异常终止。
- 隐患登记、责任分配、整改提交、复查与关闭，保留多轮审批、整改和复查记录。
- 员工账号、固定角色权限、作业类别和作业地点管理。
- 按角色展示工作台，提供作业与隐患趋势、分布及闭环效率统计。

系统采用单角色 RBAC：

| 角色                          | 主要职责                                         |
| ----------------------------- | ------------------------------------------------ |
| 作业人员 `WORKER`           | 申请和执行本人作业，处理分配给自己的整改任务     |
| 审批员 `APPROVER`           | 作业前检查、审批及登记审批阶段隐患               |
| 安全管理员 `SAFETY_MANAGER` | 作业监管、巡查、隐患分配与复查、基础数据和统计   |
| 系统管理员 `ADMIN`          | 员工账号与角色管理，不默认拥有业务审批或监管权限 |

## 技术栈

版本取自当前项目依赖声明，具体安装版本以各目录的 `package-lock.json` 为准。

| 层次       | 技术                                                                  |
| ---------- | --------------------------------------------------------------------- |
| 前端       | React 19、TypeScript 6、Vite 8、Ant Design 6、React Router 7          |
| 状态与请求 | TanStack Query 5（服务端状态）、Zustand 5（登录凭据）、Axios          |
| 时间与图表 | Day.js、ECharts 6                                                     |
| 后端       | NestJS 11、TypeScript 5、Express、class-validator / class-transformer |
| 认证       | JWT、bcryptjs 密码哈希                                                |
| 数据库     | MySQL 8.0.46、InnoDB、utf8mb4、mysql2/promise 参数化 SQL              |
| 开发与测试 | npm、ESLint、Prettier、Jest、Supertest                                |

后端调用链为 `Controller → Service → Repository → MySQL`，Service 处理权限、业务状态与事务。前端页面通过业务 API 请求层调用公共 Axios 实例，由 TanStack Query 管理查询结果。项目暂未使用 ORM、Redis 或微服务。

## 目录结构

```text
shipyard-safety/
├── backend/                 # NestJS API；独立安装依赖、运行命令
│   ├── .env.example         # 后端配置模板
│   └── src/
│       ├── common/          # 鉴权、角色、响应及异常处理
│       ├── database/        # 数据库连接、事务及管理员初始化
│       └── modules/         # 认证、用户、基础数据、作业、隐患、工作台、统计
├── frontend/                # React 应用；独立安装依赖、运行命令
│   └── src/
│       ├── app/             # 路由、角色菜单配置与应用入口
│       ├── features/        # 按业务组织的页面、组件及请求层
│       ├── layouts/         # 公共布局
│       └── shared/          # 公共请求及组件
├── database/
│   ├── schema.sql           # 首次安装的表、视图、触发器
│   └── seed.sql             # 可选的基础数据示例
└── docs/                    # 需求、数据库、架构、API 与开发进度
```

## 环境与配置

### 本地环境要求

- Windows（下文使用 PowerShell）或 Linux（Bash）。
- Node.js 24.x、随 Node.js 安装的 npm；该版本满足当前前后端构建及 lint 工具的 Node 要求。
- MySQL 8.0.46，数据库服务已启动，`mysql` 客户端已加入 `PATH`。

项目根目录没有统一的 npm 启动脚本，前后端需要分别安装和启动。

### 后端环境变量

在 `backend` 目录复制 `.env.example` 为 `.env` 后填写。NestJS 从当前工作目录读取 `.env`，后端命令在 `backend` 内执行

| 配置项                | 示例值 / 默认行为               | 说明                                                     |
| --------------------- | ------------------------------- | -------------------------------------------------------- |
| `PORT`              | `3000`；未设置时默认 `3000` | 后端 HTTP 端口                                           |
| `DB_HOST`           | `127.0.0.1`                   | 数据库地址，必填                                         |
| `DB_PORT`           | `3306`                        | 数据库端口，必填                                         |
| `DB_USER`           | 自行填写                        | 数据库用户名，必填                                       |
| `DB_PASSWORD`       | 自行填写                        | 数据库密码，需配置该项                                   |
| `DB_NAME`           | `shipyard_safety`             | 数据库名称，必填                                         |
| `JWT_SECRET`        | 自行生成                        | JWT 签名密钥，使用非空随机值                             |
| `ADMIN_EMPLOYEE_NO` | 模板为 `admin`                | 初始化管理员工号，非空白、最多 32 字符                   |
| `ADMIN_REAL_NAME`   | 模板为 `系统管理员`           | 初始化管理员姓名，非空白、最多 50 字符                   |
| `ADMIN_PASSWORD`    | 自行设置                        | 初始化密码，至少 8 字符、非全空白且 UTF-8 不超过 72 字节 |

`ADMIN_*` 仅供 `npm run db:seed` 使用。模板中的 `ADMIN_PASSWORD=12345678` 是示例值，应在初始化前更换。可用以下命令生成随机 JWT 密钥，将输出填入 `JWT_SECRET`：

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

**当前配置限制：** `.env.example` 中的 `JWT_EXPIRES_IN` 尚未被代码读取，JWT 有效期固定为 3600 秒，修改该变量不会生效。连接池上限固定为 10，连接时区为 UTC，未提供对应环境变量。

### 前端与时区

- 公共 Axios 请求地址固定为 `/api`，当前没有读取 `VITE_*` 环境变量。
- `frontend/vite.config.ts` 将开发环境 `/api` 请求代理至 `http://localhost:3000`。若修改后端端口，需要同步修改该代理目标并重启 Vite。
- Vite 开发服务通常使用 `5173` 端口；端口被占用时，以终端实际输出的地址为准。可通过 `npm run dev -- --port 5174` 指定端口。
- 业务时间按 `Asia/Shanghai` 输入和展示，通过 UTC 时间传输，统计自然日也按上海时区计算。

## 本地运行

以下步骤假设已获取代码，终端位于项目根目录。首次建库需要具有建库、建表、创建视图和触发器权限的 MySQL 账号。

### 1. 创建数据库并导入结构（Windows / Linux 通用）

在项目根目录启动 MySQL 客户端，按提示输入数据库密码：

```sh
mysql --default-character-set=utf8mb4 -h 127.0.0.1 -P 3306 -u root -p
```

在 MySQL 提示符中执行：

```sql
CREATE DATABASE shipyard_safety CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SOURCE database/schema.sql;
EXIT;
```

`schema.sql` 不创建数据库，内部固定使用 `USE shipyard_safety`；请先创建上述数据库。该脚本应仅在空库中执行一次，重复导入会因已有对象报错。如果从其他目录运行客户端，请在 `SOURCE` 后使用脚本绝对路径；Windows 路径使用 `/`，例如 `SOURCE C:/projects/shipyard-safety/database/schema.sql;`。

### 2. 安装依赖并准备配置

Windows（PowerShell）：

```powershell
cd backend
npm ci
Copy-Item .env.example .env
notepad .env
cd ../frontend
npm ci
cd ..
```

Linux（Bash）：

```bash
cd backend
npm ci
cp .env.example .env
nano .env
cd ../frontend
npm ci
cd ..
```

已有 `.env` 时跳过复制，只补充缺少的配置；Linux 可使用其他文本编辑器。填写数据库连接、随机 JWT 密钥和初始管理员信息后再继续。

### 3. 初始化角色与管理员（Windows / Linux 通用）

```sh
cd backend
npm run db:seed
cd ..
```

该脚本补齐四个固定角色，并以 bcryptjs 哈希创建启用的管理员账号。可重复运行；指定工号已存在时保留其原姓名、密码、角色和状态，修改 `.env` 再运行不会重置已有账号密码。

此脚本不创建表、不初始化作业类别和地点。无需先执行 `database/seed.sql`。如需导入示例类别和地点，可在项目根目录重新进入 MySQL 客户端执行：

```sql
SOURCE database/seed.sql;
EXIT;
```

该 SQL 会补齐角色和示例基础数据；常规执行时不会创建管理员，因为未设置 `@admin_hash`。管理员统一按上面的 `npm run db:seed` 初始化。

### 4. 启动前后端（Windows / Linux 通用）

打开两个终端，分别从项目根目录执行，保持两个进程运行。

终端一，启动后端：

```sh
cd backend
npm run start:dev
```

终端二，启动前端：

```sh
cd frontend
npm run dev
```

浏览器访问 Vite 输出的地址，通常为 [http://localhost:5173](http://localhost:5173)。后端接口前缀为 [http://localhost:3000/api](http://localhost:3000/api)，前端开发请求通过 Vite 代理转发。

使用 `ADMIN_EMPLOYEE_NO` 和初始化时的 `ADMIN_PASSWORD` 登录。管理员在“用户管理”创建作业人员、审批员和安全管理员账号。使用安全管理员维护作业类别和地点（若未导入示例数据），之后作业人员即可提交申请并由对应角色完成审批与隐患闭环流程。停止服务时在各终端按 `Ctrl+C`。

### 常见启动问题

| 现象                                    | 检查方法                                        |
| --------------------------------------- | ----------------------------------------------- |
| `node`、`npm` 或 `mysql` 无法识别 | 确认安装及 `PATH`，安装后重新打开终端         |
| PowerShell 阻止执行 `npm.ps1`         | 可将文中 `npm` 改为 `npm.cmd` 执行          |
| 数据库连接拒绝或认证失败                | 检查 MySQL 服务、端口和 `.env` 数据库账号密码 |
| 数据库或表不存在                        | 先建库并导入 `schema.sql`，核对 `DB_NAME`   |
| 后端报告缺少配置                        | 确认在 `backend` 目录运行且已填写 `.env`    |
| 前端 `/api` 代理连接失败              | 确认后端已启动，代理目标端口与 `PORT` 一致    |
| 管理员看不到申请或监管菜单              | 各角色权限独立，使用对应业务角色账号登录        |

## 构建与验证命令

在 `backend` 目录：

```sh
npm run build
npx tsc --noEmit
npm test -- --runInBand
npm run test:e2e -- --runInBand
```

部分端到端测试依赖真实 MySQL 和本地 HTTP 监听环境，运行前阅读 `backend/test/` 中对应测试的准备与清理逻辑。

在 `frontend` 目录：

```sh
npm run build
npm run lint
```

前端构建包含 TypeScript 检查，产物位于 `frontend/dist`；后端产物位于 `backend/dist`，构建后可在 `backend` 运行 `npm run start:prod`。

`npm run preview` 仅用于预览前端构建产物，当前仅配置了开发服务的 API 代理。完整部署时需配置 Web 服务的 SPA 路由回退，并将 `/api` 反向代理到后端；直接打开 `dist/index.html` 不构成完整运行环境。

## 设计文档与实现说明

- [业务需求与规则](docs/01-prd.md)
- [数据库设计](docs/02-database-design.md)
- [系统架构](docs/03-architecture.md)
- [API 接口设计](docs/04-api-design.md)
- [实际数据库结构](database/schema.sql)
- [开发进度及各阶段验证范围](docs/progress.md)

当前实现遵循架构文档第 5 节，由前端 `frontend/src/app/routes.config.tsx` 统一声明路由、菜单与角色过滤，不调用原定接口api/menu。后端对每次请求独立鉴权。
