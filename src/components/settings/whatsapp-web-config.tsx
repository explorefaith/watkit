'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Loader2, QrCode, Power, CheckCircle2, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { SettingsPanelHead } from './settings-panel-head';

export function WhatsAppWebConfig() {
  const t = useTranslations('Settings.whatsapp');
  const supabase = createClient();
  const { user, accountId, loading: authLoading, profileLoading } = useAuth();

  const [status, setStatus] = useState<'disconnected' | 'qr' | 'connected'>('disconnected');
  const [qr, setQr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [polling, setPolling] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/web/connect', { method: 'GET' });
      const data = await res.json();
      if (data.status) setStatus(data.status);
      if (data.qr) setQr(data.qr);
      else setQr(null);
    } catch (err) {
      console.error('Failed to fetch web status:', err);
    }
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading || !user || !accountId) return;
    fetchStatus();
  }, [authLoading, profileLoading, user?.id, accountId, fetchStatus]);

  // Poll while a QR is on screen so it updates once scanned.
  useEffect(() => {
    if (status !== 'qr') return;
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [status, fetchStatus]);

  async function handleConnect() {
    setLoading(true);
    try {
      const res = await fetch('/api/whatsapp/web/connect', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to start');
        return;
      }
      toast.success('WhatsApp Web client starting…');
      // Begin polling for QR
      setPolling(true);
      // Fetch status immediately, then poll
      await fetchStatus();
    } catch (err) {
      console.error('Connect error:', err);
      toast.error('Failed to connect');
    } finally {
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    setLoading(true);
    try {
      const res = await fetch('/api/whatsapp/web/disconnect', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to disconnect');
        return;
      }
      setStatus('disconnected');
      setQr(null);
      toast.success('Disconnected');
    } catch (err) {
      console.error('Disconnect error:', err);
      toast.error('Failed to disconnect');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="animate-in fade-in-50 duration-200">
      <SettingsPanelHead
        title="WhatsApp Web"
        description="Connect a WhatsApp account by scanning a QR code (whatsapp-web.js)."
      />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-foreground">Connection status</CardTitle>
            <CardDescription className="text-muted-foreground">
              {status === 'connected'
                ? 'Connected and ready to send/receive messages.'
                : status === 'qr'
                  ? 'Scan the QR code below with WhatsApp on your phone.'
                  : 'Not connected. Click "Connect" to start.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              {status === 'connected' ? (
                <CheckCircle2 className="size-5 text-emerald-400" />
              ) : (
                <XCircle className="size-5 text-red-500" />
              )}
              <span className="text-sm font-medium text-foreground">
                {status === 'connected' ? 'Connected' : status === 'qr' ? 'Waiting for scan' : 'Disconnected'}
              </span>
            </div>

            {qr && (
              <div className="flex flex-col items-center gap-3 py-4">
                <img src={qr} alt="WhatsApp QR Code" className="w-64 h-64 border border-border rounded" />
                <p className="text-xs text-muted-foreground">
                  Open WhatsApp → Settings → Linked Devices → Link a Device
                </p>
              </div>
            )}

            <div className="flex gap-3">
              {status !== 'connected' && (
                <Button onClick={handleConnect} disabled={loading} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />}
                  {loading ? 'Starting…' : 'Connect'}
                </Button>
              )}
              {status !== 'disconnected' && (
                <Button variant="outline" onClick={handleDisconnect} disabled={loading} className="border-red-900 text-red-400 hover:text-red-300 hover:bg-red-950/40">
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}
                  Disconnect
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-foreground text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>• This provider uses whatsapp-web.js and keeps a local browser session on the server.</p>
            <p>• The QR code only needs to be scanned once per session; the session persists across restarts.</p>
            <p>• Templates, broadcasts and media are not yet supported on this provider.</p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
