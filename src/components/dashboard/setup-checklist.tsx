'use client'

import Link from 'next/link'
import { Check, MessageSquare, MessageSquareText, UserPlus, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { setupSteps, type OverviewSetup } from '@/lib/dashboard/overview'
import { cn } from '@/lib/utils'

// Each checklist stage gets a matching glyph inside its status circle —
// the empty circles read as broken loading states, and the glyph makes
// the row scannable before you read the title.
const STEP_ICONS = {
  whatsapp: MessageSquare,
  contacts: Users,
  template: MessageSquareText,
  teammate: UserPlus,
} as const

export function SetupChecklist({ setup }: { setup: OverviewSetup }) {
  const t = useTranslations('Dashboard.overview.setup')
  const steps = setupSteps(setup)
  const done = steps.filter((s) => s.done).length
  const nextId = steps.find((s) => !s.done)?.id

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('progress', { done, total: steps.length })}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          <div
            className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={done}
            aria-label={t('progress', { done, total: steps.length })}
          >
            <div className="h-full rounded-full bg-status-good" style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
          <ol className="divide-y divide-border">
            {steps.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors',
                    s.done
                      ? 'border-status-good bg-status-good text-white'
                      : s.id === nextId
                        ? 'border-primary/40 bg-primary-soft text-primary'
                        : 'border-border bg-muted text-muted-foreground',
                  )}
                >
                  {s.done ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    (() => {
                      const Icon = STEP_ICONS[s.id as keyof typeof STEP_ICONS]
                      return Icon ? <Icon className="size-4" aria-hidden /> : null
                    })()
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm font-medium', s.done ? 'text-muted-foreground line-through' : 'text-foreground')}>
                    {t(`steps.${s.id}.title`)}
                    <span className="sr-only"> {s.done ? t('doneLabel') : t('todoLabel')}</span>
                  </p>
                  {!s.done ? <p className="text-xs text-muted-foreground">{t(`steps.${s.id}.description`)}</p> : null}
                </div>
                {!s.done ? (
                  <Link
                    href={s.href}
                    className={buttonVariants({ variant: s.id === nextId ? 'default' : 'outline', size: 'sm' })}
                  >
                    {t(`steps.${s.id}.action`)}
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <Card className="justify-center">
        <CardContent className="py-8 text-center">
          <p className="text-sm font-semibold text-foreground">{t('previewTitle')}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{t('previewHint')}</p>
          <Link href="/inbox" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4')}>
            {t('previewAction')}
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
