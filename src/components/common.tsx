// Small building blocks shared by every role's screens.
import { useState, type Key, type ReactNode } from 'react';
import { Button, Empty, Flex, Grid, Table, Tag, Tooltip } from 'antd';
import type { TableProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ArrowLeftOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router';
import DsStatusTag from '../design/base/components/StatusTag';
import ClampText from '../design/base/components/ClampText';
import DsFieldLabel from '../design/base/components/FieldLabel';
import { statusMap } from '../data/constants';
import type { Phase, Product, StatusKey } from '../data/types';
import { decodeSerial, prettySerial } from '../lib/serial';
import { daysSince } from '../lib/format';
import { useUi } from '../store/UiContext';

/** Page title row: title and context top left, the one page action top right (UX1), way back above (B2). */
export function PageHeader({ title, desc, extra, back, eyebrow }: {
  title: ReactNode; desc?: ReactNode; extra?: ReactNode; back?: { label: string; to: string }; eyebrow?: ReactNode;
}) {
  const nav = useNavigate();
  return (
    <div className="page-header">
      {back ? (
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => nav(back.to)} className="page-back">{back.label}</Button>
      ) : null}
      <Flex justify="space-between" align="flex-start" gap={16} wrap>
        <div style={{ minWidth: 0, flex: '1 1 420px' }}>
          {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
          <h2 className="section-title">{title}</h2>
          {desc ? <p className="section-desc">{desc}</p> : null}
        </div>
        {extra ? <Flex gap={8} wrap align="center">{extra}</Flex> : null}
      </Flex>
    </div>
  );
}

/** RMA status pill; partners see the shorter B2B wording. */
export function RmaStatus({ status, b2b = false }: { status: StatusKey; b2b?: boolean }) {
  return <span className="status-pill"><DsStatusTag status={status} map={statusMap(b2b)} /></span>;
}

/** Serial in a mono face; hovering shows the manufacture date decoded from it (row 43). */
export function SerialText({ serial, hover = true }: { serial: string; hover?: boolean }) {
  const d = decodeSerial(serial);
  const text = <span className="mono">{prettySerial(serial)}</span>;
  if (!hover) return text;
  const tip = d?.tba ? 'Serial unknown (TBA)' : d?.valid ? `${d.label} - product ID ${d.pid}` : 'Not in the inMusic serial format';
  return <Tooltip title={tip}><span className="serial-hover">{text}</span></Tooltip>;
}

/** Days in the system with a heat bar, 30 days = full (row 44). */
export function DaysHeat({ from, closed = false }: { from?: string | null; closed?: boolean }) {
  if (closed) return <span className="muted small">closed</span>;
  const d = daysSince(from);
  const pct = Math.min(1, d / 30);
  const tone = d >= 21 ? 'error' : d >= 10 ? 'warning' : 'success';
  return (
    <Tooltip title={`${d} day${d === 1 ? '' : 's'} in the system (30 days = full bar)`}>
      <span className="days-heat">
        <span className="days-heat-track"><span className={`days-heat-fill tone-${tone}`} style={{ width: `${Math.max(6, pct * 100)}%` }} /></span>
        <span className="days-heat-num">{d}d</span>
      </span>
    </Tooltip>
  );
}

/** Label / value pairs in a responsive grid. */
/**
 * Label / value list. `clamp` keeps every text value on one line, ending in "..." with the full text on hover: use it
 * in cards that share a row, so a long value never makes one card taller than the rest (UX20).
 */
export function Kv({ rows, columns = 2, clamp }: { rows: [ReactNode, ReactNode][]; columns?: 1 | 2 | 3; clamp?: boolean }) {
  return (
    <dl className={`kv kv-${columns}`}>
      {rows.map(([k, v], i) => (
        <div className="kv-row" key={i}>
          <dt>{k}</dt>
          <dd>{v === null || v === undefined || v === '' ? '-' : clamp && (typeof v === 'string' || typeof v === 'number') ? <ClampText>{v}</ClampText> : v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Product image stand-in: brand initials on a tinted tile. */
export function ProductThumb({ product, size = 40 }: { product?: Product | null; size?: number }) {
  const ini = (product?.short || product?.name || '?').replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span className="product-thumb" style={{ width: size, height: size, fontSize: size * 0.34 }} aria-hidden="true">{ini}</span>;
}

export function ProductCell({ product, sub }: { product?: Product | null; sub?: ReactNode }) {
  return (
    <Flex gap={10} align="center" style={{ minWidth: 0 }}>
      <ProductThumb product={product} size={34} />
      <div style={{ minWidth: 0, lineHeight: 1.25 }}>
        <ClampText strong>{product?.name || '-'}</ClampText>
        <ClampText className="muted small">{sub ?? product?.brand}</ClampText>
      </div>
    </Flex>
  );
}

/** "Phase 2" or "Future" pill. MVP shows nothing. */
export function PhasePill({ phase }: { phase: Phase }) {
  if (phase === 'MVP') return null;
  return <Tag className={`phase-pill phase-${phase === 'Future' ? 'future' : 'p2'}`}>{phase === 'Future' ? 'Future' : 'Phase 2'}</Tag>;
}

/** Renders children only when the header switch includes that phase. */
export function InScope({ phase, children, fallback = null }: { phase: Phase; children: ReactNode; fallback?: ReactNode }) {
  const { inScope } = useUi();
  return <>{inScope(phase) ? children : fallback}</>;
}

/**
 * A Future-phase feature shown as a preview: only with "MVP + Phase 2" on, always marked, never clickable (B1: a
 * disabled control says why). The content is a static picture of the idea.
 */
export function FuturePreview({ title, children, row }: { title: string; children?: ReactNode; row?: number }) {
  const { scope } = useUi();
  if (scope !== 'p2') return null;
  return (
    <div className="future-preview" data-wbs-row={row}>
      <Flex align="center" gap={8} wrap className="future-preview-head">
        <PhasePill phase="Future" />
        <b>{title}</b>
        <span className="muted small"><LockOutlined /> Preview of a later phase - not part of this delivery</span>
      </Flex>
      {children ? <div className="future-preview-body">{children}</div> : null}
    </div>
  );
}

/** Empty state that says why and carries the next action (B7, B11). */
export function EmptyState({ text, action }: { text: ReactNode; action?: ReactNode }) {
  return (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span className="muted">{text}</span>}>
      {action}
    </Empty>
  );
}

/** Error text at the field (B10). */
export function FieldError({ show, text }: { show: boolean; text?: string | null }) {
  if (!show || !text) return null;
  return <div className="field-error" role="alert">{text}</div>;
}

/** A field label; required ones are marked, optional ones say so (B11). */
/** Field head (UX21): label, required or optional mark and a one-line description above the input. The base component. */
export const FieldLabel = DsFieldLabel;

/** On a phone a table keeps only the named columns (UX17); the others appear from the `md` breakpoint up. */
export function phoneColumns<T>(cols: ColumnsType<T>, keep: string[]): ColumnsType<T> {
  return cols.map((c) => {
    const k = String((c as { key?: Key }).key ?? (c as { dataIndex?: unknown }).dataIndex ?? '');
    if (keep.includes(k) || c.responsive) return c;
    return { ...c, responsive: ['md'] };
  });
}

/**
 * antd Table that, on a phone, turns into stacked rows (UX17): the first `keep` column is the row's head, the other
 * `keep` columns are labelled lines under it, the whole row is tappable when the table has `onRow` clicks. On larger
 * screens it is the normal table with every column.
 */
export function PhoneTable<T extends object>({ keep, columns, ...rest }: TableProps<T> & { keep: string[] }) {
  const phone = Grid.useBreakpoint().md === false;
  if (!phone || !columns) return <Table<T> {...rest} columns={columns ? phoneColumns(columns, keep) : columns} />;
  return <PhoneRows<T> keep={keep} columns={columns} {...rest} />;
}

type AnyCol<T> = ColumnsType<T>[number] & { dataIndex?: string | number | (string | number)[]; render?: (v: unknown, r: T, i: number) => ReactNode };

function PhoneRows<T extends object>({ keep, columns, dataSource, rowKey, onRow, pagination, locale }: TableProps<T> & { keep: string[]; columns: ColumnsType<T> }) {
  const pageSize = pagination && typeof pagination === 'object' && pagination.pageSize ? pagination.pageSize : 10;
  const [shown, setShown] = useState(pageSize);
  const keyOf = (c: ColumnsType<T>[number]) => String((c as { key?: Key }).key ?? (c as { dataIndex?: unknown }).dataIndex ?? '');
  const cols = keep.map((k) => columns.find((c) => keyOf(c) === k)).filter((c): c is ColumnsType<T>[number] => !!c) as AnyCol<T>[];
  const rows = [...(dataSource || [])];
  if (!rows.length) return <div className="phone-rows">{locale?.emptyText ? <>{locale.emptyText as ReactNode}</> : <EmptyState text="Nothing here yet" />}</div>;
  const cell = (c: AnyCol<T>, r: T, i: number): ReactNode => {
    const di = c.dataIndex as unknown;
    const path: (string | number)[] = di === undefined || di === null ? [] : Array.isArray(di) ? (di as (string | number)[]) : [di as string | number];
    let v: unknown = path.length ? r : undefined;
    for (const k of path) v = (v as Record<string | number, unknown> | undefined)?.[k];
    const out = c.render ? c.render(v, r, i) : v;
    // A render may return { children, props } (cell spans); a phone row only needs the children.
    if (out && typeof out === 'object' && 'children' in (out as object) && 'props' in (out as object)) return (out as { children: ReactNode }).children;
    return out as ReactNode;
  };
  const keyFor = (r: T, i: number) => (typeof rowKey === 'function' ? String(rowKey(r)) : rowKey ? String((r as Record<string, unknown>)[rowKey as string]) : String(i));
  return (
    <div className="phone-rows">
      {rows.slice(0, shown).map((r, i) => {
        const click = onRow?.(r, i)?.onClick;
        return (
          <div key={keyFor(r, i)} className={`phone-row${click ? ' is-clickable' : ''}`} role={click ? 'button' : undefined} tabIndex={click ? 0 : undefined}
            onClick={click ? (e) => click(e as never) : undefined}
            onKeyDown={click ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); click(e as never); } } : undefined}>
            {cols.map((c, ci) => (ci === 0
              ? <div key={ci} className="phone-row-head">{cell(c, r, i)}</div>
              : (
                <div key={ci} className="phone-row-line">
                  <span className="phone-row-label">{typeof c.title === 'function' ? null : (c.title as ReactNode)}</span>
                  <span className="phone-row-value">{cell(c, r, i)}</span>
                </div>
              )))}
          </div>
        );
      })}
      {rows.length > shown ? <Button block onClick={() => setShown((n) => n + pageSize)}>Show more ({rows.length - shown} left)</Button> : null}
    </div>
  );
}
