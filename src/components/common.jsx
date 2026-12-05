// Small shared building blocks used across every role's screens.
import { useEffect, useState } from 'react';
import { Tag, Tooltip, Space, Empty, Typography, Row, Col } from 'antd';
import {
  FilePdfOutlined, FileExcelOutlined, FileZipOutlined, PlayCircleOutlined, FileTextOutlined,
  DownloadOutlined, PictureOutlined, LockOutlined, ExclamationCircleFilled,
} from '@ant-design/icons';
import { STATUS, WBS, PHASE_CLASS, PHASE_LABEL } from '../data/constants.js';
import { decodeSerial, prettySerial } from '../lib/serial.js';
import { daysSince } from '../lib/format.js';
import { useUi } from './UiContext.jsx';
import { G } from '../theme.js';

/**
 * Status pill with Geniusee token colors. b2b=true uses the B2B wording from the scope.
 * A status pill never wraps (references/ux-layout.md UX5): the style gives tags a fixed height, so a
 * wrapped label would spill out of the pill. It stays on one line; in a spot too tight for it, the
 * label ends in an ellipsis and the full text shows as a tooltip.
 */
export function StatusTag({ status, b2b = false, style }) {
  const s = STATUS[status] || { label: status, bg: 'var(--ant-color-fill-tertiary)', fg: G.ink };
  const label = b2b && s.b2b ? s.b2b : s.label;
  return (
    <Tag title={typeof label === 'string' ? label : undefined}
      style={{ background: s.bg, color: s.fg, border: 'none', marginInlineEnd: 0, fontWeight: 700, whiteSpace: 'nowrap', maxWidth: '100%', ...style }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </Tag>
  );
}

/** Reasons or warnings as short text lines with an icon. A sentence is not a tag: pills never wrap. */
export function ReasonList({ items = [], style }) {
  return (
    <ul className="reason-list" style={style}>
      {items.map((x) => <li key={x}><ExclamationCircleFilled aria-hidden="true" /><span>{x}</span></li>)}
    </ul>
  );
}

/** Phase label (MVP, Phase 2, Not estimated ...): one pill, no outer chip. */
export function PhaseTag({ phase, style }) {
  return <span className={`ph ${PHASE_CLASS[phase] || 'ph-mvp'}`} style={{ display: 'inline-block', verticalAlign: 'middle', ...style }}>{PHASE_LABEL[phase] || phase}</span>;
}

/** WBS story chips. keys = keys of WBS in constants.js. Hidden when the viewer turns annotations off. */
export function WbsChips({ keys = [], style }) {
  const { showWbs } = useUi();
  if (!showWbs || !keys.length) return null;
  return (
    <div className="wbs-strip" style={style}>
      <span className="muted small" style={{ fontWeight: 700 }}>WBS:</span>
      {keys.map((k) => {
        const w = WBS[k];
        if (!w) return null;
        return (
          <Tooltip key={k} title={`Epic: ${w.epic}`}>
            <span className="wbs-chip">
              {w.story}
              <span className={`ph ${PHASE_CLASS[w.phase]}`}>{PHASE_LABEL[w.phase]}</span>
            </span>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** Estimate notes (WBS coverage, open scope questions): shown only when the Demo menu turns WBS notes on (ux-behaviour B9). */
export function WbsOnly({ children }) {
  const { showWbs } = useUi();
  return showWbs ? children : null;
}

/** Page title block with optional WBS chips and right-side actions. */
export function PageHeader({ title, desc, wbs, extra, eyebrow }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', marginBottom: 18, flexWrap: 'wrap' }}>
      <div style={{ minWidth: 0, flex: '1 1 420px' }}>
        {eyebrow ? <div className="eyebrow" style={{ color: G.accentPressed, marginBottom: 4 }}>{eyebrow}</div> : null}
        <h2 className="section-title">{title}</h2>
        {desc ? <p className="section-desc">{desc}</p> : null}
        <WbsChips keys={wbs} />
      </div>
      {extra ? <Space wrap>{extra}</Space> : null}
    </div>
  );
}

/** Days-in-system heat bar; 30 days is the max per the scope ("Heat Map Based on received date"). */
export function HeatDays({ from, days: d }) {
  const days = d != null ? d : daysSince(from);
  const pct = Math.min(100, (days / 30) * 100);
  const color = days <= 10 ? G.pos : days <= 20 ? G.warn : G.neg;
  return (
    <Tooltip title={`${days} day(s) in the system (scale max 30)`}>
      <span className="heat">
        <span className="heat-track"><span className="heat-fill" style={{ width: `${Math.max(6, pct)}%`, background: color, display: 'block' }} /></span>
        <span className="heat-num" style={{ color: days > 20 ? G.negPressed : G.ink }}>{days}d</span>
      </span>
    </Tooltip>
  );
}

/** Serial number with the hover build date (agents and technicians). */
export function SerialText({ serial, hover = true }) {
  const d = decodeSerial(serial);
  const text = <span className="mono">{prettySerial(serial)}</span>;
  if (!hover || !d) return text;
  if (d.tba) return <Tag style={{ marginInlineEnd: 0, background: G.warnMuted, color: G.warnPressed, border: "none" }}>TBA</Tag>;
  if (!d.valid) return <Tooltip title="Not in the inMusic serial format - excluded from automation rules">{text}</Tooltip>;
  return (
    <Tooltip title={<div><b>{d.label}</b><div className="small">Prefix {d.parts.prefix} · product ID {d.parts.pid} · unit {d.parts.unit}</div></div>}>
      <span style={{ borderBottom: `1px dashed ${G.accent}`, cursor: 'help' }}>{text}</span>
    </Tooltip>
  );
}

const CAT_GLYPH = {
  'DJ Player': 'DJ', 'MIDI Controller': 'MC', 'MIDI Controller w/ Sound Card': 'MC', Turntable: 'TT', 'Audio Interface': 'AI',
  Keyboard: 'KB', 'Powered Speaker': 'SP', Theremin: 'TH', Synthesiser: 'SY', Lighting: 'LX',
};

/** Product image placeholder (generated, no photos in the prototype). */
export function ProductThumb({ product, size = 44 }) {
  if (!product) return null;
  const glyph = CAT_GLYPH[product.category] || 'IM';
  return (
    <span className="product-thumb" style={{ width: size, height: size, borderRadius: size * 0.28, fontSize: size * 0.32 }} aria-hidden="true">
      {glyph}
    </span>
  );
}

export function ProductCell({ product, sub }) {
  if (!product) return '-';
  return (
    <Space size={10}>
      <ProductThumb product={product} size={34} />
      <div style={{ lineHeight: 1.25 }}>
        <div style={{ fontWeight: 700 }}>{product.name}</div>
        <div className="muted small">{sub || product.brand}</div>
      </div>
    </Space>
  );
}

const FILE_ICON = (name = '', kind) => {
  if (kind === 'video') return <PlayCircleOutlined />;
  if (/\.pdf$/i.test(name)) return <FilePdfOutlined />;
  if (/\.xlsx?$/i.test(name)) return <FileExcelOutlined />;
  if (/\.zip$/i.test(name)) return <FileZipOutlined />;
  if (/\.(jpe?g|png)$/i.test(name)) return <PictureOutlined />;
  return <FileTextOutlined />;
};

/** List of downloadable files. onOpen(file) is called on click (the prototype shows a toast). */
export function FileList({ files = [], onOpen, locked, emptyText = 'No files' }) {
  if (!files.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />;
  return (
    <div>
      {files.map((f) => (
        <div className="file-row" key={f.name}>
          <span className="icon-chip icon-chip-sm">
            {locked ? <LockOutlined /> : FILE_ICON(f.name, f.kind)}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</div>
            <div className="muted small">{[f.type, f.size, f.duration && `Video · ${f.duration}`].filter(Boolean).join(' · ')}</div>
          </div>
          {!locked && (
            <Typography.Link onClick={() => onOpen && onOpen(f)} style={{ fontWeight: 700 }}>
              {f.kind === 'video' ? <><PlayCircleOutlined /> Play</> : <><DownloadOutlined /> Download</>}
            </Typography.Link>
          )}
        </div>
      ))}
    </div>
  );
}

/** Placeholder thumbnails for uploaded photos / videos. */
export function MediaStrip({ items = [], emptyText = 'No media uploaded' }) {
  if (!items.length) return <span className="muted small">{emptyText}</span>;
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      {items.map((m, i) => (
        <Tooltip key={`${m}-${i}`} title={m}>
          <div className="media-tile">
            {/\.(mp4|mov)$/i.test(m) ? <PlayCircleOutlined /> : <PictureOutlined />}
            <span style={{ fontSize: 9.5, color: G.ink2, maxWidth: 84, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{m}</span>
          </div>
        </Tooltip>
      ))}
    </div>
  );
}

/** Re-renders every second (repair clock). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Total repair seconds including the running clock. */
export function repairSecondsNow(rma, now = Date.now()) {
  const running = rma.repairStartedAt ? Math.floor((now - new Date(rma.repairStartedAt).getTime()) / 1000) : 0;
  return (rma.repairSeconds || 0) + Math.max(0, running);
}

export function Kv({ rows }) {
  return (
    <div className="kv">
      {rows.filter(Boolean).map(([k, v]) => (
        <FragmentRow key={k} k={k} v={v} />
      ))}
    </div>
  );
}
function FragmentRow({ k, v }) {
  return (<><div className="k">{k}</div><div>{v ?? '-'}</div></>);
}

/**
 * One record's key / value fields in two columns from xl up, one column below (a 2-column grid of
 * the same entity's fields inside one card). rows: the same [label, value] pairs Kv takes.
 */
export function KvColumns({ rows }) {
  const list = rows.filter(Boolean);
  const half = Math.ceil(list.length / 2);
  return (
    <Row gutter={[24, 8]}>
      <Col xs={24} xl={12}><Kv rows={list.slice(0, half)} /></Col>
      <Col xs={24} xl={12}><Kv rows={list.slice(half)} /></Col>
    </Row>
  );
}
