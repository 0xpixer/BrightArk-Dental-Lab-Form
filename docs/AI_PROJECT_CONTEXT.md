# BrightArk Platform - AI Project Context

```yaml
document_type: ai_project_context
project_name: BrightArk Dental Lab Form
repository: https://github.com/0xpixer/BrightArk-Dental-Lab-Form
production_primary: https://idesign.thebrightark.com
production_fallback: https://bright-ark-dental-lab-form.vercel.app
local_workspace: /Users/lj/projects/BrightArk-Dental-Lab-Form
snapshot_date: 2026-10-10
snapshot_commit: 8018cc6b19e2eac420757d49b2cd288aa5aa7090
default_branch: main
runtime: Next.js 14 App Router on Vercel
database: Neon PostgreSQL via Drizzle ORM
file_storage: Vercel Blob
language: zh-CN with source identifiers preserved in English
```

> 本文档是项目当前实现的结构化快照，目标读者是后续接手的 AI、开发者和运维人员。代码、数据库 schema 和线上配置优先于本文档。部署 ID、最新 commit 和环境配置会随发布变化，需要在重大更新后刷新。

## 0. AI 阅读协议

### 0.1 信息等级

- `CONFIRMED_CODE`：已从当前仓库代码确认。
- `CONFIRMED_LIVE`：已从当前 Vercel 项目或线上部署确认。
- `CONFIG_REQUIRED`：代码依赖该配置，但真实值不应写入仓库。
- `KNOWN_GAP`：已知行为、权限或 UI 与理想状态存在差异。
- `NEEDS_RECHECK`：容易随部署变化，修改前应重新检查。

### 0.2 安全规则

- 本文档只列环境变量名称，不记录密码、Token、Webhook 完整值或数据库连接串。
- 不要把 `.env*`、Vercel Secret、GitHub Secret、Cloudflare Secret 或 Resend API Key 提交到 Git。
- 所有数据访问必须同时经过 UI 可见性和 API 服务端权限检查；不能只依赖前端隐藏按钮。
- 修改 Drizzle schema 后必须生成并提交 migration，并在对应环境执行 migration。

## 1. 项目定位

平台目前包含两个独立但共享账号体系的业务模块：

1. **Dental Lab Orders**：牙科技工所订单提交、文件上传、状态管理、消息沟通、生产文件交付、PDF/ZIP/Excel 输出。
2. **iDesign | Clear Aligners**：隐形矫治订单、导入订单、病例资料、外部治疗方案链接、医生审批、佩戴日程和提醒。

共享基础能力包括：

- 账号、角色、登录、注册、邮箱验证、密码重置。
- Doctor 与 Clinic Staff 归属关系。
- Sales 与多个 Doctor 的服务关系。
- Neon PostgreSQL 数据库。
- Vercel Blob 文件存储。
- Vercel 部署与自定义域名。
- Resend 邮件、Cloudflare Turnstile、Lark Bot、GitHub Actions 定时任务。

## 2. 地址与资源标识

### 2.1 代码与本地目录

| 项目 | 当前值 | 状态 |
|---|---|---|
| 本地目录 | `/Users/lj/projects/BrightArk-Dental-Lab-Form` | `CONFIRMED_CODE` |
| GitHub 仓库 | https://github.com/0xpixer/BrightArk-Dental-Lab-Form | `CONFIRMED_CODE` |
| 默认分支 | `main` | `CONFIRMED_CODE` |
| 当前快照 commit | `8018cc6b19e2eac420757d49b2cd288aa5aa7090` | `NEEDS_RECHECK` |

### 2.2 线上地址

| 项目 | 当前值 | 状态 |
|---|---|---|
| 主业务域名 | https://idesign.thebrightark.com | `CONFIRMED_LIVE` |
| Vercel Production Alias | https://bright-ark-dental-lab-form.vercel.app | `CONFIRMED_LIVE` |
| Vercel 项目后台 | https://vercel.com/noclue-labs-projects/bright-ark-dental-lab-form | `CONFIRMED_LIVE` |
| Vercel Project Name | `bright-ark-dental-lab-form` | `CONFIRMED_LIVE` |
| Vercel Project ID | `prj_lsrjJJQ8hJH3Rl1wfs1pRlACGHOl` | `CONFIRMED_LIVE` |
| Vercel Team ID | `team_8A6xOK24dnCckBBZzA6xFPgV` | `CONFIRMED_LIVE` |
| Vercel Team Slug | `noclue-labs-projects` | `CONFIRMED_LIVE` |
| 当前快照部署 | `dpl_43q7iq3RmBEquLqt1sYxjnzFuoK3` | `NEEDS_RECHECK` |
| 当前快照部署检查页 | https://vercel.com/noclue-labs-projects/bright-ark-dental-lab-form/43q7iq3RmBEquLqt1sYxjnzFuoK3 | `NEEDS_RECHECK` |

补充 Alias：

- `https://bright-ark-dental-lab-form-noclue-labs-projects.vercel.app`
- `https://bright-ark-dental-lab-form-git-main-noclue-labs-projects.vercel.app`

Vercel Authentication/SSO 保护当前适用于非自定义域名；自定义生产域名对业务用户开放。

## 3. 技术架构

### 3.1 技术栈

