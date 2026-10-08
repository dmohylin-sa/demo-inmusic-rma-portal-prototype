import { Card, theme } from 'antd';

// Compact dashboard metric tile (antd-modern-style-demo). tone: 'primary' | 'neutral' | 'warn' | 'neg' | 'pos'.
const TONES = {
  warn: { fg: '#EA580C', bg: '#FED7AA' },
  neg: { fg: '#B91C1C', bg: '#FECACA' },
  pos: { fg: '#065F46', bg: '#A7F3D0' },
};

export default function MetricCard({ label, value, sub, icon, tone = 'neutral', onClick }) {
  const { token } = theme.useToken();
  const t = TONES[tone];
  const accent = t ? t.fg : tone === 'primary' ? token.colorPrimary : token.colorTextHeading;
  const chipBg = t ? t.bg : tone === 'primary' ? '#D6D6FF' : '#F0F0FA';
  return (
    <Card hoverable={!!onClick} onClick={onClick} styles={{ body: { padding: 18 } }} style={{ height: '100%' }}>
      <div className="metric-row">
        <div style={{ minWidth: 0 }}>
          <div className="metric-label">{label}</div>
          <div className="metric-value" style={{ color: accent }}>{value}</div>
          {sub ? <div className="metric-sub">{sub}</div> : null}
        </div>
        {icon ? <span className="metric-chip" style={{ color: accent, background: chipBg }}>{icon}</span> : null}
      </div>
    </Card>
  );
}
