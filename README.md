# CRM

Multi-tenant CRM — each company gets its own isolated workspace.

## Setup

```bash
npm install
npm run db:push
npm run db:seed   # optional: demo workspace with realistic data
npm run dev
```

Open http://localhost:3000 and register a workspace — or hit **"Explore the demo workspace"** on the login page (demo@balticauto.dev / demo1234).

## Stack
- Next.js 14 App Router + TypeScript
- Tailwind CSS
- Prisma + SQLite (swap DATABASE_URL for MySQL/Postgres in .env)
- NextAuth credentials provider

## Features
- Multi-tenant: company data is fully isolated at the query level
- ⌘K command palette: global search across clients, tasks, and inventory + quick navigation
- Dashboard: 30-day activity chart, stat cards, low-stock alerts, overdue tasks
- Tasks: drag-and-drop kanban board with optimistic updates, table view, priorities, due dates
- Clients: create, edit, delete, search, pagination, view linked tasks
- Inventory: categories, custom fields, stock history, low-stock thresholds, CSV export
- Activity log: automatic audit trail for all create/update/delete actions
- Reports: client growth, task breakdowns, inventory value by category
