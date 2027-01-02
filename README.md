# Smart Product UI

Smart Product System 的 Vue 前端，包含商城、会员中心和管理后台。后端项目位于同级目录 `../smart-product-system`，所有业务请求通过 Gateway `/api` 进入后端。

## 功能与身份

- **游客**：浏览商城、搜索商品、查看抢购活动，登录或注册会员。
- **会员**：维护资料和地址，管理购物车，下单、模拟支付、取消、确认收货和申请售后，使用会员 AI。
- **管理员**：管理分类、品牌、SPU/SKU、图片和库存，处理发货及售后审核。

系统只保留一个固定管理员和多个普通会员。支付、退款和物流页面展示的是后端模拟业务流程。

## 技术栈

- Vue 3、TypeScript、Vite
- Vue Router、Pinia
- Element Plus、Axios
- Playwright
- Nginx、Docker 多阶段构建

## 本地启动

### 环境要求

- Node.js 24 和 npm。
- 后端基础设施、Gateway 和业务服务已启动。
- Gateway 默认地址为 `http://127.0.0.1:8080`。

### 安装与运行

```powershell
npm ci
npm run dev
```

Vite 默认监听 `http://127.0.0.1:5173`，并将 `/api` 代理到 `http://127.0.0.1:8080`。

常用入口：

- 商城：`http://127.0.0.1:5173/storefront`
- 管理后台：`http://127.0.0.1:5173/admin`
- 统一登录：`http://127.0.0.1:5173/login`
- 会员注册：`http://127.0.0.1:5173/member/register`

本地账号由后端开发数据提供，见后端根 `README.md`。

## 目录结构

```text
src/
├─ apps/
│  ├─ admin/           # 管理后台页面、API、组件和类型
│  ├─ auth/            # 统一登录页
│  ├─ member/          # 会员中心、购物车、结算、订单和 AI
│  ├─ merchant/        # 商家工作台入口
│  └─ storefront/      # 商城首页、商品搜索和活动展示
├─ shared/
│  ├─ api/http.ts      # Axios 实例、身份请求头和统一错误处理
│  ├─ components/      # 分页、图片等公共组件
│  ├─ stores/          # 当前身份和跨身份会话协调
│  └─ types/           # 通用 API 类型
├─ router/index.ts     # 路由、登录守卫和角色守卫
├─ App.vue
└─ main.ts
tests/                 # Playwright 端到端测试
deploy/
├─ docker/frontend.Dockerfile
└─ nginx.conf
```

页面按业务域组织，跨域共享能力放在 `shared`。管理后台与会员各自维护 API、类型和状态，避免互相引用业务私有逻辑。

## 路由与权限

| 路径 | 页面 | 权限 |
| --- | --- | --- |
| `/storefront` | 商城首页 | 公开 |
| `/login` | 统一登录 | 公开，已登录时进入对应首页 |
| `/member/register` | 会员注册 | 游客 |
| `/member/center` | 会员中心 | 会员 |
| `/cart`、`/checkout` | 购物车、结算 | 会员 |
| `/orders`、`/orders/:id` | 订单列表、详情 | 会员 |
| `/admin` | 管理工作台 | 管理员 |
| `/admin/products`、`/admin/categories`、`/admin/brands` | 商品相关管理 | 管理员 |
| `/admin/inventory` | 库存管理 | 管理员 |
| `/admin/orders`、`/admin/after-sales` | 订单与售后管理 | 管理员 |

`/admin/login` 和 `/member/login` 会跳转到统一登录页，并保留身份及原目标路径。未知路径回到商城首页。

## 会话与身份切换

- 管理员和会员 token 分别存储，当前活动身份只有 `guest`、`member`、`admin` 一种。
- 新登录或注册前先退出原身份，避免管理员与会员会话混用。
- 主动退出会清理两边会话和会员 AI 对话，再切换为游客。
- 关闭标签页不等于退出；token 和后端会话在过期前仍可继续使用。
- 受保护请求收到 `401` 时清理对应本地身份，并跳转统一登录页。
- 多标签页通过 `storage` 事件同步身份变化。