| 层级 | 技术 |
|---|---|
| Web Framework | Next.js 14 App Router |
| UI | React 18, TypeScript, Tailwind CSS |
| 表单 | React Hook Form, Zod |
| Auth | NextAuth v5 beta, Credentials provider, JWT session |
| Database | Neon PostgreSQL |
| ORM/Migrations | Drizzle ORM, Drizzle Kit |
| File Storage | Vercel Blob direct client upload |
| PDF/Archive | PDFKit, JSZip |
| Spreadsheet Export | ExcelJS |
| 3D Preview | Three.js STL viewer |
| Icons | Morphicons and Lucide |
| Email | Resend |
| Human Verification | Cloudflare Turnstile |
| Operational Notification | Lark incoming webhook |
| Scheduled Jobs | GitHub Actions -> protected Next.js cron endpoints |

### 3.2 高层运行图

```mermaid
flowchart LR
  U[Browser User] --> N[Next.js App on Vercel]
  N --> A[NextAuth JWT]
  N --> D[(Neon PostgreSQL)]
  U -->|upload bytes with server-issued token| B[Vercel Blob]
  N -->|upload token callback| B
  N -->|verification/reset/plan alerts| R[Resend]
  N -->|new dental order| L[Lark Bot Webhook]
  N -->|signup/reset challenge| T[Cloudflare Turnstile]
  G[GitHub Actions] -->|Bearer CRON_SECRET| N
  N -->|external HTTPS redirect only| X[External treatment plan provider]
```

### 3.3 请求执行原则

1. 页面路由负责 UX 和初步可见性。
2. API route 使用 `requireSession`、`requirePortalUser`、`requireDashboardUser`、`requireAdmin` 或 `requireSuperadmin` 再次鉴权。
3. 数据查询按角色追加 owner/sales/doctor 条件。
4. 文件上传先向 `/api/upload` 申请 Vercel Blob client token，再由浏览器直接上传文件内容。
5. 数据库只保存文件 URL、文件名映射和业务字段，不保存文件二进制。

## 4. 域名入口与路由逻辑

### 4.1 根路径逻辑

`idesign.thebrightark.com` 是 iDesign 优先入口：

- 未登录：跳转 `/admin/login`，并保留安全的 `callbackUrl`。
- Doctor / Clinic Staff 登录后：进入 `/portal/overview`。
- Superadmin / Lab Admin / Sales 登录后：进入 `/admin/overview?view=aligners`。

其他 hostname 的 `/` 当前仍是 Dental Lab 新订单表单入口，而不是纯营销首页。

### 4.2 主要页面路由

```yaml
public:
  login: /admin/login
  register: /register
  shared_order: /admin/share/:token

dashboard:
  overview: /admin/overview
  dental_orders: /admin/submissions
  dental_order_detail: /admin/submissions/:id
  dental_order_edit: /admin/submissions/:id/edit
  dental_new_order: /admin/orders/new
  idesign_orders: /admin/idesign/orders
  idesign_order_detail: /admin/idesign/orders/:id
  idesign_new_order: /admin/idesign/orders/new
  imported_orders: /admin/imported-orders
  accounts: /admin/accounts
  profile: /admin/profile

portal:
  overview: /portal/overview
  dental_orders: /portal/orders
  dental_order_detail: /portal/orders/:id
  dental_order_edit: /portal/orders/:id/edit
  dental_new_order: /portal/orders/new
  draft_edit: /portal/drafts/:id
  idesign_orders: /portal/idesign/orders
  idesign_order_detail: /portal/idesign/orders/:id
  idesign_new_order: /portal/idesign/orders/new
  profile: /portal/profile
```

### 4.3 Sidebar 结构

Dashboard sidebar：

1. Overview
2. iDesign | Clear Aligners
   - My Orders
   - New Orders
3. Dental Lab Orders
   - Submissions
   - New Order
4. Admin
   - Imported Order Records：Superadmin、Lab Admin 可见
   - Accounts：仅 Superadmin 可见
5. My Profile

Portal sidebar：Overview、iDesign My Orders/New Orders、Dental Lab Orders/New Order、My Profile。

## 5. 账号、认证与安全

### 5.1 登录与 session

- 登录方式：邮箱/用户名 + 密码。
- 密码哈希：bcrypt。
- Session：NextAuth JWT。
- 每次 session 刷新会从数据库重新读取账号角色、启用状态和 `passwordChangedAt`。
- 停用账号会被拒绝。
- 密码修改后，旧 session 会失效。
- Middleware 只检查是否存在已登录 session；具体角色和资源归属必须由 layout/API 继续检查。

### 5.2 Doctor 自助注册

```yaml
required:
  - email
  - password
  - full_name
  - clinic_name
  - clinic_address
  - turnstile_token
flow:
  - verify_turnstile
  - enforce_rate_limits
  - send_6_digit_code_via_resend
  - store_pending_registration
  - verify_code
  - create_doctor_account_and_primary_clinic_transactionally
code_expiry: 15_minutes
maximum_code_attempts: 5
```

全局数据库限流：

- 每 IP 每小时最多 10 次注册请求。
- 每邮箱每分钟最多 1 封验证码。
- 每邮箱每小时最多 3 封验证码。
- 每 IP 每小时最多 30 次验证码尝试。
- Gmail 的点号和 `+alias` 会归一到同一邮箱配额。

### 5.3 密码重置

