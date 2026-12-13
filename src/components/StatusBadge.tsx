import type { TrackStatus } from '../types/track';

interface StatusBadgeProps {
  status: TrackStatus;
  compact?: boolean;
}

const STATUS_STYLES: Record<TrackStatus, string> = {
  'Release Ready':
    'bg-[#5B7A6A]/20 text-[#9BC2AE] border-[#5B7A6A]/45',
  'Waterfall Candidate':
    'bg-[#C8963E]/18 text-[#E3B766] border-[#C8963E]/40',
  'Needs Mix':
    'bg-[#F3EFE6]/8 text-[#D8D3C8] border-[#F3EFE6]/16',
  'Needs Verse':
    'bg-[#B81D24]/16 text-[#E87A80] border-[#B81D24]/35',
  'Raw Idea':
    'bg-[#8E8E98]/12 text-[#8E8E98] border-[#8E8E98]/22',
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium tracking-wide whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      } ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
