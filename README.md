# CodeSync

A real-time collaborative coding platform featuring live code synchronization, interactive terminals, workspace-based collaboration, and secure code execution.

---

## Project Overview

**CodeSync** is a full-stack multi-user collaborative code editor built for teams, pair programming, and technical interviews. Users can create or join shared workspaces via room codes or invite links, edit multi-file projects simultaneously with conflict-free CRDT synchronization, see live collaborator cursors and active typing attribution, discuss code through inline comments and workspace chat, and run commands in an integrated terminal.

---

## Features

- **Real-Time Collaborative Editing**: Powered by Yjs CRDT (`yjs`, `y-monaco`, `y-webrtc`) paired with Monaco Editor for conflict-free multi-user editing.
- **Live Typing Attribution & Cursors**: Compact floating user badges appear directly at active cursors while collaborators are typing, alongside live editing indicators in the editor toolbar, collaborator avatars, and file explorer.
- **Workspace & Project Management**: Dashboard for creating, filtering (`recent`, `private`, `shared`, `starred`), and joining collaborative rooms via room codes or shareable invite URLs with `editor` or `viewer` (read-only) roles.
- **Multi-File & Folder Explorer**: Create, rename, and delete files and nested folders, import local files/folders, search across files, and switch between open tabs with language-aware syntax highlighting.
- **Integrated Interactive Terminal**: Xterm.js terminal panel connected over Socket.IO (`/terminal` namespace) backed by `node-pty`, running inside an isolated Docker Ubuntu container when Docker is available with automatic local shell fallback.
- **Inline Code Comments & Workspace Chat**: Line-level comment threads (create, resolve, delete) persisted per project/file and real-time room chat with message history.
- **Authentication & Preferences**: JWT-based signup/login (`bcryptjs` password hashing) and configurable editor settings (theme, font size, minimap, word wrap, and keybindings).

---

## Tech Stack

- **Frontend**: React 18, Vite, Monaco Editor (`@monaco-editor/react`), Yjs (`yjs`, `y-monaco`, `y-webrtc`), Socket.IO Client, Xterm.js (`xterm`, `xterm-addon-fit`), Lucide React, Prettier
- **Backend**: Node.js, Express, Socket.IO, Prisma ORM, PostgreSQL, `jsonwebtoken`, `bcryptjs`, `node-pty`, `dockerode`

---

## Installation Steps

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **PostgreSQL** database instance
- **Docker** (optional — used for isolated container terminals; falls back to local shell if unavailable)

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd CodeEditor
```

### 2. Install dependencies

Install dependencies across the root workspace (`client` and `server`):

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `server/.env` (or `.env` in the project root) and fill in your local values:

```bash
cp .env.example server/.env
```

### 4. Push the Prisma database schema

```bash
npm run db:push --prefix server
```

---

## Running Locally

Start both the backend Express/Socket.IO server (port `5000`) and the Vite frontend dev server (port `3000`) concurrently:

```bash
npm run dev
```

Or run them individually in separate terminals:

```bash
# Terminal 1 - Backend server
npm run server:dev

# Terminal 2 - Frontend client
npm run client:dev
```

Build the frontend for production:

```bash
npm run client:build
```

---

## Environment Variables

All required environment variables are listed in [`.env.example`](.env.example):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Port for the Express/Socket.IO server (defaults to `5000`). |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma (e.g., `postgresql://USER:PASSWORD@HOST:5432/DB_NAME`). |
| `JWT_SECRET` | Yes | Secret key used to sign and verify JWT authentication tokens. |
| `CLIENT_ORIGIN` | No | Allowed CORS origin(s) for Express and Socket.IO (comma-separated, defaults to `*` if unset). |
| `VITE_YJS_SIGNALING_URLS` | No | Comma-separated WebRTC signaling server URLs for `y-webrtc` (optional override). |

---

## Architecture Summary

```
CodeEditor/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Auth, Dashboard, Editor (Monaco, CursorLayer, TerminalPanel), Chat, UI
│   │   ├── context/         # AuthContext, EditorContext, PreferencesContext, SocketContext, YjsContext
│   │   ├── hooks/           # useAuth, useEditor, usePreferences, useSocket, useTypingUsers
│   │   └── utils/           # Monaco setup & helper utilities
│   └── vite.config.js       # Proxies /api and /socket.io to the backend server
├── server/                  # Node.js + Express + Socket.IO backend
│   ├── prisma/
│   │   └── schema.prisma    # User, Project, Document, Comment, and Message models
│   └── src/
│       ├── controllers/     # Auth, Project, and Comment REST handlers
│       ├── lib/             # Prisma client & environment validation (env.js)
│       ├── middleware/      # JWT auth middleware
│       ├── routes/          # Express API routes (/api/auth, /api/projects)
│       └── socket/          # Real-time room collaboration & PTY/Docker terminal namespaces
├── .env.example             # Template of required environment variables
├── .gitignore               # Ignore rules for dependencies, secrets, builds, logs, and IDE files
└── package.json             # Workspace scripts (dev, client:dev, client:build, server:dev)
```

- **Document Synchronization**: Active file edits sync peer-to-peer via `Y.Doc` / `Y.Text` (`y-monaco` + `y-webrtc`), while debounced snapshots and structural operations (file/folder create, rename, delete) persist to PostgreSQL over Socket.IO.
- **Presence & Attribution**: Socket.IO rooms and Yjs awareness combine to track online collaborators, cursor positions, and live typing status across files.
- **Terminal Isolation**: `/terminal` socket sessions attempt to spin up a Docker `ubuntu` container via `dockerode` and `node-pty`, automatically falling back to the host shell when Docker is not running.

---

## Future Improvements

- Persist Yjs binary updates (`Y.encodeStateAsUpdate`) directly in the database or a dedicated `y-websocket` server for offline-resilient CRDT state across sessions.
- Complete WebRTC voice/video call integration (`CallControls`, `VoiceCall`, `VideoCall`) with room signaling.
- Add automated unit and integration test suites (Vitest / Supertest) and CI workflows (GitHub Actions).
- Add role-based project collaborator persistence (`ProjectMember` table) and audit logs.
- Enforce per-user container resource limits and timeouts for sandboxed terminal execution in production.
