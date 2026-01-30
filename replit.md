# Email Management Dashboard

## Overview

This is an email management and automation dashboard application built with React and Express for "Le Roi des Affaires" e-commerce support team. The application provides a Gmail-like interface for managing emails, with features including inbox management, email categorization with labels, favorites, drafts, spam filtering, and an analytics dashboard with KPIs and charts. The UI is in French for the French-speaking target audience.

## Zero-Config Installation (January 2026)

**The application requires NO local database and NO environment variables to configure.** Everything is configured via the Settings UI.

### Quick Start
1. Clone the repository
2. Run `npm install`
3. Run `npm run dev`
4. Go to Settings → Intégrations
5. Configure Supabase URL (required) - Copy your Supabase PostgreSQL connection string
6. Configure OpenAI API Key (optional) - For AI message improvement feature
7. Configure Gmail OAuth (optional) - For Gmail integration

### Configuration Details

**Supabase Database (Required)**
- Go to Settings → Intégrations → Supabase
- Paste your Supabase PostgreSQL connection string
- Format: `postgresql://user:password@host:port/database?sslmode=require`
- The connection is tested before saving

**OpenAI API Key (Optional)**
- Go to Settings → Intégrations → OpenAI  
- Paste your API key (starts with `sk-`)
- Enables the "Boost IA" feature for message improvement

**Gmail Integration (Optional, requires Google Cloud project)**
1. Create a project in Google Cloud Console
2. Enable Gmail API
3. Create OAuth 2.0 credentials (Web application)
4. Copy the callback URL from Settings → Intégrations → Gmail
5. Add callback URL as authorized redirect URI in Google Cloud
6. Enter Client ID and Client Secret in Settings
7. Click "Connecter mon Gmail" to authorize

### Local Config File
All credentials are stored in `.app-config.json` (gitignored for security). This file is automatically created when you configure integrations.

