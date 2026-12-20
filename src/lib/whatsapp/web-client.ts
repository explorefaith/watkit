// ============================================================
// WhatsApp Web (whatsapp-web.js) provider — server-side singleton.
//
// Holds one puppeteer-backed Client per account, exposes the QR code
// for pairing, sends text messages, and persists inbound text messages.
//
// IMPORTANT — hosting:
//   This provider needs a long-lived Node.js process, a writable disk
//   and a real Chromium. It cannot run on serverless hosts (Vercel):
//   every request is a fresh process, /var/task is read-only and the
//   browser session would be lost. `startClient()` therefore refuses to
//   run when it detects a serverless runtime.
//
// The module must stay safe to *import* on any host: no filesystem
// writes and no `whatsapp-web.js` load happen at import time. Both are
// lazy, inside the functions below.
// ============================================================

import type { Client, Message } from 'whatsapp-web.js';
import qrcode from 'qrcode';
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { normalizePhone } from '@/lib/whatsapp/phone-utils';

const SESSION_DIR = path.resolve(process.cwd(), '.wwebjs_auth');

// ---------------------------------------------------------------------------
// In-memory map: accountId → Client
// ---------------------------------------------------------------------------

const clients = new Map<string, Client>();
const qrPaths = new Map<string, string>();
const statuses = new Map<string, 'disconnected' | 'qr' | 'connected'>();

function supabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

/**
 * True when the runtime can host a persistent Chromium session.
 * Serverless platforms run each request in a throwaway process, so the
 * client would die (and its auth state would vanish) immediately.
 */
export function isWebClientSupported(): boolean {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) return false;
  return true;
}

