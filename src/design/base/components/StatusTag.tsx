import type { ReactNode } from 'react';
import { Tag, type TagProps } from 'antd';

// Generic status pill. Pass a map of status -> { label, color, variant?, icon? }.
// color: a semantic keyword ('success' | 'processing' | 'warning' | 'error' | 'default'),
// a preset ('blue', 'green', ...) or a hex. variant (antd 6): 'filled' (default look),
// 'outlined' or 'solid'. The pill shape comes from theme.ts (Tag.borderRadiusSM).
//
// Example:
//   const STATUS = {
//     in_progress: { label: 'In progress',   color: 'processing' },
//     awaiting:    { label: 'Awaiting info', color: 'warning' },
//     approved:    { label: 'Approved',      color: 'success' },
//     declined:    { label: 'Declined',      color: 'error', variant: 'solid' },
//   } satisfies StatusMap;

export type StatusDef = {
  label: ReactNode;
  color?: TagProps['color'];
  variant?: TagProps['variant'];
  icon?: ReactNode;
};

export type StatusMap = Record<string, StatusDef>;

type StatusTagProps = {
  status: string;
  map: StatusMap;
};

export default function StatusTag({ status, map }: StatusTagProps) {
  const s: StatusDef = map[status] ?? { label: status, color: 'default' };
  return (
    <Tag color={s.color} variant={s.variant} icon={s.icon}>
      {s.label}
    </Tag>
  );
}
