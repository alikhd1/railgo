import type { OrderStatus } from '@prisma/client';
import { Badge } from '@/components/ui/Badge';

const MAP: Record<OrderStatus, { label: string; tone: 'gray' | 'blue' | 'green' | 'amber' | 'red' | 'purple' }> = {
  DRAFT: { label: 'پیش‌نویس', tone: 'gray' },
  PENDING_REVIEW: { label: 'در انتظار بررسی', tone: 'amber' },
  APPROVED: { label: 'تأییدشده', tone: 'blue' },
  REJECTED: { label: 'ردشده', tone: 'red' },
  PAID: { label: 'پرداخت‌شده', tone: 'purple' },
  SHIPPED: { label: 'ارسال‌شده', tone: 'blue' },
  DELIVERED: { label: 'تحویل‌شده', tone: 'green' },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const cfg = MAP[status] ?? { label: status, tone: 'gray' as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const RISK_FA: Record<'low' | 'medium' | 'high', string> = {
  low: 'خطر کم',
  medium: 'خطر متوسط',
  high: 'خطر زیاد',
};

export function RiskBadge({ level }: { level: 'none' | 'low' | 'medium' | 'high' }) {
  if (level === 'none') return <Badge tone="green">ایمن</Badge>;
  const tone = level === 'high' ? 'red' : level === 'medium' ? 'amber' : 'gray';
  return <Badge tone={tone}>{RISK_FA[level]}</Badge>;
}
