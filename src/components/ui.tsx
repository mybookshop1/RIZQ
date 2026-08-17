// Общий UI-кит Rizq. Все страницы используют ТОЛЬКО эти примитивы
// для кнопок, карточек, бейджей, полей и т.п. — единый стиль всего приложения.

import { type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Loader2, Inbox } from 'lucide-react'
import type { ConfidenceLevel } from '../types'
import { CONFIDENCE_SHORT } from '../lib/labels'
import { useI18n } from '../store/useStore'

const cx = (...parts: (string | false | undefined | null)[]) => parts.filter(Boolean).join(' ')

// ─── Кнопка ──────────────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm',
  secondary:
    'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 active:bg-slate-100 shadow-sm',
  ghost: 'text-slate-600 hover:bg-slate-100 active:bg-slate-200',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-sm',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-sm',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}) {
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors cursor-pointer select-none',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        size === 'sm' && 'text-sm px-3 py-1.5 min-h-[36px]',
        size === 'md' && 'text-sm px-4 py-2.5 min-h-[44px]',
        size === 'lg' && 'text-base px-6 py-3 min-h-[48px]',
        BUTTON_STYLES[variant],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

// ─── Карточка ────────────────────────────────────────────────────────────────

export function Card({
  className,
  children,
  onClick,
}: {
  className?: string
  children: ReactNode
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      className={cx(
        'bg-white rounded-xl border border-slate-200 shadow-card',
        onClick && 'cursor-pointer transition-shadow hover:shadow-card-hover',
        className,
      )}
    >
      {children}
    </div>
  )
}

// ─── Бейджи ──────────────────────────────────────────────────────────────────

export type BadgeTone = 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'violet'

const BADGE_TONES: Record<BadgeTone, string> = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-brand-50 text-brand-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
  violet: 'bg-violet-50 text-violet-700',
}

export function Badge({
  tone = 'slate',
  children,
  className,
}: {
  tone?: BadgeTone
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Светофор Индекса возможностей: 🟢 ≥70, 🟡 40–69, 🔴 <40 */
export function scoreTone(score: number): BadgeTone {
  return score >= 70 ? 'green' : score >= 40 ? 'amber' : 'red'
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const { t, tl } = useI18n()
  const tone: BadgeTone = level === 'high' ? 'green' : level === 'medium' ? 'amber' : 'slate'
  return (
    <Badge tone={tone}>
      {t('ishonchlilik', 'достоверность')}: {tl(CONFIDENCE_SHORT[level])}
    </Badge>
  )
}

export function NicheTypeBadge({ type }: { type: 'b2c' | 'b2b' | 'r2v' }) {
  const { t } = useI18n()
  if (type === 'b2b') return <Badge tone="violet">B2B · {t('xom ashyo', 'сырьё')}</Badge>
  if (type === 'r2v') return <Badge tone="amber">R2V · {t('chiqindi', 'отходы')}</Badge>
  return <Badge tone="blue">B2C · {t('chakana', 'розница')}</Badge>
}

// ─── Кольцо Индекса возможностей ─────────────────────────────────────────────

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const stroke = size >= 56 ? 6 : 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const filled = (Math.max(0, Math.min(100, score)) / 100) * c
  const color = score >= 70 ? '#059669' : score >= 40 ? '#d97706' : '#dc2626'
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Imkoniyat indeksi / Индекс возможностей: ${score} / 100`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c - filled}`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-bold tnum" style={{ fontSize: size / 3.2, color }}>
          {score}
        </span>
      </div>
    </div>
  )
}

// ─── Поля форм ───────────────────────────────────────────────────────────────

export function Field({
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-xs font-medium text-red-600">
          {error}
        </span>
      )}
    </label>
  )
}

const inputBase =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 min-h-[44px] focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500'

export function Input({ className, invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={cx(inputBase, invalid && 'border-red-400', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputBase, 'pr-8', className)} {...rest}>
      {children}
    </select>
  )
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(inputBase, 'min-h-[88px]', className)} {...rest} />
}

// ─── Статкарточка ────────────────────────────────────────────────────────────

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'slate',
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  tone?: BadgeTone
}) {
  const iconBg: Record<BadgeTone, string> = {
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-brand-50 text-brand-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    violet: 'bg-violet-50 text-violet-600',
  }
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {icon && (
          <div className={cx('rounded-lg p-2.5 shrink-0', iconBg[tone])} aria-hidden>
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="text-sm text-slate-500">{label}</div>
          <div className="mt-0.5 text-xl sm:text-2xl font-bold text-slate-900 tnum">{value}</div>
          {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
        </div>
      </div>
    </Card>
  )
}

// ─── Заголовок страницы ──────────────────────────────────────────────────────

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

// ─── Пустое состояние ────────────────────────────────────────────────────────

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center">
      <div className="mb-3 text-slate-400" aria-hidden>
        {icon ?? <Inbox className="h-10 w-10" />}
      </div>
      <div className="font-semibold text-slate-700">{title}</div>
      {description && <div className="mt-1 max-w-sm text-sm text-slate-500">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ─── Прогресс-бар ────────────────────────────────────────────────────────────

export function ProgressBar({
  value,
  tone = 'blue',
  className,
}: {
  /** 0..1 */
  value: number
  tone?: BadgeTone
  className?: string
}) {
  const colors: Record<BadgeTone, string> = {
    slate: 'bg-slate-400',
    blue: 'bg-brand-500',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    violet: 'bg-violet-500',
  }
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div
        className={cx('h-full rounded-full transition-all', colors[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  )
}

// ─── Сегментированный переключатель (фильтры) ────────────────────────────────

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cx('inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1', className)} role="tablist">
      {options.map((opt) => (
        <button
          key={opt.value}
          role="tab"
          aria-selected={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={cx(
            'rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer min-h-[36px]',
            value === opt.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

// ─── Модальное окно ──────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Yopish / Закрыть"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">{footer}</div>}
      </div>
    </div>
  )
}