- 登录失败后提供邮箱验证码重置入口。
- Turnstile + Resend。
- 对不存在的邮箱返回通用响应，避免账号枚举。
- 验证码 15 分钟过期，最多尝试 5 次。
- 成功重置后使旧 session 失效。

### 5.4 隐藏 Superadmin

- 隐藏账号用户名：`arrow7440`。
- 只有该账号本人能在 Accounts 列表中看到自己。
- 其他 Superadmin 也不会在 Accounts 列表中看到该账号。
- 实现位置：`src/lib/admin/accountIdentity.ts`。

## 6. 角色与权限模型

### 6.1 角色定义

```yaml
roles:
  superadmin:
    display_name: Superadmin
  admin:
    display_name: Lab Admin
  sales:
    display_name: Sales
  doctor:
    display_name: Doctor
  clinic_staff:
    display_name: Clinic Staff
```

### 6.2 归属关系

```yaml
doctor_owns_orders:
  dental_key: orders.submitted_by
  idesign_key: idesign_cases.doctor_account_id

clinic_staff_scope:
  relation: admin_users.linked_doctor_id
  behavior: inherit_linked_doctor_order_scope

sales_scope:
  doctor_relation: sales_doctor_assignments
  dental_behavior: see_orders_submitted_by_served_doctors
  idesign_behavior: see_cases_with_matching_sales_account_id
```

重要：iDesign 的 Sales scope 是 `salesAccountId` 直接分配，不是自动从 Doctor 的 Sales 关系动态推导。导入记录或病例分配时必须同步正确设置 Sales 和 Doctor。

### 6.3 权限矩阵

| 功能 | Superadmin | Lab Admin | Sales | Doctor | Clinic Staff |
|---|---:|---:|---:|---:|---:|
| 查看 Dental Lab 全部订单 | 是 | 是 | 否 | 否 | 否 |
| 查看归属范围 Dental Lab 订单 | 是 | 是 | 服务 Doctor | 自己 | 关联 Doctor |
| 代 Doctor 提交 Dental Lab 订单 | 任意 active Doctor | 任意 active Doctor | 仅服务 Doctor | 自己 | 关联 Doctor |
| 编辑 Pending Dental Lab 订单 | 是 | 否，仅状态/备注 | 范围内 | 自己 | 关联 Doctor |
| 更新 Dental Lab 状态 | 是 | 是 | 否 | 否 | 否 |
| 编辑 Dental Lab 内部备注 | 是 | 是 | 否 | 否 | 否 |
| 删除 Dental Lab 订单 | 是 | 否 | 否 | 否 | 否 |
| 查看 Dental Lab 联系敏感字段 | 是 | 已脱敏 | 范围内 | 自己 | 关联 Doctor |
| 上传最终生产文件 | 是 | 是 | 否 | 否 | 否 |
| 追加普通订单文件/消息 | 是 | 是 | 范围内 | 自己 | 关联 Doctor |
| 导出/下载范围内 Dental Lab 数据 | 是 | 是 | 是 | 是 | 是 |
| 管理账号和角色 | 是 | 否 | 否 | 否 | 否 |
| 管理 Sales-Doctor scope | 是 | 否 | 否 | 否 | 否 |
| 查看 iDesign 病例 | 全部 | 全部 | 已分配 | 自己 | 关联 Doctor |
| 发布 iDesign review link | 是 | 是 | 否 | 否 | 否 |
| 更新 iDesign editable link | 是 | 是 | 否 | 否 | 否 |
| 审批 iDesign 方案 | 否 | 否 | 否 | 是 | 是 |
| 建立/管理佩戴日程 | 否 | 否 | 否 | 是 | 是 |
| 查看 iDesign editable link | 是 | 是 | 是 | 是 | 是 |
| 查看 Imported Order Records | 是 | 是 | 否 | 否 | 否 |
| 创建/分配 Imported Records | 是 | 否 | 否 | 否 | 否 |

### 6.4 Lab Admin 脱敏逻辑

Lab Admin 查看 Dental Lab 订单时隐藏：

- Email
- Clinic Name
- Delivery Address
- Billing Address

生成的 PDF 同样不显示邮箱、Clinic 和地址，但显示 Dentist Name。

### 6.5 账号管理约束

- Accounts 页面仅 Superadmin 使用。
- Superadmin 可创建账号、修改角色、Actor Name、启用状态、密码、Doctor 关联和 Sales 服务 Doctor 列表。
- 系统保护最后一个 active Superadmin，避免被降级或停用。
- Doctor 可以在 My Profile 修改自己的姓名、邮箱、电话和多个 Clinic。
- Clinic Staff 可修改自己的 Actor Name，也可维护关联 Doctor 的 Clinic 列表；不能修改 Doctor 登录邮箱。

## 7. Dental Lab Orders 运行逻辑

### 7.1 新订单表单

当前为 3 步：

1. **Case Details**：Order Information、Treatment Type、Instructions 在同一容器。
2. **Tooth Selector & Shade**：FDI 牙位图、Shade、Stump Shade。
3. **Upload Files**：Files 和 Cloud Links。

行为：

