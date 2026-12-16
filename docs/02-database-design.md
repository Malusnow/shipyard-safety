# 船舶修造厂危险作业许可与隐患闭环系统 — 数据库设计

版本：1.0 | MySQL 8.0.46 | InnoDB | utf8mb4

## 1. 概念结构

```mermaid
erDiagram
 roles ||--o{ users : role
 users ||--o{ work_permits : applicant
 work_types ||--o{ work_permits : type
 work_locations ||--o{ work_permits : location
 work_locations ||--o{ hazards : location
 work_permits ||--o{ approval_records : approvals
 work_permits ||--o{ hazards : related
 users ||--o{ approval_records : approver
 users ||--o{ hazards : reporter
 users o|--o{ hazards : assignee
 users o|--o{ hazards : assigner
 users o|--o{ work_permits : last_controller
 hazards ||--o{ rectifications : attempts
 users ||--o{ rectifications : rectifier
 rectifications ||--o| reinspection_records : review
 users ||--o{ reinspection_records : inspector
```

每个用户仅属于一个固定角色。隐患必须关联具体作业，地点由作业确定；不保存 approval_id。复查仅关联具体整改记录。审批与整改历史追加保存，不保留申请内容快照。

## 2. 逻辑结构与字段

PK 为主键，FK 为外键，UQ 为唯一约束；未注明 NOT NULL 的字段允许为空。完整约束以 `database/schema.sql` 为准。

### 2.1 角色 `roles`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| code | VARCHAR(32) | NOT NULL UNIQUE | 角色代码 |
| name | VARCHAR(50) | NOT NULL | 名称 |
| description | VARCHAR(255) | NULL | 说明 |

### 2.2 用户 `users`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| employee_no | VARCHAR(32) | NOT NULL UNIQUE | 员工工号 |
| password_hash | VARCHAR(255) | NOT NULL | 密码哈希 |
| real_name | VARCHAR(50) | NOT NULL | 姓名 |
| role_id | INT | NOT NULL; FK → roles.id | 所属角色 |
| status | TINYINT | NOT NULL DEFAULT 1 | 当前状态 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |
| updated_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 更新时间 |

### 2.3 作业类别 `work_types`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| name | VARCHAR(50) | NOT NULL UNIQUE | 名称 |
| description | VARCHAR(500) | NULL | 说明 |
| status | TINYINT | NOT NULL DEFAULT 1 | 当前状态 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |
| updated_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 更新时间 |

### 2.4 作业地点 `work_locations`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| name | VARCHAR(100) | NOT NULL UNIQUE | 名称 |
| description | VARCHAR(500) | NULL | 说明 |
| status | TINYINT | NOT NULL DEFAULT 1 | 当前状态 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |
| updated_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 更新时间 |

### 2.5 作业许可 `work_permits`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| applicant_id | INT | NOT NULL; FK → users.id | 申请人 |
| work_type_id | INT | NOT NULL; FK → work_types.id | 作业类别 |
| location_id | INT | NOT NULL; FK → work_locations.id | 作业地点 |
| title | VARCHAR(100) | NOT NULL | 标题 |
| description | TEXT | NOT NULL | 说明 |
| safety_measures | TEXT | NOT NULL | 安全措施 |
| planned_start_at | DATETIME | NOT NULL | 计划开始 |
| planned_end_at | DATETIME | NOT NULL | 计划结束 |
| actual_start_at | DATETIME | NULL | 实际开始 |
| actual_end_at | DATETIME | NULL | 实际结束 |
| status | VARCHAR(20) | NOT NULL DEFAULT 'PENDING' | 当前状态 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |
| submitted_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 最近提交时间 |
| updated_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 更新时间 |
| last_control_by | INT | NULL; FK → users.id | 最近人工管控操作人 |
| last_control_at | DATETIME | NULL | 最近人工管控时间 |
| last_control_reason | TEXT | NULL | 最近人工管控依据 |

### 2.6 审批记录 `approval_records`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| permit_id | INT | NOT NULL; FK → work_permits.id | 关联作业 |
| approver_id | INT | NOT NULL; FK → users.id | 审批员 |
| result | VARCHAR(20) | NOT NULL | 结果 |
| opinion | TEXT | NOT NULL | 意见 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |

