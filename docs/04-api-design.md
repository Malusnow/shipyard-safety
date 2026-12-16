# 船舶修造厂危险作业许可与隐患闭环系统 — API 接口设计

版本 1.0；以已初始化的 `database/schema.sql` 为字段与状态基线。接口是开发契约，各模块的实现与验证状态见 `progress.md`。

## 1. 公共约定

- Base URL：`/api`。JSON 请求与响应；除 login 外均使用 `Authorization: Bearer <token>`（现有 health 接口保留公开，仅返回健康状态）。
- API 使用 camelCase，Repository 映射 SQL snake_case；ID 为正整数。时间采用 ISO 8601（含时区），后端统一 UTC 写入 DATETIME、读取时明确 UTC 并序列化为 ISO；前端按船厂本地时区 Asia/Shanghai 展示。
- 成功统一 HTTP 200（创建 201）：`{"code":"OK","message":"成功","data":{}}`。删除、密码修改等无返回内容操作 data 为 null。
- 分页：page 默认1，pageSize 默认20、最大100；返回 `data:{items:[],total:0,page:1,pageSize:20}`。按时间倒序、ID 倒序稳定排序；无权限数据先过滤再计数。
- 错误：`{"code":"INVALID_STATE","message":"当前状态不允许该操作","data":null}`。HTTP 状态必须与错误一致。

| HTTP | code | 场景 |
|---|---|---|
| 400 | VALIDATION_ERROR | 参数、枚举、时间或必填内容错误 |
| 401 | UNAUTHORIZED | 登录失败、token 无效或账号停用 |
| 403 | FORBIDDEN | 角色无权访问接口 |
| 404 | NOT_FOUND | 记录不存在或不在本人数据访问范围 |
| 409 | INVALID_STATE / OPEN_HAZARDS / PERMIT_EXPIRED / DUPLICATE / IN_USE / CONFLICT | 状态冲突、隐患未关闭、许可失效、重复值、被引用、并发冲突 |
| 500 | INTERNAL_ERROR | 未知服务端异常；不返回 SQL、堆栈或密钥 |

DTO 拒绝未知字段，校验字符串非空白及 SQL 长度；TEXT 内容暂限 10000 字符。路径参数、分页及筛选采用明确 DTO，禁止客户端指定 applicantId、reporterId、approverId、rectifierId、inspectorId、状态等服务端字段。用户和基础数据 status 为 0/1。列表接口不返回 passwordHash。

角色缩写：W=WORKER，A=APPROVER，S=SAFETY_MANAGER，M=ADMIN，ALL=四角色。以下路径省略 `/api` 前缀。未注明可选的 body 字段均必填；PATCH 至少提供一个允许修改的字段。

## 2. 认证与账号

| 方法与路径 | 权限 | 请求 | data |
|---|---|---|---|
| POST /auth/login | 公开 | employeeNo,password | accessToken,expiresIn,user |
| GET /auth/me | ALL | — | User |
| GET /auth/menus | ALL | — | MenuItem[] |
| PATCH /auth/password | ALL | oldPassword,newPassword | null |
| GET /roles | M | — | Role[] |
| GET /users | M | page,pageSize,keyword?,roleId?,status? | Page<User> |
| POST /users | M | employeeNo,realName,roleId,password | User |
| PATCH /users/:id | M | realName?,roleId?,status? | User |
| PATCH /users/:id/password | M | newPassword | null |
| GET /users/rectifiers | S | keyword?,page,pageSize | Page<{id,employeeNo,realName}> |

User={id,employeeNo,realName,roleId,roleCode,roleName,status,createdAt,updatedAt}；Role={id,code,name,description}。MenuItem={title,path,componentKey,icon?,hidden?}，扁平路由数组；图标及组件标识仅匹配前端白名单。工作台按身份显示内容。

登录请求示例：
```json
{"employeeNo":"admin","password":"<用户密码>"}
```
响应示例（data 部分）：
```json
{"accessToken":"<JWT>","expiresIn":3600,"user":{"id":1,"employeeNo":"admin","realName":"系统管理员","roleId":4,"roleCode":"ADMIN","roleName":"系统管理员","status":1,"createdAt":"2026-12-14T00:00:00Z","updatedAt":"2026-12-14T00:00:00Z"}}
```

