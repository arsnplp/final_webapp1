# Email Management Dashboard

## Overview

This is an email management and automation dashboard application built with React and Express for "Le Roi des Affaires" e-commerce support team. The application provides a Gmail-like interface for managing emails, with features including inbox management, email categorization with labels, favorites, drafts, spam filtering, and an analytics dashboard with KPIs and charts. The UI is in French for the French-speaking target audience.

## Recent Changes (January 2026)

- **Supabase Data Storage**: All labels and documents are now stored in Supabase (not local database)
- **Label Creation with Description**: Creating a label now requires a mandatory description field (helps AI categorization)
- **Document Creation with Description**: Creating a document requires both title and content/description
- **Label CRUD in Supabase**: Full create/update/delete operations for labels via Supabase
- **Document CRUD in Supabase**: Full create/update/delete operations for documents via Supabase
- **Label Creation Dialog**: Added dialog in sidebar to create labels with name, description (required), and color picker
- **Label Display on Gmail Emails**: Emails from Gmail inbox now display labels if they've been processed and labeled in Supabase workflow
- **Label Filtering**: Dropdown filter in inbox to show only emails with specific labels (appears when processed emails exist)
- **Email-Label Mappings API**: New endpoint `/api/email-label-mappings` returns gmailMessageId -> label info from Supabase (supports both `labelId` field and `gmailLabels` string field for workflow compatibility)
- **Label Email Counts API**: New endpoint `/api/labels/email-counts` returns dynamic email counts per label from Supabase
- **Label Pages**: `/label/:id` route shows only emails with the specified label, with page title showing label name and color indicator
- **Sidebar Label Counts**: Each label in sidebar displays dynamic email count fetched from Supabase
- **Supabase Schema Sync**: Updated schema to match actual Supabase table structure (no body column, correct field types)
- **Boost IA**: Added AI-powered message improvement button using Anthropic Claude API (professional tone, grammar correction)
- **Compose Email**: Added "Nouveau message" button functionality with compose dialog and Gmail send API
- **Gmail Integration**: Connected Gmail API via Replit connector for email synchronization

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
- **Database**: PostgreSQL (configured via DATABASE_URL environment variable)
- **Schema Location**: `shared/schema.ts` - contains Drizzle table definitions
- **Gmail Integration**: `server/gmail.ts` - Gmail API client and sync functions
- **Storage Layer**: `server/storage.ts` - DatabaseStorage class with all CRUD operations

### Build System
- **Client Build**: Vite produces static assets to `dist/public`
- **Server Build**: esbuild bundles server code to `dist/index.cjs`
- **Database Migrations**: `npm run db:push` uses drizzle-kit to push schema changes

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
- **PostgreSQL**: Primary database, connection via `DATABASE_URL` environment variable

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
