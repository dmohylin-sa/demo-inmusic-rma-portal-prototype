import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Card } from 'antd';

// Status count (references/ux-layout.md UX5): two tiers, so it never wraps.
//   top row:    label .......... number
//   bottom row: the colour bar, under both
// Put a row of them over a list as the quick view of its statuses; with onClick and active they
// work as quick filters. It renders a small Card, so every style restyles it like its cards: keep
// the row on the page, not inside another card.
// tone: 'processing' | 'success' | 'warning' | 'error' | 'default', or any CSS colour (use a var).
//
//   <Row gutter={[gap, gap]}>
//     <Col xs={12} lg={6}><StatusCount label="Pending approval" value={4} tone="warning" /></Col>
//     <Col xs={12} lg={6}><StatusCount label="Approved" value={31} tone="success" /></Col>
//   </Row>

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
