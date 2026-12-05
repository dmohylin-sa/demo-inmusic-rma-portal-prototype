import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Card } from 'antd';

// Status count (references/ux-layout.md UX5): label and number on top, the colour bar under both; never wraps.
// A small Card: keep the row on the page, not in a card. tone: processing | success | warning | error | default,
// or a CSS colour. With onClick and active it is a quick filter.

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
  /** Makes the tile a toggle button, for example a quick filter over the list. */
  onClick?: () => void;
  /** The tile is the filter that is on. */
  active?: boolean;
  /** Full label as a tooltip when the label is cut short. Defaults to the label when it is a string. */
  hint?: string;
};

export default function StatusCount({ label, value, tone = 'default', onClick, active = false, hint }: StatusCountProps) {
  const color = tone in TONE ? TONE[tone as StatusTone] : tone;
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
      aria-pressed={onClick ? active : undefined}
    >
      <div className="status-count-top">
        <span className="status-count-label" title={hint ?? (typeof label === 'string' ? label : undefined)}>
          {label}
        </span>
        <span className="status-count-value">{value}</span>
      </div>
      <span className="status-count-bar" aria-hidden="true" />
    </Card>
  );
}
