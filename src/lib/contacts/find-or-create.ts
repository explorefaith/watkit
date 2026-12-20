import type { SupabaseClient } from '@supabase/supabase-js';
import { findExistingContact, isExactMatch, isUniqueViolation } from './dedupe';

export interface ContactPickerRow {
  id: string;
  name: string | null;
  phone: string;
}

/** Reuses exact phone matches, including a contact inserted concurrently. */
export async function findOrCreateContact(
  db: SupabaseClient,
  input: { accountId: string; userId: string; name: string; phone: string }
): Promise<ContactPickerRow> {
  const existing = await findExistingContact(db, input.accountId, input.phone);
  if (existing && isExactMatch(existing, input.phone)) {
    return {
      id: existing.id,
      name: existing.name ?? null,
      phone: existing.phone,
    };
  }

  const { data, error } = await db
    .from('contacts')
    .insert({
      account_id: input.accountId,
      user_id: input.userId,
      name: input.name.trim(),
      phone: input.phone,
    })
    .select('id, name, phone')
    .single();

  if (error) {
    if (isUniqueViolation(error)) {
      const raced = await findExistingContact(db, input.accountId, input.phone);
      if (raced && isExactMatch(raced, input.phone)) {
        return { id: raced.id, name: raced.name ?? null, phone: raced.phone };
      }
    }
    throw error;
  }
  if (!data) throw new Error('Contact was not returned after creation');
  return data as ContactPickerRow;
}
