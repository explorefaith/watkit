import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findOrCreateContact } from './find-or-create';

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('./dedupe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./dedupe')>();
  return { ...actual, findExistingContact: lookup };
});

const input = {
  accountId: 'account-1',
  userId: 'user-1',
  name: ' Test ',
  phone: '15551234567',
};
const contact = { id: 'contact-1', name: 'Existing', phone: '+15551234567' };

function mockDb(data: unknown, error: unknown = null) {
  const insert = vi.fn();
  const select = vi.fn();
  const single = vi.fn().mockResolvedValue({ data, error });
  const chain = { insert, select, single };
  insert.mockReturnValue(chain);
  select.mockReturnValue(chain);
  const from = vi.fn().mockReturnValue(chain);
  return { db: { from } as unknown as SupabaseClient, from, insert, select };
}

describe('findOrCreateContact', () => {
  beforeEach(() => lookup.mockReset());

  it('reuses a format-equivalent existing phone without inserting', async () => {
    lookup.mockResolvedValue(contact);
    const { db, insert } = mockDb(null);
    expect(await findOrCreateContact(db, input)).toEqual(contact);
    expect(lookup).toHaveBeenCalledWith(db, input.accountId, input.phone);
    expect(insert).not.toHaveBeenCalled();
  });

  it('creates a scoped contact and trims its name', async () => {
    lookup.mockResolvedValue(null);
    const { db, insert } = mockDb(contact);
    expect(await findOrCreateContact(db, input)).toEqual(contact);
    expect(insert).toHaveBeenCalledWith({
      account_id: 'account-1',
      user_id: 'user-1',
      name: 'Test',
      phone: '15551234567',
    });
  });

  it('recovers an exact duplicate inserted concurrently', async () => {
    lookup.mockResolvedValueOnce(null).mockResolvedValueOnce(contact);
    const { db } = mockDb(null, { code: '23505' });
    expect(await findOrCreateContact(db, input)).toEqual(contact);
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it('does not silently reuse a different fuzzy phone match', async () => {
    lookup.mockResolvedValue({ ...contact, phone: '155501234567' });
    const { db, insert } = mockDb(contact);
    await findOrCreateContact(db, input);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('propagates failed writes and unresolved duplicate races', async () => {
    lookup.mockResolvedValue(null);
    const error = { code: '23505', message: 'duplicate' };
    const { db } = mockDb(null, error);
    await expect(findOrCreateContact(db, input)).rejects.toEqual(error);
  });

  it('rejects an empty insert response', async () => {
    lookup.mockResolvedValue(null);
    const { db } = mockDb(null);
    await expect(findOrCreateContact(db, input)).rejects.toThrow(
      'Contact was not returned'
    );
  });
});
