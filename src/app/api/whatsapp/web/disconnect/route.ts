import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { stopClient } from '@/lib/whatsapp/web-client';

export async function POST() {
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

    stopClient(accountId);

    await supabase
      .from('whatsapp_config')
      .update({ status: 'disconnected', updated_at: new Date().toISOString() })
      .eq('account_id', accountId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Web disconnect error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
