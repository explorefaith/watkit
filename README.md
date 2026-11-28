# WatKit — Open-Source CRM for WhatsApp

> Turn WhatsApp chats into real deals. A self-hostable CRM template with a shared inbox, contacts, sales pipelines, broadcasts and no-code automations. Fork it, brand it, host it.

[![License: MIT](https://img.shields.io/badge/License-MIT-violet.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ecf8e?logo=supabase)](https://supabase.com)

**[Live site](https://watkit.vercel.app)** · **[Docs](docs/)** · **[Report a bug](../../issues)**

<!-- Add a screenshot or demo GIF here, e.g.:
![WatKit dashboard](docs/images/dashboard.png)
-->

---

## Why WatKit?

Small businesses run on WhatsApp, but most CRMs charge per seat and lock your data away. WatKit is a concrete, working CRM you can stand up in an afternoon and fully own: your code, your database, your domain, your data. You only pay Meta for messaging.

This is a **template**, not a framework or SDK. The stack is intentionally boring (Next.js + Supabase + Tailwind) so it is easy to customise.

## Features

- **Shared inbox** on the official WhatsApp Business API: multiple agents on one number, per-conversation assignment, status and notes.
- **Contacts** with tags, custom fields, CSV import and deduplication.
- **Sales pipelines** (Kanban) with deals linked to conversations.
- **Broadcasts** using Meta-approved templates, with delivery and read tracking and per-recipient variables.
- **No-code automations**: triggers on inbound messages, new contacts, keywords or schedules; conditions, waits, tags and webhooks, built in a visual editor.
- **AI reply assistant**: bring your own OpenAI or Anthropic key (stored encrypted). AI-drafted replies, an optional auto-reply bot with a per-conversation cap and human handoff, and a knowledge base for answers from your own docs (Postgres full-text, or semantic search with pgvector).
- **Real-time dashboard**: response times, daily volume, pipeline value and an activity feed.
- **Team accounts**: invite by link, role-based access (owner / admin / agent / viewer), ownership transfer.
- **Public REST API** (`/api/v1`) with scoped, revocable API keys. See [docs/public-api.md](docs/public-api.md).
- **MCP server**: drive your CRM from Claude, Cursor and other AI assistants. Read-only by default, opt-in writes. See [docs/mcp.md](docs/mcp.md).
- **Multi-language UI**: English, Korean, Brazilian Portuguese and Spanish.

## Tech stack

| Layer | Technology |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Data | Supabase (Postgres, Auth, Storage, Row Level Security) |
| Messaging | Meta WhatsApp Cloud API (official) |
| Tooling | Vitest, ESLint, Prettier, GitHub Actions, Docker |

## Security

- Access tokens and AI keys encrypted at rest (AES-256-GCM)
- Row Level Security on every table
- HMAC-verified WhatsApp webhooks
- Content Security Policy and rate limiting
- Typecheck and build on every pull request

Found a vulnerability? Please follow [.github/SECURITY.md](.github/SECURITY.md) instead of opening a public issue.

## Quick start

**Prerequisites:** Node.js, a [Supabase](https://supabase.com) project, and a WhatsApp Business account with Cloud API access from [Meta](https://developers.facebook.com).

```bash
# 1. Fork this repo, then clone your fork
git clone https://github.com/<your-username>/watkit.git
cd watkit

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.local.example .env.local
# Fill in your Supabase and Meta credentials

# 4. Run the SQL files in supabase/migrations/ in order against your Supabase project

# 5. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You will be redirected to `/login`.

To change the UI language, set `NEXT_PUBLIC_APP_LOCALE` to `en`, `ko`, `pt` or `es` in `.env.local`.

### Connect WhatsApp

1. Create an app in Meta for Developers and add the WhatsApp product.
2. Copy your **phone-number ID** and **access token**.
3. Paste them into WatKit's settings and point the Meta webhook to your deployed URL (HTTPS is required).

Having trouble? See [WhatsApp connection troubleshooting](docs/whatsapp-connection-troubleshooting.md).

## Deployment

WatKit runs anywhere Node.js runs.

- **Docker:** see [docs/docker.md](docs/docker.md) for the Dockerfile and Compose setup.
- **Managed Node.js hosts** (Vercel, Railway, Hostinger and similar): connect your fork, set the environment variables from `.env.local.example`, and push to `main`.

## Documentation

- [`.env.local.example`](.env.local.example): every environment variable, with comments
- [`supabase/migrations/`](supabase/migrations): database schema, run in order
- [Public API](docs/public-api.md)
- [MCP server](docs/mcp.md)
- [Multiple WABAs on one deployment](docs/multi-waba.md)
- [Auth emails](docs/auth-emails.md)
- [Docker](docs/docker.md)
- [WhatsApp connection troubleshooting](docs/whatsapp-connection-troubleshooting.md)

## Project structure

```
src/          Next.js app (routes, components, server logic)
supabase/     SQL migrations
mcp-server/   Model Context Protocol server
messages/     UI translations
docs/         Setup and reference guides
public/       Static assets
```

## Contributing

WatKit is a template: the expected flow is fork, customise, deploy. Bug reports and security issues are welcome; feature PRs often belong in your fork. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Fork it, brand it, host it.

---

*WhatsApp® is a trademark of Meta Platforms, Inc. WatKit is not affiliated with or endorsed by Meta.*
