-- Enable the pgvector extension to work with embedding vectors
CREATE EXTENSION IF NOT EXISTS vector;

-- Create a table to store chat sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'New Chat',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create a table to store chat messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create a table to store our knowledge base documents
CREATE TABLE IF NOT EXISTS knowledge_base (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(1536),
  source_type TEXT DEFAULT 'manual' CHECK (source_type IN ('manual', 'pdf', 'docx', 'url', 'ocr')),
  namespace TEXT DEFAULT 'campus',
  tags TEXT[] DEFAULT '{}',
  humor_level INTEGER DEFAULT 2 CHECK (humor_level BETWEEN 0 AND 5),
  meta JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create an index on the embedding column for fast similarity search
CREATE INDEX ON knowledge_base USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Create a function to search for documents similar to a query embedding
CREATE OR REPLACE FUNCTION match_documents(
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.78,
  match_count INT DEFAULT 10,
  filter_namespace TEXT DEFAULT NULL
) RETURNS TABLE(
  id UUID,
  title TEXT,
  content TEXT,
  similarity FLOAT,
  source_type TEXT,
  namespace TEXT,
  tags TEXT[],
  humor_level INTEGER,
  meta JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    knowledge_base.id,
    knowledge_base.title,
    knowledge_base.content,
    1 - (knowledge_base.embedding <=> query_embedding) AS similarity,
    knowledge_base.source_type,
    knowledge_base.namespace,
    knowledge_base.tags,
    knowledge_base.humor_level,
    knowledge_base.meta
  FROM knowledge_base
  WHERE 
    (filter_namespace IS NULL OR knowledge_base.namespace = filter_namespace)
    AND 1 - (knowledge_base.embedding <=> query_embedding) > match_threshold
  ORDER BY knowledge_base.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Create a function to update the updated_at column
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create a trigger to automatically update the updated_at column for chat_sessions
CREATE TRIGGER update_chat_sessions_updated_at 
    BEFORE UPDATE ON chat_sessions 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security (RLS) - optional, can be customized based on requirements
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_base ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (can be modified for multi-tenant scenarios)
CREATE POLICY "Public access for chat_sessions" ON chat_sessions FOR ALL USING (true);
CREATE POLICY "Public access for chat_messages" ON chat_messages FOR ALL USING (true);
CREATE POLICY "Public access for knowledge_base" ON knowledge_base FOR ALL USING (true);

-- Insert some sample data for testing
INSERT INTO knowledge_base (title, content, namespace, tags, humor_level) VALUES
  ('食堂营业时间', '学校食堂营业时间：早餐 6:30-9:00，午餐 11:00-13:30，晚餐 17:00-19:30。温馨提示：错过饭点可是要饿肚子的哦！', 'campus', '{"食堂", "营业时间"}', 3),
  ('图书馆开放时间', '图书馆开放时间：周一至周日 6:00-23:00。24小时自习室位于三楼，需要刷卡进入。熬夜学习的同学请注意休息！', 'campus', '{"图书馆", "开放时间", "自习室"}', 2),
  ('宿舍管理规定', '宿舍晚归时间为23:00，超过时间需要登记。请大家遵守作息时间，毕竟宿管阿姨也需要休息呢！', 'campus', '{"宿舍", "管理规定", "晚归"}', 4),
  ('选课系统使用指南', '选课系统开放时间为每学期第1-2周。记住：手快有，手慢无！热门课程建议设置闹钟抢课。', 'campus', '{"选课", "系统", "时间"}', 5);

-- Show table information
\d+ chat_sessions;
\d+ chat_messages;
\d+ knowledge_base;