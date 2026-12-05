import type { ReactNode } from 'react';
import { Card, Typography } from 'antd';

type MetricCardProps = {
  label: ReactNode;
  value: ReactNode;
  /** One line under the value. A longer note ends in "..." and shows in full on hover (UX18). */
  sub?: ReactNode;
  icon?: ReactNode;
  /** 'primary' colours the value and icon chip with the theme primary; 'neutral' uses the heading ink. */
  tone?: 'primary' | 'neutral';
};

// Compact KPI tile: label, big value, optional sub line and icon chip. Tiles in one row keep one height (UX18): the
// label and the sub line stay on one line each and end in "..." when they do not fit, and the tile fills its column.
// Colours come from styles.css (theme CSS variables), so it follows a rebrand and dark mode.
export default function MetricCard({ label, value, sub, icon, tone = 'neutral' }: MetricCardProps) {
  return (
    <Card className={`metric-card tone-${tone}`}>
      <div className="metric-row">
        <div style={{ minWidth: 0, flex: 1 }}>
          <Typography.Text className="metric-label" ellipsis={{ tooltip: label }}>{label}</Typography.Text>
          <div className="metric-value">{value}</div>
          {sub ? <Typography.Text className="metric-sub" ellipsis={{ tooltip: sub }}>{sub}</Typography.Text> : null}
        </div>
        {icon ? (
          <span className="metric-chip" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
