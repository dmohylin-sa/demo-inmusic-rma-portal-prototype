import type { CSSProperties, ReactNode } from 'react';
import { Empty, Tooltip } from 'antd';

// Horizontal bar list for one measure split by a category (UX3, UX6): one colour, the value at the bar's tip,
// a tooltip per bar; on a phone the label sits above its bar. colorFor only when colour carries a status or a
// series named in a legend. Styles restyle .bar-list-bar (ends, outline).

export type BarDatum = { label: string; value: number; display?: ReactNode; hint?: ReactNode };

type BarListProps = {
  data: BarDatum[];
  color?: string;
  colorFor?: (d: BarDatum, i: number) => string;
  format?: (v: number) => ReactNode;
  /** Label column width in px on wider screens. */
  labelWidth?: number;
  /** Chart title, for the screen-reader summary. */
  title?: string;
  emptyText?: ReactNode;
};

export default function BarList({ data, color = 'var(--ds-cat-1)', colorFor, format = (v) => v, labelWidth = 200, title, emptyText = 'No data' }: BarListProps) {
  if (!data.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />;
  const max = Math.max(1, ...data.map((d) => d.value));
  const shown = (d: BarDatum) => d.display ?? format(d.value);
  const summary = data.map((d) => `${d.label} ${typeof shown(d) === 'object' ? d.value : shown(d)}`).join(', ');
  return (
    <div className="bar-list" role="img" aria-label={title ? `${title}: ${summary}` : summary} style={{ '--bar-label-w': `${labelWidth}px` } as CSSProperties}>
      {data.map((d, i) => (
        <Tooltip key={d.label} title={<span><b>{d.label}</b>: {shown(d)}{d.hint ? <div>{d.hint}</div> : null}</span>}>
          <div className="bar-list-row">
            <span className="bar-list-label">{d.label}</span>
            <span className="bar-list-plot">
              <span className="bar-list-bar" style={{ width: `${Math.max(1.5, (d.value / max) * 82)}%`, background: colorFor ? colorFor(d, i) : color }} />
              <span className="bar-list-value">{shown(d)}</span>
            </span>
          </div>
        </Tooltip>
      ))}
    </div>
  );
}
