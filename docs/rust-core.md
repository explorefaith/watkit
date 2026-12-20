# Rust compute core

`rust/watkit-core` is a small Rust crate compiled to WebAssembly. It does
the CPU-heavy pure work in the app:

| Export | Used by |
| --- | --- |
| `parse_contact_csv` | contacts CSV import, broadcast CSV audience |
| `dedupe_phones` | phone de-duplication for imports and broadcasts |

`src/lib/rust/watkit-core.ts` loads the module. It runs in Node (API
routes, tests, server rendering) and in the browser, where it warms up as
soon as the module is imported. If wasm is unavailable, the TypeScript
implementation takes over, so an import never fails.

The wasm bytes are embedded as base64 in
`src/lib/rust/watkit-core.wasm.generated.ts`. That file is committed, so a
normal `npm run build` needs no Rust toolchain.

## Rebuild after changing the Rust code

```bash
rustup target add wasm32-unknown-unknown
npm run rust:build     # cargo build + regenerate the base64 module
npm run rust:test      # cargo unit tests
npm test -- src/lib/contacts src/lib/rust
```

## Why the API routes stay in TypeScript

The 58 routes under `src/app/api` are not CPU bound. They call Supabase and
the Meta WhatsApp API, and some use Node-only packages (`whatsapp-web.js`,
`puppeteer`). They run on a serverless/Workers host, where a long-running
Rust server process cannot run. Moving them means hosting a separate Rust
service (for example axum in `docker-compose.yml`) and changing the
deployment target; the pages would then call that service directly instead
of Next route handlers.

Keep new HeavyLogic in this crate only when it is a pure function over
strings or bytes. Anything that needs the database, the WhatsApp session or
the filesystem belongs in TypeScript.
