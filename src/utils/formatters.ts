import type { WorkStatus } from '../types/ebookfy';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** exp;
  return `${value >= 10 || exp === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exp]}`;
}

export function formatObrasCount(count: number): string {
  return count === 1 ? '1 obra' : `${count} obras`;
}

export function formatDatePtBr(timestamp: number | null): string {
  if (!timestamp) return 'Nunca';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatRelativeDate(timestamp: number | null): string {
  if (!timestamp) return 'Sem leitura';
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Agora mesmo';
  if (mins < 60) return `Há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ontem';
  if (days < 7) return `Há ${days} dias`;
  return formatDatePtBr(timestamp);
}

export function getStatusLabel(status: WorkStatus): string {
  if (status === 'completed') return 'Concluído';
  if (status === 'in_progress') return 'Em andamento';
  return 'Não iniciado';
}