登录查询工号及角色、验证 bcrypt 哈希和启用状态；JWT sub 为用户 ID，1 小时有效期。密码至少8字符且 UTF-8 不超过72字节（bcrypt 限制）；初始 admin 由本地脚本使用 bcrypt 生成哈希后初始化，禁止明文默认密码。退出登录由前端清除凭据及缓存，不提供虚假的服务端撤销接口。登录限速，不区分工号不存在与密码错误。

个人密码修改：`PATCH /auth/password`，严格接收 `{oldPassword,newPassword}`，目标用户仅取鉴权身份，拒绝额外字段（包括用户 ID）。四种角色均可使用；新旧密码输入沿用登录/用户管理的非空白、至少8字符、UTF-8最多72字节规则，不裁剪密码；新密码与原密码不得完全相同。成功返回 HTTP 200、`{"code":"OK","message":"成功","data":null}`。

事务内先 `SELECT ... FOR UPDATE` 锁定本人 users 行并复核启用状态，以最新哈希验证原密码；验证通过后使用 bcryptjs、cost=12 生成新哈希，更新 password_hash/updated_at 并提交。与管理员重置密码、停用使用同一用户行锁协调；同一原密码的并发修改只有先完成者成功（新密码不同于原密码）。异常整体回滚，死锁/锁等待超时返回409/CONFLICT，不自动重试。

业务校验失败返回400：原密码错误为 `OLD_PASSWORD_INCORRECT`（当前密码错误），新旧密码相同为 `PASSWORD_UNCHANGED`（新密码不能与当前密码相同）；两者均不触发前端退出。DTO不合法为400/VALIDATION_ERROR，身份无效、用户不存在或已停用为401/UNAUTHORIZED。密码及哈希不进入响应或日志。

修改后保持当前登录，不签发新Token、不撤销已有Token，其他已签发JWT继续有效至过期；后续登录使用新密码。确认新密码仅由前端校验，不提交后端。个人中心复用现有 `/auth/me` 认证数据，通过 Outlet context 展示只读姓名、工号、角色、状态和创建时间，不新增个人信息接口或重复查询。


禁止删除用户、停用或降级最后一个启用 ADMIN，禁止管理员自行停用或改变自身角色。存在未终结本人作业或待整改/待复查责任任务时，不允许停用或改变对应作业人员角色；锁定用户及相关记录完成检查，避免并发破坏规则。rectifiers 仅返回启用 WORKER 的必要字段。

用户列表 keyword 最长50字符，按工号或姓名包含匹配，`%`、`_` 视为普通字符；角色列表按 ID 升序返回。创建账号默认启用，工号不可修改；空 PATCH、显式 null、未知字段及非整数 ID/分页参数均拒绝。

未终结本人作业依据 work_permits.applicant_id 检查 PENDING、RETURNED、APPROVED、IN_PROGRESS、SUSPENDED、WITHDRAWN；COMPLETED、CANCELLED、TERMINATED 不阻止账号变更。责任任务依据 hazards.assignee_id 检查 PENDING_RECTIFICATION、PENDING_REINSPECTION；不根据许可过期推断作业终结。

用户管理写事务先锁固定 ADMIN 角色行，再按 ID 升序锁操作者和目标用户行，重新确认操作者仍为启用 ADMIN。禁止操作者停用自己或改变自身角色，与锁后重新鉴权共同保证至少保留操作者这个启用管理员，不额外查询管理员数量。停用或角色变更在同一事务内检查未完成任务，相关记录按作业行、隐患行的顺序锁定。数据库死锁和锁等待超时返回 409 CONFLICT，提示重试。

后续作业创建、任务分配和责任人操作必须在事务内协调用户行锁，锁定后检查最新启用状态与角色，再执行相关业务写入；涉及关联记录时保持用户 → 作业 → 隐患的锁顺序，同类多行按 ID 排序。用户管理已实现关联检查；申请与审批阶段补齐作业创建、审批写入及相应用户行锁协调，隐患任务分配与整改操作留待后续阶段。

## 3. 基础数据

`/work-types` 与 `/work-locations` 使用相同接口规则，以下 `/{resource}` 替换为其中之一。

