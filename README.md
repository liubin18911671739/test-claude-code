# 校园搞笑RAG问答机器人

一个基于 Next.js 14、Supabase 和 DashScope 构建的校园场景 RAG（检索增强生成）聊天机器人，专为提供幽默风趣的校园咨询服务而设计。

## 🎯 项目特色

- 🤖 **智能问答**: 基于阿里云 DashScope 通义千问大模型的自然语言理解
- 📚 **RAG 架构**: 使用 pgvector 进行语义检索，提供准确的校园信息
- 😄 **搞笑风格**: 专门调教的校园搞笑人设，让咨询变得更有趣
- 💬 **会话管理**: ChatGPT 风格的对话界面，支持多轮对话
- 🔧 **知识管理**: 可视化的知识库管理和向量化工具
- 🏷️ **引用展示**: 显示答案来源，确保信息可追溯

## 🚀 快速开始

### 1. 环境准备

确保安装了以下软件：
- Node.js 18+ 
- npm 或 yarn

### 2. 克隆项目并安装依赖

```bash
git clone <repository-url>
cd campus-rag-chatbot
npm install
```

### 3. 配置环境变量

复制环境变量模板并填写配置：

```bash
cp .env.example .env.local
```

在 `.env.local` 中填写以下配置：

```env
# Supabase 配置
NEXT_PUBLIC_SUPABASE_URL=你的supabase项目地址
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的supabase匿名密钥
SUPABASE_SERVICE_ROLE_KEY=你的supabase服务角色密钥

# DashScope 配置（阿里云大模型服务）
DASHSCOPE_API_KEY=你的dashscope_api密钥

# 可选：代理配置（如需要）
HTTP_PROXY=http://your-proxy:port
HTTPS_PROXY=https://your-proxy:port
```

### 4. 数据库初始化

在 Supabase 控制台的 SQL 编辑器中执行 `supabase-setup.sql` 文件，创建必要的数据表和函数。

### 5. 验证配置

运行系统检查脚本：

```bash
# 检查数据库连接和表结构
npm run check-db

# 测试向量化功能
npm run test-vectorization

# 测试代理配置（如果使用）
npm run test-proxy
```

### 6. 启动开发服务器

```bash
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)

## 📖 使用指南

### 首次使用

1. **导入示例数据**: 点击右下角的"知识库管理"按钮，选择"批量导入"标签，导入预设的校园知识库
2. **开始对话**: 点击"新对话"按钮，开始与机器人聊天
3. **测试问题**: 尝试询问"食堂营业时间"、"图书馆开放时间"等问题

### 核心功能

#### 💬 智能对话
- 支持多轮连续对话
- 自动保存对话历史
- 显示相关参考资料和匹配度

#### 📚 知识管理
- **添加知识**: 手动添加新的知识条目
- **知识列表**: 查看和管理现有知识库
- **批量导入**: 导入示例数据或批量添加内容

#### 🔧 向量化管理
- **单文本向量化**: 对单个文档进行向量化处理
- **批量处理**: 同时处理多个文档
- **统计信息**: 查看向量化数据统计

## 🏗️ 技术架构

### 前端技术栈
- **Next.js 14**: React 全栈框架，使用 App Router
- **TypeScript**: 类型安全的 JavaScript 超集  
- **Tailwind CSS**: 实用优先的 CSS 框架
- **React Markdown**: Markdown 内容渲染

### 后端技术栈  
- **Next.js API Routes**: 服务器端 API
- **Supabase**: PostgreSQL 数据库 + 实时功能
- **pgvector**: PostgreSQL 向量数据库扩展
- **DashScope**: 阿里云大模型服务（通义千问 + 文本向量化）

### 数据库设计

- **chat_sessions**: 对话会话表
- **chat_messages**: 对话消息表  
- **knowledge_base**: 知识库向量存储表

## 🛠️ 开发脚本

```bash
# 开发模式
npm run dev

# 构建生产版本
npm run build

# 启动生产服务器
npm start

# 代码检查
npm run lint

# 数据库健康检查
npm run check-db

# 测试向量化功能
npm run test-vectorization

# 测试代理配置
npm run test-proxy
```

## 📝 API 接口

### 对话相关
- `GET /api/sessions` - 获取对话会话列表
- `POST /api/sessions` - 创建新对话会话
- `GET /api/sessions/[id]/messages` - 获取会话消息
- `POST /api/chat` - 发送消息并获取 AI 回复

### 知识库管理
- `GET /api/knowledge` - 获取知识库条目
- `POST /api/knowledge` - 添加知识库条目
- `DELETE /api/knowledge` - 删除知识库条目
- `POST /api/knowledge/import` - 批量导入示例数据

### 向量化
- `GET /api/vectorize` - 获取向量化统计
- `POST /api/vectorize` - 单文本向量化
- `PUT /api/vectorize` - 批量向量化

### 系统监控
- `GET /api/health` - 系统健康检查
- `GET /api/check-db` - 数据库连接检查

## 🎨 自定义配置

### 修改聊天风格

在 `app/api/chat/route.ts` 中修改 `CAMPUS_SYSTEM_PROMPT` 常量来调整通义千问的回复风格。

### DashScope API 配置

系统使用阿里云 DashScope 服务：
- **文本生成模型**: qwen-turbo（通义千问）
- **向量化模型**: text-embedding-v2
- **API 基础地址**: https://dashscope.aliyuncs.com/api/v1

如需更换模型，请在 `lib/openai.ts` 中修改 `model` 参数。

### 调整向量化参数

在 `lib/vectorizer.ts` 中修改以下参数：
- `chunkSize`: 文本分块大小（默认 1000 字符）
- `chunkOverlap`: 分块重叠大小（默认 200 字符）

### 自定义样式

项目使用 Tailwind CSS，可以在组件中直接修改样式类，或在 `tailwind.config.js` 中添加自定义配置。

## 🔧 故障排除

### 常见问题

1. **数据库连接失败**
   - 检查 Supabase 配置是否正确
   - 确认已执行 `supabase-setup.sql`
   - 运行 `npm run check-db` 诊断问题

2. **DashScope API 调用失败**  
   - 验证 DashScope API 密钥是否正确
   - 检查网络连接和 API 配额
   - 确认已开通相应的模型服务权限
   - 如需代理，确保代理配置正确

3. **向量化失败**
   - 运行 `npm run test-vectorization` 测试
   - 检查 DashScope API 配额和权限
   - 确认数据库中存在 pgvector 扩展

4. **前端加载异常**
   - 检查环境变量配置
   - 确认所有依赖已正确安装
   - 查看浏览器控制台错误信息

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

⚡ **快速体验**: 配置好环境变量后，运行 `npm install && npm run dev`，然后访问 http://localhost:3000 开始使用！