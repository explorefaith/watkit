import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { startClient, getStatus, getQrPath } from '@/lib/whatsapp/web-client';
import fs from 'fs';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_id')
      .eq('user_id', user.id)
      .maybeSingle();
    const accountId = profile?.account_id;
    if (!accountId) return NextResponse.json({ error: 'No account' }, { status: 400 });

    // Mark provider as whatsapp_web in config (upsert a row)
    const { data: existing } = await supabase
      .from('whatsapp_config')
      .select('id')
      .eq('account_id', accountId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('whatsapp_config')
        .update({ provider: 'whatsapp_web', status: 'disconnected', updated_at: new Date().toISOString() })
        .eq('account_id', accountId);
    } else {
      const { error: insertError } = await supabase
        .from('whatsapp_config')
        .insert({
          account_id: accountId,
          user_id: user.id,
          provider: 'whatsapp_web',
          status: 'disconnected',
          phone_number_id: null,
          access_token: null,
        });
      if (insertError) {
        console.error('Insert config failed:', insertError);
        return NextResponse.json({ error: 'Failed to save config' }, { status: 500 });
      }
    }

    try {
      await startClient(accountId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start the WhatsApp Web client';
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ success: true, status: getStatus(accountId) });
  } catch (error) {
    console.error('Web connect error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_id')
      .eq('user_id', user.id)
      .maybeSingle();
    const accountId = profile?.account_id;
    if (!accountId) return NextResponse.json({ error: 'No account' }, { status: 400 });

    const status = getStatus(accountId);
    const qrPath = getQrPath(accountId);
    let qrBase64: string | null = null;
    if (qrPath && fs.existsSync(qrPath)) {
      const buffer = fs.readFileSync(qrPath);
      qrBase64 = `data:image/png;base64,${buffer.toString('base64')}`;
    }

    return NextResponse.json({ status, qr: qrBase64 });
  } catch (error) {
    console.error('Web status error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
