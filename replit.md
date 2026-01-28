# Email Management Dashboard

## Overview

This is an email management and automation dashboard application built with React and Express for "Le Roi des Affaires" e-commerce support team. The application provides a Gmail-like interface for managing emails, with features including inbox management, email categorization with labels, favorites, drafts, spam filtering, and an analytics dashboard with KPIs and charts. The UI is in French for the French-speaking target audience.

## Recent Changes (January 2026)

- **Settings Page**: Added /settings page with Integrations and Documents tabs
- **Document Management**: Full CRUD for company documents (FAQ, policies, templates, guides)
- **Integration Status**: View Gmail and Supabase connection status with test buttons
- **Schema Update**: Database schema now matches exact Supabase structure
- **New Email Fields**: bodyPreview, isRead, isStarred, gmailLabels (jsonb), aiConfidence, aiCanRespond, aiReason
- **Status-based Filtering**: Emails filtered by status field (inbox/needs_review/draft/sent/archived)
- **New Routes**: /starred, /needs-review, /archived, /settings pages added
- **Gmail Integration**: Connected Gmail API via Replit connector for email synchronization
- **Demo Data Loading**: Added ability to load sample demo data for testing (6 emails, 5 labels)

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

The application connects to Gmail using the Replit connector (googleapis package).

**Architecture**:
- Inbox, Starred, Drafts, Archived: Read directly from Gmail API (no storage)
- "À traiter" (needs_review): Stored in database for workflow processing
- The app does NOT store all emails - only those being processed by the AI workflow

**API Endpoints**:
- GET /api/gmail/inbox - Direct read from Gmail inbox
- GET /api/gmail/starred - Direct read starred emails
- GET /api/gmail/drafts - Direct read drafts
- GET /api/gmail/archived - Direct read archived emails

**Current Limitations**: 
- The Gmail integration has limited scopes for add-ons only
- `gmail.readonly` scope is required but not currently available
- Reconnect Gmail with full permissions to enable inbox reading

**Available Gmail Permissions**:
- gmail.send - Send emails
- gmail.labels - Manage labels
- gmail.addons.current.message.readonly - Read current message (add-on context only)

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