| 方法与路径 | 权限 | 请求 | data |
|---|---|---|---|
| GET /{resource}/options | W,A,S | — | {id,name}[]，仅启用项 |
| GET /{resource} | S | page,pageSize,keyword?,status? | Page<BasicItem> |
| POST /{resource} | S | name,description? | BasicItem |
| PATCH /{resource}/:id | S | name?,description?,status? | BasicItem |
| DELETE /{resource}/:id | S | — | null |

BasicItem={id,name,description,status,createdAt,updatedAt}。名称唯一；类别最长50、地点最长100、描述最长500。已引用禁止删除；停用不影响历史读取及已有申请继续流转，禁止新申请选择停用项。创建申请与停用基础数据需协调行锁。

基础数据新建默认启用；keyword 仅按名称包含匹配，最长分别为50/100字符，`%`、`_` 视为普通字符。options 按 ID 升序返回全部启用项。description 省略时新建存 NULL、编辑保持原值；传 null 清空，传字符串须非空白且不超过500字符。PATCH 拒绝空对象，name/status 不接受 null。

## 4. 作业许可与审批

Permit={id,applicantId,applicantName,workTypeId,workTypeName,locationId,locationName,title,description,safetyMeasures,plannedStartAt,plannedEndAt,actualStartAt,actualEndAt,status,createdAt,submittedAt,updatedAt,lastControlBy,lastControlByName,lastControlByEmployeeNo,lastControlAt,lastControlReason,expired}。expired 为查询时计算（now >= plannedEndAt），不入库。编号由 ID 生成。Approval={id,permitId,approverId,approverName,result,opinion,createdAt}。

| 方法与路径 | 权限 | 请求 | data |
|---|---|---|---|
| POST /permits | W | PermitInput | Permit |
| GET /permits | W,A,S | page,pageSize,keyword?,status?,workTypeId?,locationId? | Page<Permit> |
| GET /permits/:id | W,A,S | — | PermitDetail |
| PATCH /permits/:id | W | EditablePermitInput（部分字段） | Permit |
| POST /permits/:id/resubmit | W | — | Permit |
| POST /permits/:id/approve | A | result,opinion,hazards? | PermitDetail |
| GET /approvals/mine | A | page,pageSize,result? | Page<Approval + permitTitle> |
| POST /permits/:id/start | W | — | Permit |
| POST /permits/:id/suspend | S | reason | Permit |
| POST /permits/:id/resume | S | reason | Permit |
| POST /permits/:id/complete | W | siteCleared:true | Permit |
| POST /permits/:id/withdraw | W | — | Permit |
| POST /permits/:id/cancel | W | — | Permit |
| POST /permits/:id/terminate | S | reason | Permit |

PermitInput={workTypeId,locationId,title,description,safetyMeasures,plannedStartAt,plannedEndAt}；EditablePermitInput 为其中除 workTypeId/locationId 外字段；PermitDetail={permit:Permit,approvals:Approval[],hazards:Hazard[]}（详情仅返回授权数据；历史按时间及 ID 排序）。

申请列表 keyword 最长100字符，按申请标题或申请人姓名包含匹配，`%`、`_` 视为普通字符；类别与地点仍使用独立 ID 筛选。列表按 submittedAt、ID 倒序；详情历史按时间、ID 正序。计划时间按 DATETIME 秒精度存储与判断，输入须含时区。

W 列表及完整详情仅本人申请；非本人整改任务只通过隐患详情取得必要作业上下文，不获得完整作业及审批历史。A 列表及详情范围为当前待审批或本人曾审批的作业；历史详情的审批记录仅本人记录，关联隐患可读用于审批追溯。S 全厂可读；M 不具备业务访问权限。

最近管控信息保留 lastControlBy（用户 ID），新增 lastControlByName（姓名）和 lastControlByEmployeeNo（工号），由查询关联 users 返回。无管控记录时三者为 null，前端展示“暂无管控记录”；有记录时显示“姓名（工号）”。列表、详情及返回 Permit 的动作接口采用相同字段。

### 4.1 状态及事务