- Section 可折叠，标题可点击折叠。
- 输入后本地自动保存；已登录 Doctor/Clinic Staff 会在约 850ms debounce 后保存数据库 draft。
- 未登录用户提交时保留当前数据并弹出登录/注册窗口，不清空表单。
- Superadmin、Lab Admin、Sales 代提交时必须选择 Doctor；Sales 只能选择服务范围内 Doctor。
- 当前业务要求是表单字段和文件均允许为空；如填写 email，仍需满足 email 格式。
- 订单号格式：Jakarta 日期 `YYYYMMDDXX`，`XX` 为当天 `01-99` 顺序号。
- Fixed Restoration 是默认 Treatment Type。

### 7.2 文件能力

- 单一拖放区可一次上传多文件。
- 支持图片、PDF、STL/OBJ/PLY、ZIP/RAR/7Z/TAR/GZ、DICOM 类文件。
- 通用文件单个最大值：500 MB。
- 图片支持缩略图/弹窗预览。
- STL 支持 Three.js 3D 预览。
- 支持多个 Cloud Drive URL；系统只保存链接，不对第三方网盘做 OAuth 或同步。
- 已提交订单可继续追加普通文件。
- Superadmin/Lab Admin 有独立 Final Production Files 区域，Doctor 可下载和预览图片。

### 7.3 提交流程

```mermaid
sequenceDiagram
  participant User
  participant App
  participant DB
  participant Lark
  User->>App: Submit order
  App->>App: Validate session, role, owner and payload
  App->>DB: Insert orders + initial activity
  DB-->>App: order id/order number
  App-->>User: Success response
  App-->>Lark: Background webhook using waitUntil
  Lark-->>App: Success or timeout/error
  App->>DB: Record successful lark_notifications
```

Lark 失败不会回滚已保存订单。当前没有 Lark 定时补发或历史扫描，因此失败消息需要从 Vercel logs 发现后人工处理。

### 7.4 状态机

```text
Pending -> Lab Designing -> In Production -> Shipped -> Delivered -> Re-Do -> Completed
                                                                  \-> Canceled
```

说明：

- 实际 UI 允许从下拉框选择状态，不强制只能顺序前进。
- `Completed` 和 `Canceled` 是终止状态，不显示 overdue。
- 非终止状态在 `statusUpdatedAt` 超过 3 天未变化时，订单行显示粉色 overdue 提醒。
- `Delivered` 超过 14 天后，由 GitHub Actions 自动变为 `Completed`。
- 每次状态或 Notes 变更写入 `order_activities`，记录日期、Actor Name、角色和详情。

### 7.5 消息、未读与分享

- 每个订单有独立 message thread。
- 支持文字和图片。
- Doctor/Clinic Staff、Lab、Admin 使用不同消息气泡样式。
- `order_message_reads` 按用户记录阅读时间。
- Overview 的 New Messages 面板只列当前用户尚未看过、且最新消息不是自己发送的订单。
- 点击新消息跳到订单详情并打开 Message，读取状态随后更新。
- 订单可生成 token 分享链接，可选择 7 天、30 天或不过期。
- 分享下载次数记录在 `shared_links.download_count`。

### 7.6 输出

- PDF：生成易读的订单报告，过滤空值；下载 URL 使用可点击的 `Download` 文本。
- ZIP：包含订单文件和 Final Production Files。
- Excel：Submissions 页面可导出当前可访问订单。
- PDF 隐私：隐藏 Clinic、Email、Delivery Address、Billing Address；保留 Dentist Name。

## 8. iDesign | Clear Aligners 运行逻辑

### 8.1 两类数据

| 类型 | 表 | 用途 |
|---|---|---|
| Imported commercial/order records | `idesign_orders` | 从历史 CSV/Lingoral 导入的商业和订单追踪数据 |
| Clinical cases | `idesign_cases` | 平台中新建或从 iAlign 导入记录同步出的临床病例 |

`idesign_cases.order_type` 当前为 `clear_aligner`，用于与 Dental Lab `orders` 完全分离。

Imported Record category 为 `iAlign` 时，可与临床病例同步/回填。Doctor 和 Sales 账号可以后续分配给历史记录，使对应用户看到旧订单。

### 8.2 iDesign 新订单

Step 1 - Information Entry：

- 必填：Name、Gender、Date of Birth。
- 必填文件：Upper Model STL、Lower Model STL、Frontal View、Frontal Smile、Profile View。
- 可选：Panoramic X-ray、Lateral Ceph、六类 intraoral photos、CBCT。
- 上传图片使用每个 slot 对应的视觉示例图。

Step 2 - Plan Design / Clinical Info：

- Dentition Stage。
- 五组 FDI 牙位多选：Extraction、Lock、Attachment Restricted、IPR Restricted、Reserve Space。
- Maxillary/Mandibular Midline。
- Left/Right Canine and Molar Relationship。
- Collision Resolution：Expansion、IPR regions、Molar Distalization 的 Not Allowed flags。
- Remarks，最大 500 字符。

服务端再次验证 Step 1 必填字段和必填文件，不能只依赖浏览器。

### 8.3 治疗方案链接

当前没有外部设计平台 API。实现方式是保存外部 HTTPS URL：

```yaml
review_links:
  storage: idesign_treatment_plans
  versioning: V1, V2, V3...
  behavior: immutable_history_per_version
  publisher: Superadmin_or_Lab_Admin

editable_link:
  storage: idesign_cases.current_editable_url
  count: one_current_link_per_case
  viewer:
    - Superadmin
    - Lab_Admin
    - Sales_in_scope
    - Doctor_owner
    - Linked_Clinic_Staff
```

