/**
 * Synchronous/browser loader for the Rust compute core.
 *
 * `rust/watkit-core` compiles to a small wasm module that does the
 * CPU-heavy pure work: contacts CSV parsing and phone de-duplication.
 * The wasm bytes live in `watkit-core.wasm.generated.ts` (base64) so the
 * module works in every runtime we ship to — Node route handlers,
 * Vitest, the browser — with no file-system lookup and no bundler
 * asset rules.
 *
 * Every export here returns `null` when wasm is unavailable (module not
 * preloaded yet, runtime without WebAssembly). Callers keep their pure
 * TypeScript implementation and use it as the fallback, so a wasm
 * failure can never break an import.
 */

import { WASM_BASE64 } from './watkit-core.wasm.generated'

export interface RustParsedRow {
  phone: string
  name?: string
  email?: string
  company?: string
  tagNames: string[]
}

export interface RustCsvResult {
  rows: RustParsedRow[]
  hasPhoneColumn: boolean
  hasTagsColumn: boolean
  hasCompanyColumn: boolean
}

export interface RustDedupeResult {
  /** Indices into the input array, in first-seen order. */
  keep: number[]
  duplicates: number
  invalid: number
}

interface CoreExports {
  memory: WebAssembly.Memory
  watkit_alloc: (len: number) => number
  watkit_dealloc: (ptr: number, len: number) => void
  parse_contact_csv: (ptr: number, len: number) => bigint
  dedupe_phones: (ptr: number, len: number) => bigint
}

const RESULT_HEADER = 8
// The Rust side packs `(ptr << 32) | total` into an i64. BigInt literals
// are not available at this project's ES2017 target, so build them.
const PACKED_PTR_SHIFT = BigInt(32)
const PACKED_LOW_MASK = BigInt(0xffffffff)

let core: CoreExports | null = null
let pending: Promise<CoreExports | null> | null = null

function decodeBase64(base64: string): Uint8Array {
  const maybeBuffer = (globalThis as { Buffer?: { from(data: string, enc: string): Uint8Array } })
    .Buffer
  if (maybeBuffer) return new Uint8Array(maybeBuffer.from(base64, 'base64'))

  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function asExports(instance: WebAssembly.Instance): CoreExports {
  return instance.exports as unknown as CoreExports
}

/**
 * Compile the module. Async everywhere: browsers refuse to compile a
 * buffer larger than 4 kB synchronously on the main thread.
 */
export function preloadRustCore(): Promise<CoreExports | null> {
  if (core) return Promise.resolve(core)
  pending ??= WebAssembly.compile(decodeBase64(WASM_BASE64) as BufferSource)
    .then(async (compiled) => {
      core = asExports(await WebAssembly.instantiate(compiled, {}))
      return core
    })
    .catch((err: unknown) => {
      console.warn('[watkit-core] wasm unavailable, using the JS fallback', err)
      return null
    })
  return pending
}

/**
 * Node-only synchronous path (Vitest, API routes, server rendering).
 * The browser never gets here — it uses `preloadRustCore()` on import.
 */
function coreSync(): CoreExports | null {
  if (core) return core
  if (typeof window !== 'undefined') return null
  try {
    const compiled = new WebAssembly.Module(decodeBase64(WASM_BASE64) as BufferSource)
    core = asExports(new WebAssembly.Instance(compiled, {}))
    return core
  } catch (err) {
    console.warn('[watkit-core] wasm unavailable, using the JS fallback', err)
    return null
  }
}

function activeCore(): CoreExports | null {
  return core ?? coreSync()
}

function callCore(
  exports: CoreExports,
  fn: 'parse_contact_csv' | 'dedupe_phones',
  input: string
): string | null {
  const bytes = new TextEncoder().encode(input)
  const allocLen = Math.max(bytes.length, 1)
  const ptr = exports.watkit_alloc(allocLen)
  if (!ptr) return null

  try {
    new Uint8Array(exports.memory.buffer, ptr, bytes.length).set(bytes)
    const packed = exports[fn](ptr, bytes.length)

    const outPtr = Number(packed >> PACKED_PTR_SHIFT)
    const total = Number(packed & PACKED_LOW_MASK)
    if (!outPtr || total < RESULT_HEADER) return null

    // Re-read the buffer: the call may have grown wasm memory.
    const view = new DataView(exports.memory.buffer)
    const size = view.getUint32(outPtr, true)
    const data = new Uint8Array(exports.memory.buffer, outPtr + RESULT_HEADER, size)
    const text = new TextDecoder().decode(data)
    exports.watkit_dealloc(outPtr, total)
    return text
  } finally {
    exports.watkit_dealloc(ptr, allocLen)
  }
}

/** Contacts CSV parse in Rust, or `null` when the core is not ready. */
export function parseContactCsvRust(text: string): RustCsvResult | null {
  const exports = activeCore()
  if (!exports) {
    void preloadRustCore()
    return null
  }
  const json = callCore(exports, 'parse_contact_csv', text)
  if (!json) return null
  try {
    return JSON.parse(json) as RustCsvResult
  } catch {
    return null
  }
}

/**
 * Phone de-duplication in Rust. Returns indices into `phones` so the
 * caller keeps its own row objects (names, tags, …).
 */
export function dedupePhonesRust(phones: readonly string[]): RustDedupeResult | null {
  const exports = activeCore()
  if (!exports) {
    void preloadRustCore()
    return null
  }
  const json = callCore(exports, 'dedupe_phones', phones.join('\n'))
  if (!json) return null
  try {
    const parsed = JSON.parse(json) as RustDedupeResult
    if (!Array.isArray(parsed.keep)) return null
    return parsed
  } catch {
    return null
  }
}

// Warm the module as soon as this file is imported in the browser, so
// the first CSV the user picks already parses in Rust.
if (typeof window !== 'undefined') void preloadRustCore()
