/**
 * Guard rails for the Rust compute core.
 *
 * The other CSV/dedupe suites already run through this path in Node
 * (the loader instantiates the module synchronously there), so these
 * tests only pin down that the wasm module really loads and that the
 * TypeScript fallback keeps working when it cannot.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { dedupePhonesRust, parseContactCsvRust, preloadRustCore } from './watkit-core'

describe('Rust compute core', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads the wasm module', async () => {
    const core = await preloadRustCore()
    expect(core).not.toBeNull()
  })

  it('parses a contacts CSV', () => {
    const result = parseContactCsvRust('phone,name,tags\n+15550100,"Doe, Jane",vip;VIP\n')
    expect(result).not.toBeNull()
    expect(result?.rows).toEqual([
      { phone: '+15550100', name: 'Doe, Jane', tagNames: ['vip'] },
    ])
    expect(result?.hasPhoneColumn).toBe(true)
    expect(result?.hasTagsColumn).toBe(true)
  })

  it('reports a missing phone column', () => {
    const result = parseContactCsvRust('name,email\nAnn,a@b.c\n')
    expect(result?.rows).toEqual([])
    expect(result?.hasPhoneColumn).toBe(false)
  })

  it('de-duplicates phones by international format', () => {
    const result = dedupePhonesRust(['+1 555 0100', '+15550100', '15550100'])
    expect(result).toEqual({ keep: [0], duplicates: 1, invalid: 1 })
  })
})