用户界面不显示第三方平台品牌，维持 BrightArk 统一体验。点击链接经过 `/api/idesign/cases/:id/open` 做权限检查和访问活动记录后再跳转。

### 8.4 方案审批和通知

```text
No Plan -> Awaiting Clinical Review -> Clinical Review Approved
```

- Superadmin/Lab Admin 发布新版本后，Doctor/Clinic Staff 收到站内和邮件通知。
- Doctor/Clinic Staff 可以批准方案。
- “Review completed” 等事件通知 Lab 侧继续处理。
- 站内通知使用 `dedupeKey` 防止重复。
- 方案、审批和链接访问写入 `idesign_case_activities`。

`KNOWN_GAP`：Superadmin/Lab Admin 的方案管理入口目前位于订单详情页内部，发布新版本使用折叠区域，发现性较弱。后续 UI 应增加明显的 `Manage Case` / `Add Treatment Plan` 操作，但不改变现有 API 和权限。

### 8.5 Aligner 佩戴日程

- 仅 Doctor 或关联 Clinic Staff 可以建立和调整。
- 默认每 step 10 天；提供 7/10/14 天快捷值，也支持每 step 自定义 1-60 天。
- Upper/Lower 暂时共用同一套 step timeline。
- 输入第一天和总步数后计算预计完成日期。
- 可 Pause/Resume、确认进入下一步并重新计算预计日期。
- 在建议换下一副牙套前 1 天发送提醒；提醒是建议，不自动替 Doctor 做临床决定。
- 可以在订单尚未标记 Delivered 时开始 schedule，避免后台状态遗漏阻塞医生。

### 8.6 iDesign 数据可见性

- Superadmin、Lab Admin：所有病例。
- Sales：仅 `salesAccountId` 等于当前账号的记录。
- Doctor：仅 `doctorAccountId` 等于当前账号的记录。
- Clinic Staff：使用 `linkedDoctorId` 继承 Doctor scope。
- Imported commercial fields 对 Doctor/Clinic Staff 不开放。

`KNOWN_GAP`：Aligners Overview 当前面向 Superadmin 和 Sales；Lab Admin 虽能访问全部 iDesign 病例，但 Overview 可见性与病例权限并不完全一致。修改 Overview 权限前需先确认产品意图。

### 8.7 未来预留

- iTracker 周期性口内照片尚未实现。
- 未来需要新增 patient/device/session/photo 数据模型时，应关联 `idesign_cases.id`，不要把照片直接塞进 `idesign_cases.file_urls` 的无结构数组。
- 外部设计平台若未来提供 API，应新增 provider adapter，不要把 provider 名称散落到 UI 和业务表。

## 9. 数据库模型

当前 schema 共 20 张业务表：

| 表 | 责任 | 关键关系 |
|---|---|---|
| `admin_users` | 所有账号和角色 | `linked_doctor_id` 支持 Clinic Staff |
| `pending_registrations` | 待验证注册 | 验证成功后转为 `admin_users` |
| `signup_rate_limits` | 注册/验证限流计数 | Postgres 原子共享限流 |
| `pending_password_resets` | 密码重置验证码 | FK -> `admin_users` |
| `doctor_clinics` | Doctor 多 Clinic/地址 | FK -> `admin_users` |
| `sales_doctor_assignments` | Sales 服务 Doctor 多对多 | 复合主键 sales+doctor |
| `orders` | Dental Lab 订单 | `submitted_by` -> Doctor owner |
| `order_drafts` | Dental Lab 自动保存草稿 | `owner_id` -> Doctor |
| `order_activities` | Dental 状态/备注历史 | FK -> `orders` |
| `order_messages` | 订单消息 | FK -> `orders` |
| `order_message_reads` | 用户消息已读点 | order+user 复合主键 |
| `shared_links` | Dental 分享链接 | token + expiry + count |
| `lark_notifications` | 成功发送 Lark 的订单去重记录 | order 唯一 |
| `idesign_orders` | 导入的销售/商业订单记录 | 可关联 Sales/Doctor |
| `idesign_cases` | Clear Aligner 临床病例 | 可关联 imported order/Sales/Doctor |
| `idesign_treatment_plans` | 版本化 review links | case+version 唯一 |
| `idesign_case_activities` | iDesign 审计历史 | FK -> case |
| `idesign_treatment_courses` | 每病例一套佩戴课程 | case 唯一 |
| `idesign_treatment_steps` | 每一步周期和实际状态 | course+step 唯一 |
| `idesign_notifications` | 站内/邮件通知 | user+dedupe key 唯一 |

Migration：`drizzle/0000_*.sql` 至 `drizzle/0023_wandering_juggernaut.sql`。

### 9.1 数据分离原则

- Dental Lab 使用 `orders`。
- iDesign 商业导入数据使用 `idesign_orders`。
- iDesign 临床工作流使用 `idesign_cases` 及其子表。
- 不要用 Dental Lab status 更新 iDesign status，也不要把两个模块合并到同一订单列表。

## 10. API 分组

### 10.1 Auth

```text
/api/auth/[...nextauth]
/api/auth/register
/api/auth/register/verify
/api/auth/password-reset/request
/api/auth/password-reset/confirm
```

### 10.2 Dental Lab