### 2.7 隐患 `hazards`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| permit_id | INT | NOT NULL; FK → work_permits.id | 关联作业 |
| location_id | INT | NOT NULL; FK → work_locations.id | 作业地点 |
| reporter_id | INT | NOT NULL; FK → users.id | 登记人 |
| assignee_id | INT | NULL; FK → users.id | 当前整改责任人 |
| assigned_by | INT | NULL; FK → users.id | 最近分配人 |
| title | VARCHAR(100) | NOT NULL | 标题 |
| description | TEXT | NOT NULL | 说明 |
| source | VARCHAR(20) | NOT NULL | 隐患来源 |
| severity | VARCHAR(20) | NOT NULL | 隐患等级 |
| status | VARCHAR(24) | NOT NULL DEFAULT 'UNASSIGNED' | 当前状态 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |
| assigned_at | DATETIME | NULL | 最近分配时间 |
| closed_at | DATETIME | NULL | 关闭时间 |
| updated_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 更新时间 |

### 2.8 整改记录 `rectifications`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| hazard_id | INT | NOT NULL; FK → hazards.id | 对应隐患 |
| rectifier_id | INT | NOT NULL; FK → users.id | 实际整改人 |
| content | TEXT | NOT NULL | 整改结果 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |

### 2.9 复查记录 `reinspection_records`

| 字段 | 类型 | 约束与默认值 | 含义 |
|---|---|---|---|
| id | INT | AUTO_INCREMENT PRIMARY KEY | 主键 |
| rectification_id | INT | NOT NULL UNIQUE; FK → rectifications.id | 对应整改 |
| inspector_id | INT | NOT NULL; FK → users.id | 复查人 |
| result | VARCHAR(20) | NOT NULL | 结果 |
| opinion | TEXT | NOT NULL | 意见 |
| created_at | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建或记录时间 |

## 3. 状态与业务约束

- 作业：PENDING 待审批、RETURNED 已退回、APPROVED 已批准、IN_PROGRESS 作业中、SUSPENDED 已暂停、COMPLETED 已完成、WITHDRAWN 已撤回、CANCELLED 已取消、TERMINATED 已终止。
- 隐患：UNASSIGNED 待分配、PENDING_RECTIFICATION 待整改、PENDING_REINSPECTION 待复查、CLOSED 已关闭。
- 审批：APPROVED / RETURNED；复查：PASSED / FAILED；等级：GENERAL / MAJOR；来源：APPROVAL / WORK_PATROL。
- 用户及基础数据 status：1 启用，0 停用。
- 作业编号、隐患编号根据主键展示（WP-000001、HZ-000001），不单独存储。

| 操作 | 条件及结果 |
|---|---|
| 审批 | 审批员处理待审批申请；有未关闭关联隐患不得批准；保存审批结果及意见 |
| 修改及重提 | 本人已退回或撤回的申请；修改标题、说明、安全措施、计划时间；重提须无未关闭关联隐患 |
| 开始 | 本人已批准申请，当前时间在许可窗口内且无未关闭关联隐患；记录实际开始 |
| 暂停 | 安全管理员人工确认，记录最新处置人、时间与理由；不按等级自动暂停 |
| 恢复 | 安全管理员确认许可有效且关联隐患全部关闭 |
| 完成 | 本人作业中，确认现场清理且关联隐患全部关闭；记录实际结束 |
| 撤回 | 本人待审批申请，之后允许编辑重提 |
| 取消 | 本人未开始的申请（待审批、退回、撤回、批准）；终态 |
| 终止 | 安全管理员处理作业中或已暂停申请，记录实际结束及理由；终态 |
| 整改分配 | 安全管理员指定启用的作业人员；待整改阶段可调整责任人 |
| 整改提交 | 当前责任人提交新记录，隐患转待复查 |
| 复查 | 安全管理员验收最新未复查整改；通过关闭，不通过返回待整改 |