/** Create the auth/session directory, or return false if the disk is read-only. */
function ensureSessionDir(): boolean {
  try {
    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }
    return true;
  } catch (err) {
    console.error('[web-client] session dir unavailable:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Config loader – returns the owner user_id and phone_number_id from the
// whatsapp_config row, or { error } if not found.
// ---------------------------------------------------------------------------

interface ConfigResult {
  user_id: string | null;
  phone_number_id: string | null;
  error?: string;
}

async function loadConfig(accountId: string): Promise<ConfigResult> {
  const { data, error } = await supabaseAdmin()
    .from('whatsapp_config')
    .select('user_id, phone_number_id')
    .eq('account_id', accountId)
    .maybeSingle();

  if (error) return { user_id: null, phone_number_id: null, error: error.message };
  if (!data) return { user_id: null, phone_number_id: null, error: 'no config' };
  return { user_id: data.user_id ?? null, phone_number_id: data.phone_number_id ?? null };
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

export async function startClient(accountId: string): Promise<Client> {
  if (!isWebClientSupported()) {
    throw new Error(
      'The WhatsApp Web provider needs a persistent server (VPS or your own machine). It cannot run on serverless hosting such as Vercel.'
    );
  }
  if (!ensureSessionDir()) {
    throw new Error('The WhatsApp Web session folder is not writable on this server.');
  }

  if (clients.has(accountId)) {
    const existing = clients.get(accountId)!;
    existing.destroy().catch(() => {});
    clients.delete(accountId);
  }

  // Loaded lazily: pulls in puppeteer, which must not be loaded on hosts
  // that never use this provider.
  const { Client: WaClient, LocalAuth } = await import('whatsapp-web.js');

  const client = new WaClient({
    authStrategy: new LocalAuth({ clientId: accountId, dataPath: SESSION_DIR }),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] },
  });

  statuses.set(accountId, 'disconnected');

  client.on('qr', async (qr) => {
    const qrPath = path.join(SESSION_DIR, `${accountId}_qr.png`);
    await qrcode.toFile(qrPath, qr, { scale: 8 });
    qrPaths.set(accountId, qrPath);
    statuses.set(accountId, 'qr');
  });

  client.on('ready', async () => {
    statuses.set(accountId, 'connected');
    const qrPath = path.join(SESSION_DIR, `${accountId}_qr.png`);
    if (fs.existsSync(qrPath)) {
      try { fs.unlinkSync(qrPath); } catch {}
    }
    qrPaths.delete(accountId);

    // Persist connected phone number to config.
    const cfg = await loadConfig(accountId);
    if (cfg.user_id && cfg.phone_number_id) {
      await supabaseAdmin()
        .from('whatsapp_config')
        .update({ status: 'connected', connected_at: new Date().toISOString() })
        .eq('account_id', accountId);
    }
  });

  client.on('disconnected', async (reason) => {
    statuses.set(accountId, 'disconnected');
    await supabaseAdmin()
      .from('whatsapp_config')
      .update({ status: 'disconnected' })
      .eq('account_id', accountId);
    console.warn(`[web-client] disconnected ${accountId}:`, reason);
  });

  client.on('message', async (message: Message) => {
    if (message.fromMe) return;
    const cfg = await loadConfig(accountId ?? '');
    if (!cfg.user_id) return;
    await handleInboundMessage(accountId ?? '', message, cfg.user_id).catch((err) =>
      console.error('[web-client] inbound handler failed:', err)
    );
  });

  clients.set(accountId, client);
  client.initialize().catch((err) => console.error('[web-client] init failed:', err));

  return client;
}

export function stopClient(accountId: string): void {
  if (clients.has(accountId)) {
    const client = clients.get(accountId)!;
    client.destroy().catch(() => {});
    clients.delete(accountId);
    statuses.set(accountId, 'disconnected');
    const dir = path.join(SESSION_DIR, accountId);
    if (fs.existsSync(dir)) {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
  }
}

export function getClient(accountId: string): Client | undefined {
  return clients.get(accountId);
}

export function getStatus(accountId: string): 'disconnected' | 'qr' | 'connected' {
  return statuses.get(accountId) ?? 'disconnected';
}

export function getQrPath(accountId: string): string | null {
  return qrPaths.get(accountId) ?? null;
}

// ---------------------------------------------------------------------------
// Sending a text message via the whatsapp-web.js client
// ---------------------------------------------------------------------------

export async function sendText(accountId: string, to: string, text: string): Promise<string | null> {
  const client = getClient(accountId);
  if (!client) return null;
  try {
    const sent = await client.sendMessage(to, text);
    return sent?.id?._serialized ?? null;
  } catch (err) {
    console.error(`[web-client] sendMessage failed for ${accountId}:`, err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Minimal inbound processor (text only – creates contact/conversation/message)
// ---------------------------------------------------------------------------

async function handleInboundMessage(
  accountId: string,
  message: Message,
  ownerUserId: string
): Promise<void> {
  const admin = supabaseAdmin();

  // Normalise the incoming phone number (strip @c.us / @s.whatsapp.net suffixes).
  const fromPhone = message.from.replace(/@c\.us$/, '').replace(/@s\.whatsapp\.net$/, '');
  const normalized = normalizePhone(fromPhone);

  // ---- Find or create contact ----
  let contactId: string | null = null;
  const { data: existing } = await admin
    .from('contacts')
    .select('id, name')
    .eq('account_id', accountId)
    .eq('phone', normalized)
    .maybeSingle();

  if (existing) {
    contactId = existing.id;
    // Update name if the new message carries a WhatsApp profile name.
    const notifyName = (message as any)?._data?.notifyName;
    if (notifyName && notifyName !== existing.name) {
      await admin.from('contacts').update({ name: notifyName }).eq('id', contactId);
    }
  } else {
    const { data: newContact, error: cErr } = await admin
      .from('contacts')
      .insert({ account_id: accountId, user_id: ownerUserId, phone: normalized, name: (message as any)?._data?.notifyName || null })
      .select('id')
      .single();
    if (cErr || !newContact) {
      console.error('[web-client] contact create failed:', cErr);
      return;
    }
    contactId = newContact.id;
  }

  // ---- Find or create conversation ----
  // Conversations table uses `user_id` FK to auth.users (same value for all
  // members of the account).  We resolve the owner user_id from config above.
  let conversationId: string | null = null;
  const { data: conv } = await admin
    .from('conversations')
    .select('id')
    .eq('account_id', accountId)
    .eq('contact_id', contactId)
    .maybeSingle();
  if (conv) {
    conversationId = conv.id;
  } else {
    const { data: newConv, error: convErr } = await admin
      .from('conversations')
      .insert({ account_id: accountId, user_id: ownerUserId, contact_id: contactId, status: 'open' })
      .select('id')
      .single();
    if (convErr || !newConv) {
      console.error('[web-client] conversation create failed:', convErr);
      return;
    }
    conversationId = newConv.id;
  }

  // ---- Insert message ----
  await admin.from('messages').insert({
    conversation_id: conversationId,
    sender_type: 'customer',
    content_type: 'text',
    content_text: message.body || null,
    message_id: message.id._serialized,
    status: 'delivered',
    created_at: new Date(message.timestamp * 1000).toISOString(),
  });

  // ---- Bump conversation (unread count + last message summary) ----
  try {
    await admin.rpc('bump_conversation_on_inbound', {
      p_conversation_id: conversationId,
      p_last_message_text: message.body || '[text]',
    });
  } catch (e) {
    console.error('[web-client] bump conversation failed:', e);
  }
}
