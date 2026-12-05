import { Card } from 'antd';

// KPI tile for a measure (time, money, rate) on the design layer's .metric-card hooks. Counts by status
// use StatusCount instead (UX5). tone: 'primary' | 'neutral' from the design layer, or 'neg' (styles.css)
// for the one alarming value in a row (UX6). onClick makes it a clickable card.
export default function MetricCard({ label, value, sub, icon, tone = 'neutral', onClick }) {
  return (
    <Card className={`metric-card tone-${tone}`} hoverable={!!onClick} onClick={onClick} style={{ height: '100%' }}>
      <div className="metric-row">
        <div style={{ minWidth: 0 }}>
          <div className="metric-label">{label}</div>
          <div className="metric-value">{value}</div>
          {sub ? <div className="metric-sub">{sub}</div> : null}
        </div>
        {icon ? <span className="metric-chip" aria-hidden="true">{icon}</span> : null}
      </div>
    </Card>
  );
}
