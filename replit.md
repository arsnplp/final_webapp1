# Email Management Dashboard

## Overview

This is an email management and automation dashboard application built with React and Express. The application provides a Gmail-like interface for managing emails, with features including inbox management, email categorization with labels, favorites, drafts, spam filtering, and an analytics dashboard with KPIs and charts. The UI is in French, suggesting a French-speaking target audience.

## User Preferences

Preferred communication style: Simple, everyday language.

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
- `/api/emails` - Email CRUD operations
- `/api/labels` - Label management
- `/api/dashboard/*` - Dashboard statistics and analytics

### Data Storage
- **Database**: PostgreSQL (configured via DATABASE_URL environment variable)
- **Schema Location**: `shared/schema.ts` - contains Drizzle table definitions and TypeScript interfaces
- **Migrations**: Generated in `./migrations` directory using drizzle-kit

Currently the storage layer (`server/storage.ts`) uses in-memory sample data, with interfaces defined for database integration.

### Build System
- **Client Build**: Vite produces static assets to `dist/public`
- **Server Build**: esbuild bundles server code to `dist/index.cjs`
- **Database Migrations**: `npm run db:push` uses drizzle-kit to push schema changes

## External Dependencies

### Database
- **PostgreSQL**: Primary database, connection via `DATABASE_URL` environment variable
- **connect-pg-simple**: Session storage for PostgreSQL

### UI Libraries
- **Radix UI**: Accessible component primitives (dialog, dropdown, tabs, etc.)
- **shadcn/ui**: Pre-built component designs using Radix primitives
- **Recharts**: Charting library for dashboard visualizations
- **Lucide React**: Icon library

### Development Tools
- **Vite**: Development server and build tool
- **Replit Plugins**: Runtime error overlay, cartographer, and dev banner for Replit environment

### Potential Integrations (from attached assets)
- **Gmail API**: n8n workflow configuration suggests Gmail integration for email ingestion
- **Supabase**: Database schema references suggest potential Supabase Auth integration