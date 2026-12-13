# SettleIn — India Relocation Companion

SettleIn is a MERN monorepo (`client/` and `server/`) built for people relocating between Indian states.

## Architecture

```mermaid
flowchart LR
  Client[React + Vite Client] -->|REST + JWT| API[Express API Server]
  Client <-->|Socket.io| WS[Socket.io Chat]
  API --> Rules[Rules Engine]
  API --> Locker[Envelope Crypto Service]
  API --> DB[(MongoDB + 2dsphere)]
  Locker --> Store[(Encrypted File Store)]
  Cron[node-cron Expiry Job] --> DB
  Cron --> Mail[Nodemailer SMTP]
```

## Quick Start

1. Copy `.env.example` to `.env` and fill in secrets.
2. Install dependencies: `npm install`
3. Seed database: `npm run seed`
4. Run tests: `npm test`
5. Start dev servers: `npm run dev:server` and `npm run dev:client`

## Security Notes

- **Envelope Encryption**: Document Locker generates a random 256-bit DEK per file, encrypts with AES-256-GCM, and wraps the DEK using `LOCKER_KEK_V<version>` from the environment (designed for KMS swap and key rotation).
- **Not Zero-Knowledge**: Because decryption happens server-side on download, the server (and anyone with access to the server's KEK) can decrypt stored documents. For strict zero-knowledge guarantees, client-side encryption before upload would be required.
- **Validation & Access Control**: All request bodies are validated with `zod`. Aadhaar/PAN downloads require password re-authentication (`x-reauth-password`), and all locker/moderation actions are recorded in `AuditLog`.

## Deployment

- **Server (Render)**:
  - Root directory: `server`
  - Build command: `npm install`
  - Start command: `npm start`
  - Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `LOCKER_KEK_V1`, and `CLIENT_ORIGIN` in Render environment variables.
- **Client (Vercel)**:
  - Root directory: `client`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Set `VITE_API_URL` to your Render server `/api` URL.