| 动作 | 前置条件 | 结果 |
|---|---|---|
| 创建 | 类别地点启用；结束晚于开始且尚未过期 | PENDING |
| 编辑 | 本人 RETURNED/WITHDRAWN；时间有效 | 状态不变 |
| 重提 | 本人 RETURNED/WITHDRAWN；时间有效、所有关联隐患关闭 | PENDING，更新 submittedAt |
| 审批通过 | PENDING，尚未过期，无未关闭隐患；hazards 为空 | APPROVED，追加审批记录 |
| 审批退回 | PENDING；意见完整 | RETURNED，追加审批及零至多条隐患 |
| 开始 | 本人 APPROVED；plannedStartAt <= now < plannedEndAt；无未关闭隐患 | IN_PROGRESS，记录实际开始 |
| 暂停 | IN_PROGRESS；人工确认 | SUSPENDED，记录最近管控人员、时间、原因 |
| 恢复 | SUSPENDED；许可有效，无未关闭隐患 | IN_PROGRESS，更新最近管控信息 |
| 完成 | 本人 IN_PROGRESS；确认清理、无未关闭隐患 | COMPLETED，记录实际结束；过期后仍允许记录实际完成，不代表延长许可 |
| 撤回 | 本人 PENDING | WITHDRAWN |
| 取消 | 本人 PENDING/RETURNED/WITHDRAWN/APPROVED | CANCELLED，隐患保留 |
| 终止 | IN_PROGRESS/SUSPENDED；人工确认 | TERMINATED，记录实际结束与最近管控信息 |

审批 result=APPROVED/RETURNED；hazards 可选数组，每项 {title,description,severity}，仅退回时允许非空。登记审批隐患时后端从作业获取地点、设 source=APPROVAL、reporterId=当前用户、status=UNASSIGNED。一次事务写审批记录、全部隐患及作业状态。无独立的审批隐患写入口，避免产生孤立审批操作。

示例：`POST /permits/12/approve`
```json
{"result":"RETURNED","opinion":"现场防护措施尚未落实","hazards":[{"title":"防护措施缺失","description":"现场检查发现防护措施未落实","severity":"GENERAL"}]}
```

## 5. 隐患闭环

Hazard={id,permitId,permitTitle,locationId,locationName,reporterId,reporterName,reporterEmployeeNo,assigneeId,assigneeName,assigneeEmployeeNo,assignedBy,assignedByName,assignedByEmployeeNo,title,description,source,severity,status,createdAt,assignedAt,closedAt,updatedAt}；permitId、permitTitle 非空，其余可空字段使用 null。Rectification={id,hazardId,rectifierId,rectifierName,rectifierEmployeeNo,content,createdAt}；Reinspection={id,rectificationId,inspectorId,inspectorName,inspectorEmployeeNo,result,opinion,createdAt}。

| 方法与路径 | 权限 | 请求 | data |
|---|---|---|---|
| GET /hazards | W,A,S | page,pageSize,keyword?,status?,severity?,permitId?,locationId?,scope? | Page<Hazard> |
| GET /hazards/:id | W,A,S | — | {hazard,attempts:[{rectification,reinspection:null或对象}],permitContext:{ id,title,locationName,status }} |
| POST /hazards | S | HazardInput | {hazard,permit:Permit} |
| GET /hazards/assignees | S | page,pageSize,keyword?（姓名或工号） | Page<{id,realName,employeeNo}> |
| POST /hazards/:id/assign | S | assigneeId | Hazard |
| POST /hazards/:id/reassign | S | assigneeId | Hazard |
| POST /hazards/:id/rectifications | W | content | {hazard,rectification} |
| POST /hazards/:id/reinspections | S | rectificationId,result,opinion | {hazard,reinspection} |

HazardInput={title,description,severity,permitId,suspendPermit?,reason?}。severity=GENERAL/MAJOR。permitId 必填且不接受 null；不接受 locationId，由关联作业推导地点，source=WORK_PATROL，仅 IN_PROGRESS/SUSPENDED 可登记；suspendPermit=true 仅 IN_PROGRESS 且 reason 必填，由管理员主动确认；登记与暂停同事务。未选暂停则不改变作业状态，重大隐患提示必须遵守现场安全要求，不视为允许违规继续作业。审批来源只能通过审批接口写入。