```text
/api/orders
/api/orders/:id/files
/api/orders/:id/messages
/api/admin/orders
/api/admin/orders/:id
/api/admin/orders/:id/download
/api/admin/orders/:id/production-files
/api/admin/orders/:id/share
/api/admin/orders/export
/api/portal/orders
/api/portal/orders/:id
/api/portal/orders/:id/download
/api/portal/drafts
/api/portal/drafts/:id
/api/overview
```

### 10.3 iDesign

```text
/api/idesign/cases
/api/idesign/cases/:id
/api/idesign/cases/:id/open
/api/idesign/cases/:id/plans
/api/idesign/cases/:id/schedule
/api/idesign/notifications
/api/admin/idesign/orders
/api/admin/idesign/orders/assign
/api/admin/idesign/overview
```

### 10.4 Accounts/Profile/Shared/Upload/Cron

```text
/api/admin/accounts
/api/admin/accounts/:id
/api/admin/doctors
/api/admin/profile
/api/admin/profile/password
/api/portal/profile
/api/admin/share/:token
/api/admin/share/:token/download
/api/upload
/api/cron/complete-delivered-orders
/api/cron/idesign-step-reminders
```

## 11. 第三方连接清单

### 11.1 Neon PostgreSQL

```yaml
provider: Neon
purpose: primary_relational_database
library: '@neondatabase/serverless + drizzle-orm'
connection_direction: Vercel_Functions_to_Neon
required_env:
  - DATABASE_URL
  - DATABASE_URL_UNPOOLED
  - PGHOST
  - PGHOST_UNPOOLED
  - PGUSER
  - PGDATABASE
  - PGPASSWORD
  - POSTGRES_URL
  - POSTGRES_URL_NON_POOLING
status: CONFIRMED_LIVE
management: Vercel project Storage/Marketplace integration
```

不要在普通应用请求中自动执行 migration。当前部署 build script 会先运行 migration，再 build。

### 11.2 Vercel Blob

```yaml
provider: Vercel Blob
purpose: order_files_message_images_and_case_data
upload_pattern: client_direct_upload_with_server_token_callback
general_max_file_size: 500_MB
message_image_max_file_size: 15_MB
stores:
  dental_default:
    env: BLOB_READ_WRITE_TOKEN
    store_id: store_4heDQTQBeDImiCIc
  idesign_uploads:
    env: UPLOADS_READ_WRITE_TOKEN
    store_id: store_LLB2Bxo2qibY1tUw
routing:
  idesign_prefix: prefer_UPLOADS_then_fallback_BLOB
  other_prefix: prefer_BLOB_then_fallback_UPLOADS
status: CONFIRMED_LIVE
```

Vercel 曾对 `BLOB_READ_WRITE_TOKEN` 报告 `readable-secret` 安全提示。应在 Vercel 检查 secret visibility，必要时轮换 Token；不要把 Token 输出到日志或客户端。

### 11.3 Resend

```yaml
provider: Resend
purpose:
  - signup_verification_code
  - password_reset_code
  - idesign_plan_notifications
  - idesign_step_reminders
required_env:
  - RESEND_API_KEY
  - EMAIL_FROM
status: CONFIRMED_LIVE
failure_behavior:
  registration: account_is_not_created_until_code_is_verified
  notification: record_in_app_even_if_email_delivery_needs_review
```

Sender domain 必须在 Resend 完成 DNS 验证。

### 11.4 Cloudflare Turnstile

```yaml
provider: Cloudflare Turnstile
purpose: protect_public_signup_and_password_reset
verification_endpoint: https://challenges.cloudflare.com/turnstile/v0/siteverify
required_env:
  - NEXT_PUBLIC_TURNSTILE_SITE_KEY
  - TURNSTILE_SECRET_KEY
  - TURNSTILE_ALLOWED_HOSTNAMES
status: CONFIRMED_LIVE
failure_mode: fail_closed_for_new_signup_and_reset
```

Allowed hostnames 必须至少覆盖 `idesign.thebrightark.com` 和实际使用的 production alias，且不包含协议或路径。

### 11.5 Lark Bot

```yaml
provider: Lark incoming webhook
purpose: notify_lab_after_dental_order_submission
required_env:
  - LARK_WEBHOOK_URL
execution: immediate_background_send_via_waitUntil
timeout: 10_seconds
success_dedupe: lark_notifications.order_id_unique
retry: none
scheduled_scan: none
status: CONFIRMED_LIVE
```

通知包含订单号和 Patient Name。Webhook URL 是 secret，不应记录在本文档或代码。

### 11.6 GitHub Actions

```yaml
repository: 0xpixer/BrightArk-Dental-Lab-Form
required_repository_secret:
  - CRON_SECRET
workflows:
  complete_delivered_orders:
    file: .github/workflows/complete-delivered-orders.yml
    schedule: every_3_hours
    endpoint: https://bright-ark-dental-lab-form.vercel.app/api/cron/complete-delivered-orders
  idesign_step_reminders:
    file: .github/workflows/idesign-step-reminders.yml
    schedule: daily_01_00_UTC_08_00_Asia_Jakarta
    endpoint: https://idesign.thebrightark.com/api/cron/idesign-step-reminders
authentication: Authorization_Bearer_CRON_SECRET
status: CONFIRMED_CODE
```

GitHub Secret 的值无法从 API 回读。Vercel `CRON_SECRET` 和 GitHub Repository Secret 必须完全一致；这里使用 Repository Secrets，不依赖 GitHub Environment Secrets。