### Vercel / Serverless Deployment
For Vercel or other serverless platforms that don't support persistent files:
- Set environment variables in the Vercel dashboard instead
- Environment variables take priority over the local config file
- Required variables: `SUPABASE_DATABASE_URL`
- Optional: `OPENAI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

## Recent Changes (January 2026)

- **Zero-Config Installation**: Removed dependency on local PostgreSQL database. All configuration via Settings UI.
- **Portable OAuth**: Gmail OAuth works on any platform (Replit, Vercel, local)
- **Supabase Data Storage**: All labels, documents, OAuth tokens, and settings stored in Supabase
- **Label Creation with Description**: Creating a label requires a mandatory description field
- **Boost IA**: AI-powered message improvement using OpenAI
- **Compose Email**: Full email composition with Gmail send API

## User Preferences

Preferred communication style: Simple, everyday language (French).
Primary color: #7B3FF2 (purple)

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state management
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (supports light/dark modes)
- **Charts**: Recharts for data visualization (bar charts, pie charts)
- **Build Tool**: Vite with HMR support

The frontend follows a component-based architecture with:
- Page components in `client/src/pages/`
- Reusable UI primitives in `client/src/components/ui/`
- Feature-specific components directly in `client/src/components/`
- Shared hooks in `client/src/hooks/`

### Backend Architecture
- **Framework**: Express 5 with TypeScript
- **API Design**: RESTful JSON API with endpoints under `/api/`
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Validation**: Zod with drizzle-zod integration
- **Development Server**: Vite middleware integration for HMR during development

Key API endpoints:
- `GET /api/emails` - Fetch all emails
- `PATCH /api/emails/:id` - Update email properties
- `GET /api/labels` - Label management
- `POST /api/sync/gmail` - Sync emails from Gmail API
- `POST /api/demo/load` - Load sample demo data
- `GET /api/dashboard/*` - Dashboard statistics and analytics
- `GET /api/sidebar/stats` - Sidebar email counts
- `POST /api/ai/boost-message` - AI-powered message improvement (Anthropic Claude)

### Data Storage
- **Database**: Supabase PostgreSQL (configured via Settings UI, stored in `.app-config.json`)
- **Schema Location**: `shared/schema.ts` - contains Drizzle table definitions (for reference)
- **Gmail Integration**: `server/gmail.ts` - Gmail API client and sync functions
- **Configuration**: `server/local-config.ts` - Local config file management for credentials

### Build System
- **Client Build**: Vite produces static assets to `dist/public`
- **Server Build**: esbuild bundles server code to `dist/index.cjs`

### Required Supabase Tables
The following tables must exist in your Supabase database:
- `emails` - Email data from Gmail workflow
- `labels` - Email categorization labels
- `company_documents` - Company knowledge base documents
- `oauth_tokens` - Gmail OAuth tokens (optional, for Gmail integration)
- `app_settings` - Application settings and period management (optional)

**SQL to create oauth_tokens table (if using Gmail integration):**
```sql
CREATE TABLE oauth_tokens (
  id VARCHAR PRIMARY KEY,
  provider VARCHAR NOT NULL DEFAULT 'google',
  email VARCHAR NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_type VARCHAR DEFAULT 'Bearer',
  expires_at TIMESTAMP,
  scope TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**SQL to create app_settings table (optional, for period management):**
```sql
CREATE TABLE app_settings (
  key VARCHAR PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## Gmail Integration

The application connects to Gmail using a portable Google OAuth system.

**Architecture**:
- Inbox, Starred, Drafts, Archived: Read directly from Gmail API (no storage)
- "À traiter" (needs_review): Stored in database for workflow processing
- The app does NOT store all emails - only those being processed by the AI workflow

**Portable OAuth System**:
- Users configure their own Google Cloud OAuth credentials
- Works on any platform (Replit, Vercel, local development)
- OAuth tokens stored in database (oauth_tokens table) with automatic refresh
- Fallback to Replit connector if available and no custom OAuth configured

**OAuth Setup (via Settings page)**:
1. Go to /settings → Intégrations tab
2. Click "Configurer" to show OAuth form
3. Copy the callback URL provided
4. Create OAuth 2.0 credentials in Google Cloud Console
5. Add callback URL as authorized redirect URI
6. Enable Gmail API with gmail.readonly scope
7. Enter Client ID and Client Secret, then save
8. Click "Connecter mon Gmail" to authorize

**OAuth API Endpoints**:
- GET /api/auth/google/config - Get OAuth configuration status
- POST /api/auth/google/config - Save Client ID and Secret
- GET /api/auth/google - Get OAuth authorization URL
- GET /api/auth/google/callback - Handle OAuth callback
- GET /api/auth/google/status - Check connection status
- POST /api/auth/google/disconnect - Disconnect account

**Gmail API Endpoints**:
- GET /api/gmail/inbox - Direct read from Gmail inbox
- GET /api/gmail/starred - Direct read starred emails
- GET /api/gmail/drafts - Direct read drafts
- GET /api/gmail/archived - Direct read archived emails

**Required Gmail Scope**:
- gmail.readonly - Read all emails (required for inbox access)

## External Dependencies

### Database
- **Supabase PostgreSQL**: Cloud database, configured via Settings UI (stored in `.app-config.json`)

### UI Libraries
- **Radix UI**: Accessible component primitives (dialog, dropdown, tabs, etc.)
- **shadcn/ui**: Pre-built component designs using Radix primitives
- **Recharts**: Charting library for dashboard visualizations
- **Lucide React**: Icon library
- **date-fns**: Date formatting with French locale

### Development Tools
- **Vite**: Development server and build tool
- **Replit Plugins**: Runtime error overlay and dev banner

## Running the Application

The workflow "Start application" runs `npm run dev` which starts both the Express backend and Vite frontend on port 5000.

To load demo data:
1. Navigate to /inbox
2. Click "Charger la démo" button
3. Sample emails and labels will be created

## Database Schema (Supabase-compatible)

### emails table
- id, gmailMessageId, gmailThreadId, subject, senderEmail, senderName
- bodyPreview, body, receivedAt, labelId
- status (enum: inbox, needs_review, draft, sent, archived)
- isRead, isStarred
- gmailLabels (jsonb array)
- aiConfidence, aiCanRespond, aiReason

### labels table
- id, name, description, color, icon
- isActive, emailCount, lastUsedAt

### app_settings table
- id, key, value, createdAt, updatedAt

### company_documents table
- id, title, content, fileUrl, documentType
- isActive, createdAt, updatedAt

### notifications table
- id, type, title, message, relatedEmailId
- isRead, createdAt

### users table
- id, username, password

### oauth_tokens table
- id, provider, accessToken, refreshToken, expiresAt, scope, email