许可过期动态计算，不新增过期状态；过期未开始不得启动，已开始须现场安全处置，必要时由安全管理员终止。隐患关闭不自动恢复作业；取消、终止不删除隐患。实际安全处置须遵守适用规范。停用基础数据限制新申请，已存在申请保留原关联。用户停用或角色调整需检查未完成任务，禁止导致任务无人处理。

## 4. 完整性与事务

所有外键采用 RESTRICT；业务历史不开放物理删除。数据库 CHECK 保证枚举、时间先后、作业实际时间与状态、隐患分配及关闭字段的一致性。Service 校验角色、数据归属、非空白文本、状态转换和许可有效期。

| 事务 | 写入内容 |
|---|---|
| 审批 | approval_records + work_permits；退回登记隐患时同时写 hazards |
| 登记并人工暂停 | hazards + work_permits |
| 整改提交 | rectifications + hazards |
| 复查 | reinspection_records + hazards |

事务内使用同一连接，先锁定关联作业，再锁定隐患，之后读取和校验最新状态，写入记录并提交；失败回滚。涉及关联作业的隐患新增、关闭及作业状态转换均遵循相同锁顺序，避免并发绕过未关闭隐患检查。复查唯一约束防止同一整改重复复查。

## 5. 索引

| 索引字段 | 用途 |
|---|---|
| work_permits(applicant_id,status,submitted_at) | 我的申请 |
| work_permits(status,submitted_at) | 审批与监管列表 |
| approval_records(permit_id,created_at) | 审批历史 |
| hazards(permit_id,status) | 检查未关闭关联隐患 |
| hazards(assignee_id,status) | 我的整改任务 |
| hazards(status,created_at) | 隐患监管列表 |
| rectifications(hazard_id,created_at) | 整改历史 |

主键、唯一约束及外键所需索引由 MySQL 建立或复用。实际查询性能通过 EXPLAIN 验证，不预先添加无明确用途的索引。

## 6. 视图与触发器

- `v_permit_details`：作业及申请人、类别、地点名称。
- `v_hazard_details`：隐患及地点、关联作业、登记人、责任人名称。
- `trg_hazard_location_insert` / `trg_hazard_location_update`：保证关联隐患与作业地点一致。
- `trg_permit_location_immutable`：禁止修改已有申请的类别和地点；需要变更时新建申请。

视图不包含密码哈希，但不是数据权限边界，查询仍需按角色过滤。触发器不推进业务状态，避免与 Service 重复实现工作流。

## 7. 初始化与验证

在已有 `shipyard_safety` 空库中，以具备 DDL、CREATE VIEW、TRIGGER 权限的 MySQL 管理账号执行 `schema.sql`，然后执行 `seed.sql`。应用账号只需要业务读写权限及视图 SELECT 权限；如启用了二进制日志且创建触发器受限，由数据库管理员处理，不在脚本中修改服务器全局设置。

seed 初始化四种角色、三类作业和示例地点；初始管理员须由实际密码哈希初始化，不内置默认密码。后端采用 bcrypt 时，将生成的哈希在同一 MySQL 会话设置为 `@admin_hash`，再 SOURCE seed.sql；已存在 admin 不覆盖。登录模块须使用相同哈希算法。

## 8. 本轮补充决策与限制

根据 PRD 及后续讨论，将异常状态、隐患来源、退回可编辑字段、责任人重新分配落实为上述默认方案。为满足暂停处置依据记录，新增 last_control_by / last_control_at / last_control_reason，仅保存最近一次暂停、恢复或终止操作，不声称具备完整管控日志。不引入额外基本表、整改期限或申请快照。开发进度已记录在目标 MySQL 的现有表结构上完成真实业务测试；本阶段另验证申请审批事务与并发。尚未完成从空库重新执行全套 DDL 的验证。

## 9. 开发阶段结构调整（2026-12-16）

隐患 permit_id 收紧为 NOT NULL；来源 CHECK 仅允许 APPROVAL/WORK_PATROL，删除旧来源与可空关联的组合 CHECK。保留 location_id、外键、索引和地点一致性触发器，地点仅由关联作业确定；触发器不再判断可空作业，v_hazard_details 使用 INNER JOIN 作业。整改及复查结构不变。

