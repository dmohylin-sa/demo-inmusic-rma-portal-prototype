import type { ReactNode } from 'react';
import { Card } from 'antd';

type MetricCardProps = {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  /** 'primary' colours the value and icon chip with the theme primary; 'neutral' uses the heading ink. */
  tone?: 'primary' | 'neutral';
};

// Compact KPI tile: label, big value, optional sub line and icon chip.
// Colours come from styles.css (theme CSS variables), so it follows a rebrand and dark mode.
export default function MetricCard({ label, value, sub, icon, tone = 'neutral' }: MetricCardProps) {
  return (
    <Card className={`metric-card tone-${tone}`}>
      <div className="metric-row">
        <div style={{ minWidth: 0 }}>
          <div className="metric-label">{label}</div>
          <div className="metric-value">{value}</div>
          {sub ? <div className="metric-sub">{sub}</div> : null}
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
