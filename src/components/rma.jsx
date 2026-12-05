// RMA building blocks shared by the retailer, CX, goods-in, technician and admin views.
import { useEffect, useState } from 'react';
import { Modal, Button, Timeline, Input, Segmented, Table, Tag, Empty, App as AntdApp, Tooltip, Grid, Dropdown } from 'antd';
import { PrinterOutlined, LockOutlined, GlobalOutlined, SendOutlined, ApiOutlined, MailOutlined, AlertOutlined, EditOutlined, CheckCircleOutlined, PlusCircleOutlined, StarFilled, StarOutlined, SnippetsOutlined } from '@ant-design/icons';
import QRCode from 'qrcode';
import { useStore } from '../store/StoreContext.jsx';
import { code39Bars } from '../lib/barcode.js';
import { fmtDate, fmtDateTime, fmtAgo, initials } from '../lib/format.js';
import { prettySerial } from '../lib/serial.js';
import { StatusTag, HeatDays, ProductCell, SerialText } from './common.jsx';
import { STAGES, stageIndex, S } from '../data/constants.js';
import StageRail from '../design/base/components/StageRail';
import { G } from '../theme.js';

export function Barcode({ value, height = 54 }) {
  const { bars, width } = code39Bars(value);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label={`Barcode ${value}`}>
      <rect width={width} height={height} fill="#fff" />
      {bars.map((b, i) => <rect key={i} x={b.x} y={0} width={b.w} height={height} fill="#161626" />)}
    </svg>
  );
}