W 可读本人申请关联隐患及本人当前/历史整改任务，scope=assigned 时仅当前责任人，scope=history 时仅曾提交整改者；默认并集。A 仅可读其审批范围内作业的关联隐患；S 可读全部。非当前责任人不得提交整改。历史责任人只读本人历史整改及对应复查，不能查看后续其他责任人的整改内容，除非另有本人作业权限。scope 仅 W 使用。

| 动作 | 前置条件 | 写入 |
|---|---|---|
| 首次分配 assign | UNASSIGNED 且无责任人；责任人启用且为 W | 更新 assigneeId、assignedBy、assignedAt，转 PENDING_RECTIFICATION |
| 重新分配 reassign | PENDING_RECTIFICATION 且已有责任人；责任人启用且为 W | 更新责任人及分配信息，整改复查历史不覆盖；选择当前责任人不更新 |
| 整改提交 | PENDING_RECTIFICATION，当前责任人 | INSERT rectifications；转 PENDING_REINSPECTION |
| 复查通过 | PENDING_REINSPECTION；指定 ID 为最新未复查整改 | INSERT reinspection_records；CLOSED，写 closedAt |
| 复查失败 | 同上 | INSERT reinspection_records；转 PENDING_RECTIFICATION，closedAt 保持 null |

复查 result=PASSED/FAILED；一次整改最多一次复查。整改单和复查单不可修改删除。提交与复查各自使用事务；关联作业先锁作业后锁隐患，锁定读校验最新记录，避免重复提交及并发状态覆盖。隐患关闭不自动重提或恢复作业。

示例：`POST /hazards/8/reinspections`
```json
{"rectificationId":19,"result":"PASSED","opinion":"现场复查通过"}
```

## 6. 工作台与统计

| 方法与路径 | 权限 | 请求 | data |
|---|---|---|---|
| GET /dashboard/overview | ALL | — | 按角色返回下述字段 |
| GET /statistics/overview | S | startDate、endDate、granularity | 所选范围内新增量、当前闭环效率、趋势及分布 |

Dashboard data：{roleCode,counts}，仅返回当前角色字段，计数为数字，空数据为0。接口不接受任何查询参数（包括角色和用户ID），身份取当前鉴权用户。
- W：myTotalPermits（本人全部申请）、myPendingPermits（PENDING）、myInProgressPermits（IN_PROGRESS）、myApprovedPermits（APPROVED，展示“已批准申请”）、myPendingHandlingPermits（RETURNED和WITHDRAWN，展示“待处理申请”）、myRectificationTasks（当前assignee_id为本人且PENDING_RECTIFICATION）。
- A：pendingPermits（全厂PENDING）、myApprovals、myApprovedApprovals、myReturnedApprovals（本人approval_records总条数及APPROVED/RETURNED条数，同一申请多轮分别计数）。
- S：inProgressPermits（全厂IN_PROGRESS）、suspendedPermits（SUSPENDED）、openHazards（非CLOSED）、pendingReinspections（PENDING_REINSPECTION）、unassignedHazards（UNASSIGNED）。
- M：totalUsers、enabledUsers（status=1）、disabledUsers（status=0），包含全部角色和本人。

工作台不按时间过滤；过期不改变统计状态；已批准和待处理指标仅表示需关注的记录，不保证立即可执行操作。隐患按当前责任人统计，不因作业取消、终止或过期排除，不将历史整改参与者计为当前任务。未关闭隐患包含待分配、待整改、待复查，子集指标不可相加作为总量。后端不返回菜单或快捷入口。独立dashboard模块以条件聚合读取现有表，无缓存、定时任务、统计表或业务行锁；不同查询间允许正常并发造成短暂差异。

### 6.1 统计分析

GET /statistics/overview 仅 SAFETY_MANAGER 可访问，ADMIN 不获得该权限。拒绝未知参数；身份无效401、角色无权403、参数错误400/VALIDATION_ERROR，查询失败使用统一异常响应，不返回伪零值。