### 11.7 外部治疗方案链接

```yaml
provider: external_link_only
known_operational_tool: Lingoral
api_integration: none
oauth: none
stored_data:
  - versioned_review_https_urls
  - one_current_editable_https_url
security: authorization_checked_before_redirect
status: CONFIRMED_CODE
```

### 11.8 Cloud Drive Links

- 用户可保存多个第三方云盘下载链接。
- 没有 Google Drive、Dropbox、OneDrive 等 OAuth/API connector。
- 平台不验证第三方链接是否仍有效，也不复制其内容。

### 11.9 Vercel Project Connectors 说明

Vercel Connector 列表当前未返回独立 connector 项，但 Environment/Storage metadata 确认 Neon 和两个 Blob Store 已接入。运维时以 Vercel Project 的 Storage、Environment Variables 和 Deployment Logs 为准。

## 12. 环境变量目录

只记录名称，不记录值。

### 12.1 Core/Auth

```text
APP_URL
NEXTAUTH_URL
AUTH_SECRET
NEXTAUTH_SECRET
CRON_SECRET
```

### 12.2 Database

```text
DATABASE_URL
DATABASE_URL_UNPOOLED
POSTGRES_URL
POSTGRES_URL_NON_POOLING
PGHOST
PGHOST_UNPOOLED
PGUSER
PGDATABASE
PGPASSWORD
```

### 12.3 Storage

```text
BLOB_READ_WRITE_TOKEN
UPLOADS_READ_WRITE_TOKEN
```

### 12.4 Email and Human Verification

```text
RESEND_API_KEY
EMAIL_FROM
NEXT_PUBLIC_TURNSTILE_SITE_KEY
TURNSTILE_SECRET_KEY
TURNSTILE_ALLOWED_HOSTNAMES
```

### 12.5 Notifications

```text
LARK_WEBHOOK_URL
```

### 12.6 环境分布注意事项

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 是 build-time public value，修改后必须重新部署。
- Secret 需按 Production/Preview/Development 的实际需要配置；不要假设 Production Secret 自动出现在 Preview。
- 本地 `.env.local` 和 `.vercel/.env.*.local` 都不得提交 Git。
- `APP_URL` 应指向稳定的 production origin，用于邮件和服务器生成绝对链接。

## 13. 部署、Migration 与定时任务

### 13.1 NPM scripts

```yaml
dev: next dev
build: npm run db:migrate && next build
db_generate: drizzle-kit generate
db_migrate: drizzle-kit migrate
db_studio: drizzle-kit studio
```

### 13.2 发布顺序

1. 修改 schema。
2. 运行 `npm run db:generate` 生成 migration。
3. 检查 SQL 是否只包含预期变更。
4. 运行相关测试和 `npx next build`；本地 build 不应无意连接 production DB。
5. 提交代码和 migration。
6. Push `main` 触发 Vercel deployment。
7. Vercel build 运行 `npm run db:migrate && next build`。
8. 检查 Vercel Deployment Logs、Functions Logs 和线上 smoke test。

注意：当前 build 会操作配置所指向的数据库。执行 build/migration 前必须确认 `DATABASE_URL` 对应环境，避免把测试 migration 跑到 production。

### 13.3 定时任务

| Job | 频率 | 功能 | 失败影响 |
|---|---|---|---|
| Complete Delivered Orders | 每 3 小时 | Delivered 14 天后变 Completed | 状态延迟，需要重跑 workflow |
| iDesign Step Reminders | 每日 08:00 Jakarta | 提前 1 天建议 Doctor 换下一 step | 当日提醒遗漏，可手动重跑 |

两个 endpoint 都必须校验 `Authorization: Bearer <CRON_SECRET>`。

## 14. 关键代码地图

| 位置 | 用途 |
|---|---|
| `src/lib/db/schema.ts` | 全部 Drizzle 数据模型 |
| `drizzle/` | SQL migrations 和 migration metadata |
| `src/lib/admin/roles.ts` | Role 常量、类型和显示名称 |
| `src/lib/admin/session.ts` | 服务端 session/role guards |
| `src/lib/admin/accountIdentity.ts` | Actor Name 和隐藏 Superadmin 规则 |
| `src/lib/portal/access.ts` | Doctor/Clinic Staff owner resolution |
| `src/lib/sales/access.ts` | Sales Dental Lab scope |
| `src/lib/idesign/access.ts` | iDesign role scope 和 action permissions |
| `src/lib/siteRouting.ts` | iDesign hostname 和默认首页逻辑 |
| `src/lib/orderStatus.ts` | Dental 状态、颜色、overdue、auto-complete |
| `src/lib/uploads/storeToken.ts` | Dental/iDesign Blob store token 路由 |
| `src/app/api/upload/route.ts` | Blob upload token handler |
| `src/app/api/orders/route.ts` | Dental order create/list 和 Lark trigger |
| `src/app/api/admin/orders/[id]/route.ts` | Admin status/notes/edit/delete 权限 |
| `src/app/api/portal/orders/[id]/route.ts` | Doctor/Staff/Sales pending edit 权限 |
| `src/app/api/idesign/cases/` | iDesign cases、plans、schedule、redirect API |
| `src/components/idesign/IDesignCaseDetail.tsx` | iDesign case detail 和 plan UI |
| `.github/workflows/` | Production cron callers |
| `README.md` | 开发、环境和 signup setup 摘要 |

