import { Card } from 'antd';

// Dashboard KPI tile on the design layer's .metric-card hooks (base styles + the active style).
// tone: 'primary' | 'neutral' come from the design layer; 'warn' | 'neg' | 'pos' are app tones
// (styles.css). onClick makes it a clickable card (the style's hover lift).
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