- startDate、endDate：严格 YYYY-MM-DD，有效年份1000～9999，按 Asia/Shanghai 自然日解释，包含首尾日期。须同时提供或同时省略；省略时默认最近30个自然日含今天。起日不得晚于止日，最多366日，结束日期不得晚于上海今天。
- granularity：day/month，默认day；不接受其他筛选、分页、时区或客户端身份参数。
- 将本地起日00:00和结束次日00:00转换成UTC，以 created_at >= start AND created_at < end 过滤。趋势按上海日期/月聚合；缺失桶补0，首尾月份不扩大查询范围。period 为 YYYY-MM-DD 或 YYYY-MM。

返回 data：

```ts
{
  range: { startDate, endDate, timezone: 'Asia/Shanghai', granularity },
  summary: {
    newPermitCount, newHazardCount, closedHazardCount,
    closureRate, averageClosureDurationSeconds
  },
  trend: [{ period, permitCount, hazardCount }],
  workTypes: [{ workTypeId, workTypeName, permitCount, hazardCount }],
  locations: [{ locationId, locationName, hazardCount }],
  severities: [{ severity, hazardCount }]
}
```

申请按 work_permits.created_at 首次创建计数，不使用 submitted_at；隐患按 hazards.created_at 登记计数，含两种来源。closedHazardCount 仅统计该范围登记、目前 CLOSED 的隐患，不限制 closed_at 必须落入范围。closureRate = closedHazardCount / newHazardCount × 100，保留两位小数，分母0为null。此值不表示历史时点闭环率，后续关闭会改变历史范围结果。

averageClosureDurationSeconds 为上述已关闭隐患的 AVG(TIMESTAMPDIFF(SECOND,created_at,closed_at))，单位秒、保留两位小数，覆盖等待分配、多轮整改及复查全过程。没有已关闭隐患为null，实际零耗时为0。计数均为JSON数字，无记录为0；SQL数值类型统一映射，保留null。

类别的申请数按申请创建范围统计，隐患数按隐患登记范围经关联作业确定类别，不要求作业同时在范围内，不计算两者比率。两类先分别聚合再合并，避免一对多重复计数。地点按hazards.location_id统计，类别/地点只返回范围内有业务记录的分组，按ID升序，不分页或截断；没有分组为[]。名称取当前基础数据，不提供历史名称快照。等级固定按GENERAL、MAJOR返回两项，无记录为0。

不因作业状态、过期、人员或基础数据停用排除历史记录。所有业务聚合在同连接显式REPEATABLE READ、WITH CONSISTENT SNAPSHOT、READ ONLY事务中执行，无业务行锁。仅查询现有表，不加载完整业务记录、不新增表、索引、缓存或定时任务，不返回图表配置、当前状态分布或待办。

## 7. 联调及验收

先实现认证接口（login → me → menus），用四种账号验证动态菜单及接口角色隔离，再按架构文档顺序开发。测试覆盖错误密码、停用、越权、分页、类别地点停用、审批退回、两轮整改、过期、人工暂停恢复、异常终止、并发审批/复查及事务回滚。前端以 HTTP 状态和 code 处理异常，成功后失效相关列表、详情、工作台及统计缓存；不使用乐观更新推进安全业务状态。

## 8. 本次默认决策

接口命名、分页、统一响应、UTC 传输、JWT 一小时、列表范围、审批隐患批量提交、角色工作台字段为开发默认契约；不新增表。已执行的 SQL 未包含完整管控历史、token 撤销、申请快照及整改期限，本接口亦不承诺这些能力。上述契约需要在实际模块开发及测试中验证，若调整需同步更新文档。

## 9. 申请与审批阶段实现范围（2026-12-15）

本阶段实现第4节申请创建、查询、编辑、重新提交、审批、本人审批历史、撤回和取消接口；审批退回可同时登记零至多条隐患。批准、重提均检查所有未关闭关联隐患。无参数动作也拒绝客户端附加状态或身份字段。

不实现 start/suspend/resume/complete/terminate、第5节隐患接口、第6节工作台统计，也不实现前端。关联隐患通过申请详情只读返回；带隐患退回的申请须等待后续整改复查模块关闭隐患后才能重提。

## 9. 作业执行与监管后端阶段（2026-12-16）