## 15. 测试覆盖地图

当前存在针对以下核心逻辑的单元测试：

- Account identity 和 current session。
- File type、file slot、STL/image preview 判定。
- Dental order scope、status、submission、activity、messages、files。
- Dashboard overview metrics 和 Excel export。
- Sales access。
- Signup protection 和 password reset。
- Site routing。
- Upload Blob store token routing。
- Lark payload/behavior。
- iDesign access、cases、orders、metrics、schedule。

UI 或权限相关修改至少应验证：

1. 目标角色能看到正确入口。
2. 无权限角色直接访问 URL/API 返回 403/404，而不是只隐藏按钮。
3. Doctor/Clinic Staff/Sales 不能读取其他 owner 的 ID。
4. Lab Admin 的 Dental 联系资料仍被脱敏。
5. 新文件上传同时覆盖 Dental 和 iDesign 两种 Blob token 路径。
6. 新 schema 有 migration 且 Production build 可执行。

## 16. 已知风险与维护注意事项

### P0/P1 - 权限和数据风险

- 所有新 iDesign query 必须复用 `getIDesignAccessCondition` 或等价服务端约束。
- 所有新 Dental query 必须按 Admin/Sales/Portal scope 处理，不能只按订单 ID 查询。
- Sales 与 Doctor 的业务归属有两条路径：Dental 使用 served doctors；iDesign 使用 case/order 的 `salesAccountId`。修改分配逻辑时不要混为一谈。
- Build script 自动 migration；错误数据库 URL 会直接影响对应数据库。

### P2 - 运维风险

- Lark 没有 retry/backfill；即时 webhook 失败会丢失通知，但订单仍保存。
- GitHub Actions 依赖 GitHub 和 Vercel 两边一致的 `CRON_SECRET`。
- Blob Store 曾经出现 suspended/not found，上传故障首先检查 Vercel Blob Store 状态、Token 与 store routing。
- Resend sender domain 或 API Key 异常会导致注册验证码、密码重置或 iDesign 邮件无法送达。

### P2 - 产品/UI 缺口

- iDesign treatment plan 管理入口不够明显，应增加显式 `Manage Case`/`Add Treatment Plan`。
- Aligners Overview 的 Lab Admin 可见性与其病例权限不完全一致，需要产品确认。
- iTracker 照片随访仅为未来规划，尚无数据表或 UI。

## 17. AI 修改项目时的决策规则

```yaml
before_change:
  - identify_module: dental_or_idesign_or_shared
  - identify_affected_roles
  - inspect_server_side_access_guard
  - inspect_schema_and_existing_migrations
  - inspect_existing_shared_component_before_building_new_one

for_connected_form_change:
  update_together:
    - frontend_fields
    - zod_validation
    - api_mapping
    - database_schema
    - migration
    - admin_detail_view
    - pdf_export
    - excel_export_if_relevant
    - autosave_draft_shape

for_role_change:
  verify:
    - sidebar_visibility
    - page_layout_guard
    - api_guard
    - database_query_scope
    - sensitive_field_redaction
    - direct_url_access

for_upload_change:
  verify:
    - allowed_mime_and_extension
    - size_limit
    - blob_store_selection
    - upload_token_auth
    - persisted_url_mapping
    - detail_page_rendering
    - preview_behavior
    - download_and_zip

completion_boundary:
  - implementation
  - migration_if_needed
  - relevant_tests
  - production_build_check
  - responsive_or_live_UI_check_when_visual
```

## 18. 快速故障定位

| 症状 | 首先检查 |
|---|---|
| `Forbidden` | 当前 DB 角色、账号 active、API guard、owner/sales assignment |
| 登录后跳错首页 | hostname、`callbackUrl`、`src/lib/siteRouting.ts` |
| `column ... does not exist` | migration 是否已生成并在目标 Neon DB 执行 |
| `Vercel Blob: store does not exist/suspended` | Vercel Storage 状态、对应 token、`storeToken.ts` prefix |
| 上传成功但详情看不到 | `file_urls` slot key、追加 API、详情组件文件归一化 |
| 注册/重置收不到邮件 | Resend logs、verified sender、`EMAIL_FROM`、API key、spam folder |
| Turnstile unavailable | site key build target、secret、allowed hostname、Cloudflare widget domain |
| GitHub workflow success但业务未执行 | endpoint response body、Vercel logs、两端 `CRON_SECRET` |
| Lark 无通知 | `LARK_WEBHOOK_URL`、Vercel function logs、10s timeout、`lark_notifications` |
| Sales 看到过多 iDesign 数据 | `salesAccountId` 是否为空/错误、access condition 是否应用 |
| Clinic Staff 看不到订单 | `linkedDoctorId` 是否正确 |

## 19. 文档刷新触发条件

发生以下任一变化后更新本文档：

- 新角色或角色权限变化。
- 新的第三方 service、API、webhook、storage 或 domain。
- 数据库新增/删除表或核心关系变化。
- Dental/iDesign status workflow 变化。
- Production domain、GitHub repository、Vercel project/team 变化。
- Auth、注册、邮箱验证或密码重置流程变化。
- 定时任务频率、endpoint 或 secret 管理方式变化。

更新时同时修改顶部 `snapshot_date` 和 `snapshot_commit`，并重新确认线上 deployment、环境变量名称和 workflow。
