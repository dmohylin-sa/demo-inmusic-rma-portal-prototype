import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Card } from 'antd';

// Status count (references/ux-layout.md UX5): label and number on top, the colour bar under both; never wraps.
// A small Card: keep the row on the page, not in a card. tone: processing | success | warning | error | default,
// or a CSS colour. onClick alone opens a page; onClick with active makes it a quick filter (a toggle).

export type StatusTone = 'processing' | 'success' | 'warning' | 'error' | 'default';

const TONE: Record<StatusTone, string> = {
  processing: 'var(--ant-color-info)',
  success: 'var(--ant-color-success)',
  warning: 'var(--ant-color-warning)',
  error: 'var(--ant-color-error)',
  default: 'var(--ant-color-text-quaternary)',
};

type StatusCountProps = {
  label: ReactNode;
  value: ReactNode;
  tone?: StatusTone | (string & {});
  /** Makes the tile a button: it opens a page, or with active it toggles a quick filter. */
  onClick?: () => void;
  /** Quick filter: the tile is the filter that is on. Leave it out for a tile that opens a page. */
  active?: boolean;
  /** Extra context (the sub line of a KPI tile), shown in the tooltip after the full label. */
  hint?: string;
};

export default function StatusCount({ label, value, tone = 'default', onClick, active, hint }: StatusCountProps) {
  const color = tone in TONE ? TONE[tone as StatusTone] : tone;
  const tip = [typeof label === 'string' ? label : '', hint].filter(Boolean).join(' - ') || undefined;
  const onKeyDown = onClick
    ? (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }
    : undefined;
  return (
    <Card
      size="small"
      hoverable={!!onClick}
      className={`status-count${active ? ' is-active' : ''}`}
      style={{ '--status-color': color } as CSSProperties}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick && active !== undefined ? active : undefined}
    >
      <div className="status-count-top">
        <span className="status-count-label" title={tip}>
          {label}
        </span>
        <span className="status-count-value">{value}</span>
      </div>
      <span className="status-count-bar" aria-hidden="true" />
    </Card>
  );
}