补齐 start/suspend/resume/complete/terminate 及 POST /hazards，成功响应沿用第4、5节。complete 的 siteCleared 必须为布尔 true；reason 非空白、最长10000字符。start 无业务字段。各动作均拒绝未知字段；巡查不接受 locationId、source、reporterId、status，permitId 为必填正整数。suspendPermit 可省略或为布尔值，true 时 reason 必填；传入的 reason 非空白且最长10000字符。标题最长100、描述最长10000。

开始与恢复均要求 plannedStartAt <= now < plannedEndAt。暂停、终止及巡查允许处理已过期的执行中/暂停作业；完成允许记录过期后的实际完成，均不延长许可。最近管控字段仅由暂停、恢复、终止更新；恢复保留原实际开始时间。

本阶段暂不实现隐患列表、独立详情、分配、整改、复查和统计。关联隐患仍通过申请详情读取，不提供临时关闭接口。来源只允许 APPROVAL/WORK_PATROL，关联作业和地点字段非空，不支持独立登记。


## 隐患管理后端阶段（2026-12-16）

实现第5节的列表、详情、人员选项、首次分配及重新分配。列表 keyword 仅按隐患标题包含匹配，人员选项按姓名或工号包含匹配；通配符按字面搜索。page 默认1、pageSize 默认20最大100。scope 仅 W 可传 assigned/history，其他角色传入返回400；assigned 包含当前责任人的全部状态任务。列表按 createdAt/id 倒序；人员选项按 employeeNo/id 升序。历史 attempts 按整改 createdAt/id 升序。

详情权限：S、原申请人、当前责任人及授权 A 可读完整历史；仅因历史整改获得访问权限的 W 仅可读本人整改及对应复查。A 的作业范围为待审批或本人曾审批。无数据访问权限返回404，ADMIN无业务权限返回403。permitContext 仅返回 id/title/locationName/status，不扩大现有作业详情权限。

人员选项仅启用 WORKER，返回 id/realName/employeeNo；Hazard 提供发现人、当前责任人和最近分配人的姓名、工号，历史提供整改人及复查人的姓名、工号，空人员字段为 null。现有作业关联隐患和巡查登记响应共用补充后的 Hazard 映射。

assign/reassign 成功均HTTP200；请求仅接受正整数 assigneeId。assign 对已有责任人的隐患返回409/INVALID_STATE，消息“隐患已分配，请刷新”；reassign 仅待整改且已有责任人，选择同一人原样返回，不更新分配人、时间和 updatedAt。责任人不存在、停用或非 WORKER 返回400；非法状态409。任意启用 WORKER 均可分配，不受作业过期、取消或终止影响，不改变作业状态。

分配事务按用户（ID排序）→作业→隐患加锁，读取最新隐患状态与责任人后更新，提交后才响应。并发首次分配仅一个成功，其余409；与账号停用、角色调整共用用户行锁。最近分配信息覆盖，既有整改复查记录保留。不实现整改提交和复查写接口。


## 整改与复查后端阶段（2026-12-16）

实现第5节两个写入动作，均HTTP201，成功沿用 code/message/data：

- POST /hazards/:id/rectifications：仅启用 WORKER，body={content}，data={hazard,rectification}。content 非空白且最长10000字符。仅当前责任人可提交待整改隐患。
- POST /hazards/:id/reinspections：仅启用 SAFETY_MANAGER，body={rectificationId,result,opinion}，data={hazard,reinspection}。rectificationId 为正整数，result=PASSED/FAILED，opinion 非空白且最长10000字符。仅待复查隐患且指定ID为该隐患最新未复查整改时接受。

两接口拒绝未知字段及客户端身份、状态、时间字段。参数错误400；账号无效401；角色无权403；隐患不存在或无数据访问权限404。可读隐患的非当前责任人提交返回403；状态不符、错隐患/旧轮次/重复复查返回409 INVALID_STATE。死锁或锁超时沿用409 CONFLICT。

每次整改和复查追加记录，分别与隐患状态更新同事务提交；不通过保留当前责任人，通过写 closedAt，仅更新隐患，不改变作业或审批结果。关联作业取消、终止、过期仍可处理。待复查任务直接 GET /hazards?status=PENDING_REINSPECTION，保留现有分页筛选及排序；历史沿用 GET /hazards/:id 的 attempts、人员字段和权限，无新增查询接口。