开发数据无需保留，直接按 schema.sql 重建开发库并执行 database/seed.sql、后端 db:seed；不提供迁移、恢复脚本或旧数据兼容分支。执行实际重建需要数据库 DDL 权限。


## 隐患管理后端实现补充（2026-12-16）

不修改表、索引、视图和触发器。hazards 最近分配字段供首次分配及重新分配共用，不新增分配历史。首次仅 UNASSIGNED/无责任人；重新分配仅 PENDING_RECTIFICATION/已有责任人；同人不写入。每条隐患独立处理，可分配任意启用 WORKER，作业终结或过期不阻止分配。

分配先按ID锁定操作者和新责任人的 users 行，校验最新身份，再定位 permit_id，锁作业后锁隐患，以锁定读校验当前状态；全部在同一事务完成。定位 permit_id 的普通读取仅用于选取作业锁，关联不可通过业务接口修改。响应通过隐患锁定读取避免旧快照返回旧分配结果。用户停用/角色调整使用现有用户锁及未完成任务锁定查询协调。

分页查询使用权限条件和参数化筛选，整改/审批参与判断用 EXISTS 避免重复计数。人员姓名、工号通过用户关联查询获取，不保存业务快照，不改现有视图。详情以隐患为单位读取历史，历史人员仅能读本人整改及对应复查，除非同时具有原申请人或当前责任人权限。


## 整改与复查后端实现补充（2026-12-16）

复用 rectifications、reinspection_records 和 hazards，不改表、索引、视图、触发器。整改事务新增 rectifications 并将隐患置为 PENDING_REINSPECTION；复查事务新增 reinspection_records，通过置 CLOSED 并写 closed_at，不通过置 PENDING_RECTIFICATION 且 closed_at 为 NULL。均更新 updated_at，保留责任人与最近分配信息，不更新 work_permits 或 approval_records。

写事务依次锁操作者 users 行、关联作业行、隐患行，复核最新身份、责任人和状态。复查以 created_at/id 倒序锁定读取最新整改及对应复查，只接受该隐患最新未复查整改ID；现有 rectification_id UNIQUE 保证一次整改最多一次复查。历史只追加；同连接提交或整体回滚。新记录返回查询读取本事务刚插入的数据；隐患响应沿用 current 锁定读，避免旧快照。作业加锁用于与既有业务协调，不校验作业状态或许可有效期。

## 工作台后端（2026-12-16）

独立 dashboard 模块提供 GET /api/dashboard/overview，四角色按当前鉴权身份返回概览，具体字段与统计条件见 API 第6节。作业人员已批准申请按全部 APPROVED 计数，待处理申请按 RETURNED、WITHDRAWN 计数，不代表立即可操作；整改只统计当前责任人的待整改隐患。审批历史按本人审批记录条数统计。安全管理员查询全厂业务，系统管理员仅查询用户统计。仅对现有业务表执行只读聚合，不新增表、索引、缓存或任务，不实现趋势及日期分析。


## 统计分析后端（2026-12-16）

沿用现有表结构，不修改DDL、索引、视图或触发器。申请以work_permits.created_at计数（submitted_at重提时更新，不用于新增统计）；隐患以hazards.created_at计数。当前CLOSED及closed_at支持范围内登记隐患的当前闭环率、登记至最终关闭平均秒数，不关联整改复查历史，避免重复计数。类别申请/隐患分别聚合后UNION ALL再按类别合并，隐患仅通过permit_id关联唯一作业确定类别；地点使用hazards.location_id。停用基础数据仍参与查询，名称为当前名称。准确参数及响应见API第6.1节。

StatisticsRepository六条聚合共用DatabaseService.readSnapshot提供的单连接、显式REPEATABLE READ只读一致性快照，成功提交、失败回滚并释放，无FOR UPDATE。UTC半开范围过滤原始created_at；仅趋势分组对时间加8小时。现有索引没有以created_at开头的独立时间索引，需记录EXPLAIN及数据规模，不承诺大数据量性能，本期不新增索引。
