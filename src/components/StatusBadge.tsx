import type { TrackStatus } from '../types/track';

interface StatusBadgeProps {
  status: TrackStatus;
  compact?: boolean;
}

const STATUS_STYLES: Record<TrackStatus, string> = {
  'Release Ready':
    'bg-[#30D158]/14 text-[#30D158] border-[#30D158]/25',
  'Waterfall Candidate':
    'bg-[#FF9F0A]/14 text-[#FF9F0A] border-[#FF9F0A]/25',
  'Needs Mix':
    'bg-[#0A84FF]/14 text-[#64D2FF] border-[#0A84FF]/25',
  'Needs Verse':
    'bg-[#FA243C]/14 text-[#FF455F] border-[#FA243C]/25',
  'Raw Idea':
    'bg-white/[0.07] text-[rgba(235,235,245,0.6)] border-white/[0.1]',
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium tracking-tight whitespace-nowrap ${
        compact ? 'px-2 py-[2px] text-[10px] leading-tight' : 'px-2.5 py-0.5 text-[11px]'
      } ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
