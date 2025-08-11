# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a planned campus RAG (Retrieval-Augmented Generation) chatbot project that aims to provide humorous, campus-focused Q&A assistance. The project directory is currently empty and ready for development.

## Technology Stack (Implemented)

- **Frontend**: Next.js 14 (App Router), React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Supabase (PostgreSQL + pgvector)
- **AI/ML**: DashScope (Qwen-turbo + text-embedding-v1)阿里云服务
- **Database**: Supabase with pgvector extension for vector similarity search

## Development Commands (To be implemented)

Once the project is set up, these commands will be available:

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production  
npm run build

# Database health check
npm run check-db

# Test vectorization functionality
npm run test-vectorization

# Lint code
npm run lint
```

## Environment Variables (Required)

The project requires these environment variables in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- `DASHSCOPE_API_KEY` - DashScope API key from Alibaba Cloud

## Architecture Overview

The system will implement:

1. **Chat Interface**: ChatGPT-style UI with conversation history
2. **Knowledge Management**: Upload and vectorize documents (PDF, DOCX, text)
3. **RAG Pipeline**: Hybrid search (vector + full-text) with reranking
4. **Database Schema**: 
   - `chat_sessions` - conversation sessions
   - `chat_messages` - individual messages
   - `knowledge_base` - vectorized content with metadata

## Key Implementation Areas

- **API Routes**: `/api/chat`, `/api/sessions`, `/api/knowledge`, `/api/vectorize`
- **Components**: Chat interface, sidebar, knowledge management
- **Libraries**: Database operations, vectorization, search functionality
- **Database**: Supabase setup with pgvector functions

## Development Notes

- The project emphasizes type safety with TypeScript
- Uses Server-Side Rendering and API Routes pattern
- Integrates with DashScope for Chinese language model support
- Uses Qwen-turbo for chat completion and text-embedding-v2 for vectorization
- Focuses on campus-specific content with appropriate humor boundaries
- All API calls to DashScope include proper error handling and retry logic