前端守卫用于页面导航，最终权限仍由 Gateway 和后端服务校验。

## API 约定

`src/shared/api/http.ts` 统一处理：

- `VITE_API_BASE_URL`，默认 `/api`。
- 15 秒请求超时和管理员、会员 Bearer token。
- `ApiResponse<T>`，业务码为 `SUCCESS` 时返回 `data`，否则抛出错误信息。
- HTTP 401 的身份清理和登录跳转。
- 网络、限流、维护和后端业务错误提示。

商品和订单同时支持页码分页与游标分页。页码模式展示总数、页码、每页条数和指定页跳转；游标模式用于连续加载，游标与查询条件绑定。

## 智能售后助手

售后管理页提供助手设置和每笔待审核申请的“智能审核”入口：

- 设置支持 `PREVIEW`（后台自动预审）、`SINGLE_AUTO`（单笔自动审核）、`ALL_AUTO`（全部自动审核）和 `DISABLED`（停用），以及自动通过金额上限、售后期限和自动拒绝开关。
- 自动模式由 Python 后台分批处理，页面明确展示各模式含义；规则代码和风险标记映射为中文，原始标识放入折叠的技术详情。
- 状态区域显示自动领取状态、待审核数量、今日成功/转人工/异常、任务额度及模型调用和 Token 用量；自动模式下每 15 秒刷新状态与列表。
- 审核抽屉展示小总结、事实依据、命中规则、风险提示、初审与评审轮次及 MySQL 审计时间线。
- 预审结果可由管理员确认同意、确认拒绝或取消；自动模式展示真实执行结果。
- 超过金额上限、资料异常、证据不足或模型无法可靠判断时转人工。
- 执行结果未知时提供只读刷新，不重复提交审批；页面操作不绕过 Java 状态和版本复核。

相关代码为 `AfterSaleAssistantSettings.vue`、`AfterSaleReviewDrawer.vue` 和 `api/afterSaleAssistant.ts`。审核请求超时为 240 秒，确认请求为 60 秒。

## 会员 AI 交互

- 支持闲聊、商品查询与详情、最近订单和加购预览；商品与订单摘要最多展示 5 条。
- 支付、售后、地址修改等操作显示对应传统页面入口。
- 加购面板展示商品、SKU、数量、单价和总价，用户确认后才调用写接口，也可取消。
- 重新打开助手时恢复当前操作卡片；结果未知时提供刷新结果和购物车入口，不重复提交确认。
- 模型额度耗尽、限流或请求异常时显示明确提示及商城、订单入口，已生成的加购操作仍可继续处理。

## 构建与测试

```powershell
npm run build
npm run preview
npm run test:e2e
```

`npm run build` 先执行 `vue-tsc -b`，再生成 Vite 生产包到 `dist`。

Playwright 配置位于 `playwright.config.ts`：

- 使用本机 Chrome/Chromium，单 worker 顺序执行。
- 自动启动或复用 `127.0.0.1:5173`。
- 测试失败时保留截图。
- 覆盖身份权限、后台导航、商城、分页、订单履约售后、抢购、会员 AI，以及智能售后预审、确认、自动拒绝、人工兜底、模式切换、未知结果复核和审计。

运行端到端测试前，后端 Gateway 与相关业务服务必须可用。后端完整验证和压测见 `../smart-product-system/docs/testing.md`。

## Docker 与 Nginx

后端 Compose 会从本目录构建前端镜像：

```bash
cd ../smart-product-system
docker compose -f compose.yaml -f compose.deploy.yaml up -d --build frontend
```

Nginx 提供：

- Vue History 路由回退到 `index.html`。
- `/api/` 反向代理到 `gateway:8080`。
- 静态资源一年缓存和常用安全响应头。
- `/healthz` 健康检查。
- 最大 6MB 请求体，与后端图片上传限制匹配。

生产部署时使用后端 `compose.prod.yaml`，并将后端 `FRONTEND_ORIGINS` 设置为真实前端域名。完整步骤见 `../smart-product-system/docs/deployment.md`。
