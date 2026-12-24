import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO, formatDistanceToNow } from 'date-fns'
import { tr } from 'date-fns/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTarih(tarih: string | null | undefined): string {
  if (!tarih) return '—'
  try {
    return format(parseISO(tarih), 'd MMMM yyyy', { locale: tr })
  } catch {
    return tarih
  }
}

export function formatTarihKisa(tarih: string | null | undefined): string {
  if (!tarih) return '—'
  try {
    return format(parseISO(tarih), 'dd.MM.yyyy')
  } catch {
    return tarih
  }
}

export function formatTarihSaat(tarih: string | null | undefined): string {
  if (!tarih) return '—'
  try {
    return format(parseISO(tarih), 'd MMM yyyy HH:mm', { locale: tr })
  } catch {
    return tarih
  }
}

export function goreceTarih(tarih: string | null | undefined): string {
  if (!tarih) return '—'
  try {
    return formatDistanceToNow(parseISO(tarih), { locale: tr, addSuffix: true })
  } catch {
    return tarih
  }
}

export function formatBoyut(bayt: number | null | undefined): string {
  if (!bayt) return '—'
  if (bayt < 1024) return `${bayt} B`
  if (bayt < 1024 * 1024) return `${(bayt / 1024).toFixed(0)} KB`
  return `${(bayt / 1024 / 1024).toFixed(1)} MB`
}