export function QrImg({ value, size = 120 }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#161626', light: '#FFFFFF' } }).then((u) => alive && setSrc(u)).catch(() => {});
    return () => { alive = false; };
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code ${value}`} /> : <div style={{ width: size, height: size, background: 'var(--ant-color-fill-tertiary)' }} />;
}

/** RMA paperwork (PDF mock-up) or courier label. kind: 'rma' | 'label'. */
export function RmaDocumentModal({ rma, open, onClose, kind = 'rma' }) {
  const { centreById, productById, accountById } = useStore();
  if (!rma) return null;
  const centre = centreById(rma.serviceCentreId);
  const product = productById(rma.productId);
  const acc = accountById(rma.accountId);
  const print = () => {
    const el = document.getElementById('rma-doc-print');
    if (!el) return;
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) return;
    // The print window gets the app's own fonts (the bundled @font-face rules and the design font stacks),
    // so the paper copy never falls back to a font installed on this computer.
    const fontFaces = [...document.styleSheets]
      .flatMap((sheet) => { try { return [...sheet.cssRules]; } catch { return []; } })
      .filter((rule) => rule instanceof CSSFontFaceRule)
      .map((rule) => rule.cssText)
      .join('');
    const rootVars = getComputedStyle(document.documentElement);
    const bodyFont = rootVars.getPropertyValue('--ds-font-body').trim() || 'Helvetica, Arial, sans-serif';
    const monoFont = rootVars.getPropertyValue('--ds-font-mono').trim() || 'ui-monospace, Menlo, Consolas, monospace';
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${rma.rmaNo}</title><style>${fontFaces}:root{--ant-color-text-heading:#27273D;--ant-color-text-tertiary:#7E7EA6;--ant-color-link:#4C3EFE;--ant-color-fill-tertiary:#F0F0FA;--ant-color-bg-container:#FFFFFF;--ant-color-border-secondary:#DFDEF4} body{font-family:${bodyFont};color:#27273D;margin:24px} td{padding:4px 8px;vertical-align:top} .k{color:#7E7EA6;font-weight:700;font-size:12px;width:160px} .muted{color:#7E7EA6} .small{font-size:12.5px} .panel{background:#F0F0FA;border-radius:8px;padding:12px 14px} .mono{font-family:${monoFont}}</style></head><body>${el.innerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 300);
  };
  return (
    <Modal open={open} onCancel={onClose} width={760} title={kind === 'rma' ? `RMA document - ${rma.rmaNo}` : `Return label - ${rma.rmaNo}`}
      footer={[<span key="n" className="muted small" style={{ marginRight: 'auto', float: 'left', paddingTop: 8 }}>Generated automatically on approval (WBS: Document & Notification Sync)</span>,
        <Button key="p" icon={<PrinterOutlined />} onClick={print}>Print / Save as PDF</Button>, <Button key="c" type="primary" onClick={onClose}>Close</Button>]}>
      <div id="rma-doc-print">
        {kind === 'rma' ? (
          <div className="doc-sheet">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: 20 }}>inMusic Service - Return Authorisation</div>
                <div className="muted small">Concept prototype · sample document</div>
                <div style={{ fontSize: 30, fontWeight: 900, marginTop: 10, color: G.accentPressed }}>{rma.rmaNo}</div>
                <div className="small">Ticket #{rma.ticketNo} · Raised {fmtDate(rma.createdAt)}</div>
              </div>
              <QrImg value={`${rma.rmaNo}|${rma.serial}`} size={112} />
            </div>
            <div style={{ margin: '14px 0 6px' }}><Barcode value={rma.rmaNo} /></div>
            <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse', marginTop: 8 }}>
              <tbody>
                {[
                  ['Ship to', `${centre?.name}\n${centre?.address}`],
                  ['Account', `${rma.accountName}${rma.storeLocation && rma.storeLocation !== '-' ? ` - ${rma.storeLocation}` : ''}`],
                  ['Customer ref', rma.customerRef || '-'],
                  ['Product', `${product?.brand} ${product?.name}`],
                  ['Serial', prettySerial(rma.serial)],
                  ['Fault', rma.faultDescription],
                  ['Condition', `${rma.condition}${rma.conditionComment ? ` - ${rma.conditionComment}` : ''}`],
                  ['Accessories sent', (rma.accessories || []).join(', ') || '-'],
                  ['Work order', rma.workOrder],
                ].map(([k, v]) => (
                  <tr key={k} style={{ borderTop: '1px solid var(--ant-color-fill-tertiary)' }}><td className="k" style={{ color: G.ink3, fontWeight: 700, fontSize: 12, width: 150, padding: '6px 8px' }}>{k}</td><td style={{ whiteSpace: 'pre-line', padding: '6px 8px' }}>{v}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="panel small" style={{ marginTop: 14 }}>
              Pack the unit securely with this sheet inside the box. Write <b>{rma.rmaNo}</b> on the outside of the parcel.
              Units without an RMA number may be refused at goods-in.
            </div>
          </div>
        ) : (
          <div className="doc-sheet" style={{ maxWidth: 420, margin: '0 auto', border: '2px solid var(--ant-color-text-heading)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900 }}><span>{centre?.courier} · RETURN</span><span>PREPAID</span></div>
            <div className="small" style={{ marginTop: 10 }}><b>FROM</b><br />{rma.accountName}<br />{rma.returnAddress}</div>
            <div style={{ marginTop: 10, fontSize: 15 }}><b>TO</b><br />{centre?.name}<br />{centre?.address}</div>
            <div style={{ margin: '14px 0 4px' }}><Barcode value={rma.consignmentNo || rma.rmaNo} height={70} /></div>
            <div className="mono" style={{ textAlign: 'center' }}>{rma.consignmentNo || 'Consignment pending'}</div>
            <div className="small muted" style={{ marginTop: 8 }}>Ref {rma.rmaNo} · {acc?.labelEligible ? 'inMusic-paid collection' : 'Customer ships at own cost'}</div>
          </div>
        )}
      </div>
    </Modal>
  );
}

const ACT_ICON = {
  status: <CheckCircleOutlined />, freshdesk: <ApiOutlined />, email: <MailOutlined />, alert: <AlertOutlined />,
  edit: <EditOutlined />, note: <SendOutlined />, created: <PlusCircleOutlined />, system: <ApiOutlined />,
};
const ACT_COLOR = { alert: G.neg, freshdesk: G.ink3, email: G.accent, status: G.accentPressed, created: G.pink, note: G.accent, edit: G.ink3, system: G.ink3 };

/** Activity timeline. audience 'public' hides internal entries (retailer view). */
export function ActivityFeed({ rma, audience = 'internal', max }) {
  let items = [...(rma.activity || [])].sort((a, b) => (a.at < b.at ? 1 : -1));
  if (audience === 'public') items = items.filter((a) => a.visibility !== 'internal');
  if (max) items = items.slice(0, max);
  if (!items.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No activity yet" />;
  return (
    <Timeline
      items={items.map((a) => ({
        key: a.id,
        icon: <span style={{ color: ACT_COLOR[a.type] || G.accent, fontSize: 14 }}>{ACT_ICON[a.type] || <CheckCircleOutlined />}</span>,
        content: (
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>{a.text}</div>
            <div className="muted small">
              {a.who} · {fmtDateTime(a.at)}
              {a.visibility === 'internal' && audience !== 'public' ? <Tag style={{ marginLeft: 8, background: 'var(--ant-color-fill-tertiary)', color: G.ink2, border: 'none' }}><LockOutlined /> internal</Tag> : null}
            </div>
          </div>
        ),
      }))}
    />
  );
}

/**
 * Conversation on an RMA, synced to the Freshdesk ticket.
 * mode: 'retailer' (public thread + Contact Support) | 'staff' (internal + public)
 */
// Replies CX sends again and again: one click fills the note (ux-behaviour B8). The count is how often
// colleagues used each one this month, so the usual choice stands out (B13). Fictional figures.
const NOTE_TEMPLATES = [
  { key: 'received', label: 'Unit received, being checked', used: 41, text: (ref) => `We have received ${ref} at our service centre. A technician will check it shortly and we will update you here.` },
  { key: 'pop', label: 'Proof of purchase needed', used: 23, text: (ref) => `To continue with ${ref} we need the proof of purchase (invoice or receipt, PDF or photo). Please reply here with it attached.` },
  { key: 'acc', label: 'Accessories missing', used: 12, text: (ref) => `${ref} arrived without some of the accessories listed on the request. Could you confirm whether they were sent, or send them quoting ${ref}?` },
  { key: 'done', label: 'Repair complete, shipping back', used: 37, text: (ref) => `Good news: ${ref} has been repaired and is on its way back to you. The tracking number follows by email.` },
].sort((a, b) => b.used - a.used);

export function NotesPanel({ rma, mode = 'staff', readOnly = false }) {
  const { addNote } = useStore();
  const { message } = AntdApp.useApp();
  // The two visibility options do not fit side by side on a phone: stack them there.
  const screens = Grid.useBreakpoint();
  const [text, setText] = useState('');
  const [vis, setVis] = useState(mode === 'retailer' ? 'public' : 'internal');
  const thread = (rma.notesThread || []).filter((n) => (mode === 'retailer' ? n.visibility === 'public' : true));
  const send = () => {
    if (!text.trim()) return;
    addNote(rma.id, text.trim(), mode === 'retailer' ? 'public' : vis);
    setText('');
    message.success(mode === 'retailer' ? 'Sent to the CX team - posted on Freshdesk ticket #' + rma.ticketNo : vis === 'internal' ? 'Internal note saved (not visible to the retailer)' : `Public note posted to Freshdesk #${rma.ticketNo} - customer emailed`);
  };
  return (
    <div>
      {thread.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
          {thread.map((n) => (
            <div key={n.id} style={{ display: 'flex', gap: 10 }}>
              <span className="avatar-initials" style={n.role === 'retailer' ? { background: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', color: G.ink } : undefined}>{initials(n.who)}</span>
              <div className="panel" style={{ flex: 1, background: n.visibility === 'internal' ? 'var(--ant-color-fill-tertiary)' : 'var(--ant-color-fill-tertiary)', border: n.visibility === 'internal' ? '1px dashed var(--ant-color-border)' : 'none' }}>
                <div className="small" style={{ fontWeight: 700 }}>
                  {n.who} <span className="muted">· {fmtAgo(n.at)}</span>
                  {n.visibility === 'internal' ? <Tag style={{ marginLeft: 8, border: 'none', background: 'var(--ant-color-fill-secondary)' }}><LockOutlined /> Internal</Tag> : <Tag style={{ marginLeft: 8, border: 'none', background: 'var(--ant-color-primary-bg)', color: G.accentPressed }}><GlobalOutlined /> Public · Freshdesk</Tag>}
                </div>
                <div style={{ marginTop: 4 }}>{n.text}</div>
              </div>
            </div>
          ))}
        </div>
      ) : <div className="muted small" style={{ marginBottom: 12 }}>No messages yet.</div>}
      {!readOnly && (
        <div>
          {mode !== 'retailer' && (
            <Segmented size="small" value={vis} onChange={setVis} style={{ marginBottom: 8 }} orientation={screens.sm === false ? 'vertical' : 'horizontal'}
              options={[{ value: 'internal', label: <span><LockOutlined /> Internal note (staff and 3P only)</span> }, { value: 'public', label: <span><GlobalOutlined /> Public note (emails customer)</span> }]} />
          )}
          <Input.TextArea rows={3} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={mode === 'retailer' ? 'Ask the CX team about this RMA...' : vis === 'internal' ? 'Private note for inMusic staff and service centres...' : 'Message the customer (posted on the Freshdesk ticket)...'} />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="muted small"><ApiOutlined /> Synced to Freshdesk ticket #{rma.ticketNo}</span>
            <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
              {mode !== 'retailer' ? (
                <Dropdown trigger={['click']} menu={{
                  items: NOTE_TEMPLATES.map((t, i) => ({ key: t.key, label: <span>{t.label} <span className="muted small">· used {t.used} times this month{i === 0 ? ' · most used' : ''}</span></span> })),
                  onClick: ({ key }) => { const t = NOTE_TEMPLATES.find((x) => x.key === key); setVis('public'); setText(t.text(rma.rmaNo || rma.reqNo)); },
                }}>
                  <Button icon={<SnippetsOutlined />}>Use a template</Button>
                </Dropdown>
              ) : null}
              <Button type="primary" icon={<SendOutlined />} onClick={send}>{mode === 'retailer' ? 'Contact Support' : 'Post note'}</Button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Star an RMA to come back to it: it shows in the Follow-up tab of the RMA list (ux-behaviour B2, B12). */
export function FollowButton({ rma }) {
  const { me, toggleFollow } = useStore();
  const { message } = AntdApp.useApp();
  const on = (rma.followBy || []).includes(me.id);
  const ref = rma.rmaNo || rma.reqNo;
  const list = me.role === 'retailer' ? 'My RMAs' : 'RMA lookup';
  const toggle = () => {
    const now = toggleFollow(rma.id);
    message.success(now ? `${ref} marked for follow-up - find it in ${list}, Follow-up tab` : `${ref} removed from your follow-ups`);
  };
  return (
    <Button icon={on ? <StarFilled style={{ color: 'var(--ant-color-warning)' }} /> : <StarOutlined />} aria-pressed={on} onClick={toggle}>
      {on ? 'Following up' : 'Follow up'}
    </Button>
  );
}

/** Progress rail for one RMA. */
export function RmaRail({ rma }) {
  const idx = stageIndex(rma.status);
  const stages = rma.status === S.DECLINED ? [STAGES[0], { key: 'dec', label: 'Declined' }] : STAGES;
  return <StageRail stages={stages} current={idx} error={rma.status === S.DECLINED} />;
}

/**
 * Standard RMA table. audience: 'b2b' | 'agent' | 'tech'. onOpen(rma) on row click.
 * preview: the dashboard version, key columns only (the full list is one click away).
 * It fits its card on a 1440 px screen (UX4): secondary columns show from 1600 px (xxl) up, and it
 * scrolls sideways only when it truly does not fit (phones).
 */
export function RmaTable({ rows, audience = 'agent', onOpen, pageSize = 8, extraColumns = [], size, preview = false }) {
  const { productById, centreById, userById, me } = useStore();
  const wide = preview ? false : ['xxl'];
  const cols = [
    {
      title: 'RMA', key: 'ref', width: 160, fixed: 'left',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 800, color: G.accentPressed, whiteSpace: 'nowrap' }}>
            {r.rmaNo || r.reqNo}
            {(r.followBy || []).includes(me?.id) ? <StarFilled aria-label="Marked for follow-up" title="Marked for follow-up" style={{ color: 'var(--ant-color-warning)', marginLeft: 6 }} /> : null}
          </div>
          <div className="muted small">{r.rmaNo ? r.reqNo : 'request'}</div>
        </div>
      ),
      sorter: (a, b) => (a.rmaNo || a.reqNo).localeCompare(b.rmaNo || b.reqNo),
    },
    { title: 'Product', key: 'product', width: 210, render: (_, r) => <ProductCell product={productById(r.productId)} /> },
    !preview && audience !== 'b2b' && { title: 'Account', key: 'acc', width: 180, render: (_, r) => <div><div style={{ fontWeight: 600 }}>{r.accountName}</div><div className="muted small">{r.storeLocation !== '-' ? r.storeLocation : r.customerName}</div></div> },
    !preview && audience === 'b2b' && { title: 'Customer ref', dataIndex: 'customerRef', key: 'cref', width: 130, render: (v) => <span className="small" style={{ whiteSpace: 'nowrap' }}>{v || '-'}</span> },
    wide && { title: 'Serial', key: 'serial', width: 170, responsive: wide, render: (_, r) => <SerialText serial={r.serial} hover={audience !== 'b2b'} /> },
    { title: 'Status', key: 'status', width: 280, render: (_, r) => <StatusTag status={r.status} b2b={audience === 'b2b'} /> },
    wide && audience !== 'tech' && { title: 'Service centre', key: 'centre', width: 170, responsive: wide, render: (_, r) => <span className="small">{centreById(r.serviceCentreId)?.name?.replace('inMusic ', '')}</span> },
    audience === 'tech' && { title: 'Location', dataIndex: 'location', key: 'loc', width: 100 },
    { title: 'Raised', key: 'created', width: 120, render: (_, r) => <span className="small" style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.createdAt)}</span>, sorter: (a, b) => (a.createdAt < b.createdAt ? -1 : 1), defaultSortOrder: 'descend' },
    {
      title: <Tooltip title="Days since the unit was received (or raised, if not yet received). 30 days = max.">Days</Tooltip>, key: 'days', width: 130,
      render: (_, r) => (r.status === S.COMPLETE || r.status === S.DECLINED ? <span className="muted small">closed</span> : <HeatDays from={r.dateReceived || r.createdAt} />),
    },
    wide && audience === 'agent' && { title: 'Technician', key: 'tech', width: 140, responsive: wide, render: (_, r) => <span className="small">{userById(r.techId)?.name || '-'}</span> },
    ...extraColumns,
  ].filter(Boolean);
  return (
    <Table
      className="clickable-rows"
      rowKey="id"
      size={size}
      columns={cols}
      dataSource={rows}
      pagination={rows.length > pageSize ? { pageSize, showSizeChanger: false } : false}
      onRow={(r) => ({ onClick: () => onOpen && onOpen(r) })}
      scroll={{ x: 'max-content' }}
    />
  );
}
