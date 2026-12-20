'use client';

// Business-initiated conversations start with an approved template.
// A contact is saved before choosing a template and reused on retry.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { parseInternationalPhone } from '@/lib/whatsapp/phone-utils';
import { contactSearchFilter } from '@/lib/contacts/search-filter';
import { CONTACT_PICKER_LIMIT } from '@/lib/contacts/contact-picker';
import {
  findOrCreateContact,
  type ContactPickerRow,
} from '@/lib/contacts/find-or-create';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ArrowLeft, ChevronRight, Search, UserPlus } from 'lucide-react';
import {
  TemplatePicker,
  type TemplateSendValues,
} from '@/components/inbox/template-picker';
import type { MessageTemplate } from '@/types';

type Mode = 'contact' | 'template';

export function NewConversationDialog({
  open,
  onOpenChange,
  onStarted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (conversationId: string) => void;
}) {
  const t = useTranslations('Inbox.newConversation');
  const { user, accountId, canSendMessages } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [mode, setMode] = useState<Mode>('contact');
  const [contacts, setContacts] = useState<ContactPickerRow[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ContactPickerRow | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [contactErr, setContactErr] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);
  const [sending, setSending] = useState(false);
  const busyRef = useRef(false);
  const generationRef = useRef(0);

  const resetAll = useCallback(() => {
    setMode('contact');
    setSelected(null);
    setAddingNew(false);
    setNewName('');
    setNewPhone('');
    setContactErr(null);
    setSearch('');
    setSavingContact(false);
    setSending(false);
  }, []);

  useEffect(() => {
    generationRef.current += 1;
    busyRef.current = false;
    resetAll();
    return () => {
      generationRef.current += 1;
    };
  }, [open, accountId, resetAll]);

  // Search the account on the server, not just the latest result window.
  useEffect(() => {
    if (!open || !accountId || !canSendMessages) return;
    let cancelled = false;
    setLoadingContacts(true);
    setLoadError(false);
    const timer = window.setTimeout(
      async () => {
        try {
          let query = supabase
            .from('contacts')
            .select('id, name, phone')
            .eq('account_id', accountId)
            .order('created_at', { ascending: false })
            .limit(CONTACT_PICKER_LIMIT);
          const filter = contactSearchFilter(search);
          if (filter) query = query.or(filter);
          const { data, error } = await query;
          if (cancelled) return;
          setContacts(error ? [] : ((data as ContactPickerRow[]) ?? []));
          setLoadError(!!error);
        } catch {
          if (!cancelled) {
            setContacts([]);
            setLoadError(true);
          }
        } finally {
          if (!cancelled) setLoadingContacts(false);
        }
      },
      search ? 250 : 0
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, accountId, canSendMessages, search, supabase]);

  const handleClose = (next: boolean) => {
    if (busyRef.current) return;
    if (!next) resetAll();
    onOpenChange(next);
  };

  const chooseContact = (contact: ContactPickerRow) => {
    if (busyRef.current) return;
    setSelected(contact);
    setAddingNew(false);
    setContactErr(null);
    setMode('template');
  };

  const saveNewContact = async () => {
    if (busyRef.current) return;
    setContactErr(null);
    if (!user || !accountId || !canSendMessages) {
      setContactErr(t('accessDenied'));
      return;
    }
    if (!newName.trim()) {
      setContactErr(t('errName'));
      return;
    }
    const phone = parseInternationalPhone(newPhone);
    if (!phone) {
      setContactErr(t('errPhone'));
      return;
    }
    const generation = generationRef.current;
    busyRef.current = true;
    setSavingContact(true);
    try {
      const contact = await findOrCreateContact(supabase, {
        userId: user.id,
        accountId,
        name: newName,
        phone,
      });
      if (generation !== generationRef.current) return;
      setSelected(contact);
      setAddingNew(false);
      setMode('template');
    } catch {
      if (generation === generationRef.current)
        setContactErr(t('contactSaveFailed'));
    } finally {
      if (generation === generationRef.current) {
        busyRef.current = false;
        setSavingContact(false);
      }
    }
  };

  const handleTemplate = async (
    template: MessageTemplate,
    values: TemplateSendValues
  ): Promise<boolean> => {
    if (busyRef.current || !selected || !accountId || !canSendMessages)
      return false;
    const generation = generationRef.current;
    busyRef.current = true;
    setSending(true);
    setContactErr(null);
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact_id: selected.id,
          message_type: 'template',
          template_name: template.name,
          template_language: template.language ?? 'en_US',
          template_message_params: {
            body: values.body,
            headerText: values.headerText,
            buttonParams: values.buttonParams,
          },
          template_params: values.body,
        }),
      });
      const payload = await res.json().catch(() => null);
      if (generation !== generationRef.current) return false;
      if (!res.ok) {
        const reason =
          typeof payload?.error === 'string'
            ? payload.error
            : `HTTP ${res.status}`;
        setContactErr(t('sendFailed', { reason }));
        return false;
      }
      // A successful send must never be retried merely because refreshing
      // the inbox failed. Selection/refetch is delegated to the parent.
      if (typeof payload?.conversation_id === 'string')
        onStarted(payload.conversation_id);
      resetAll();
      onOpenChange(false);
      return true;
    } catch {
      if (generation === generationRef.current)
        setContactErr(t('sendNetworkFailed'));
      return false;
    } finally {
      if (generation === generationRef.current) {
        busyRef.current = false;
        setSending(false);
      }
    }
  };

  return (
    <>
      <Dialog open={open && mode === 'contact'} onOpenChange={handleClose}>
        <DialogContent className="max-w-md" showCloseButton={!savingContact}>
          <DialogHeader>
            <DialogTitle className="font-heading">
              {addingNew ? t('addContact') : t('title')}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            {addingNew ? (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="nc-name" className="text-muted-foreground">
                    {t('name')} *
                  </Label>
                  <Input
                    id="nc-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    disabled={savingContact}
                    className="border-input bg-card text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 h-10 rounded-xl"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="nc-phone" className="text-muted-foreground">
                    {t('phone')} *
                  </Label>
                  <Input
                    id="nc-phone"
                    inputMode="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    disabled={savingContact}
                    placeholder={t('phoneHint')}
                    className="border-input bg-card text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 h-10 rounded-xl"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={savingContact}
                    onClick={() => {
                      setAddingNew(false);
                      setContactErr(null);
                    }}
                  >
                    <ArrowLeft className="size-3.5" />
                    {t('back')}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void saveNewContact()}
                    disabled={savingContact}
                    className="bg-primary text-primary-foreground hover:bg-primary-hover flex-1 font-semibold"
                  >
                    {savingContact ? t('savingContact') : t('stepTemplate')}
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="relative">
                  <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t('searchContacts')}
                    aria-label={t('searchContacts')}
                    className="border-input bg-card text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 h-10 rounded-xl pl-9"
                  />
                </div>
                <div className="border-border max-h-64 overflow-y-auto rounded-xl border">
                  {loadingContacts ? (
                    <p
                      role="status"
                      className="text-muted-foreground px-3 py-4 text-sm"
                    >
                      {t('loadingContacts')}
                    </p>
                  ) : loadError ? (
                    <p
                      role="alert"
                      className="text-destructive px-3 py-4 text-sm"
                    >
                      {t('contactLoadFailed')}
                    </p>
                  ) : contacts.length === 0 ? (
                    <p className="text-muted-foreground px-3 py-4 text-sm">
                      {t('noContacts')}
                    </p>
                  ) : (
                    contacts.map((contact) => (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() => chooseContact(contact)}
                        className="border-border hover:bg-muted/60 flex w-full items-center gap-3 border-b px-3 py-2.5 text-left transition-colors last:border-b-0"
                      >
                        <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {(contact.name || contact.phone)
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-foreground block truncate text-sm font-medium">
                            {contact.name || contact.phone}
                          </span>
                          <span className="text-muted-foreground block truncate text-xs">
                            {contact.phone}
                          </span>
                        </span>
                        <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setAddingNew(true);
                    setContactErr(null);
                  }}
                  className="h-10 rounded-xl border-dashed text-sm"
                >
                  <UserPlus className="size-4" />
                  {t('addContact')}
                </Button>
              </>
            )}
            {contactErr && (
              <p role="alert" className="text-destructive text-xs font-medium">
                {contactErr}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <TemplatePicker
        open={open && mode === 'template' && !!selected}
        onOpenChange={(next) => {
          if (busyRef.current) return;
          if (!next) {
            setMode('contact');
            setContactErr(null);
          }
        }}
        onSelect={handleTemplate}
        errorMessage={contactErr}
        pendingLabel={sending ? t('sending') : undefined}
      />
    </>
  );
}
