// RMA building blocks: the list table, follow-up star, notes, activity, progress rail and the paperwork.
import { useEffect, useState, type ReactNode } from 'react';
import { App, Button, Dropdown, Flex, Input, Modal, Segmented, Table, Tag, Timeline, Tooltip, Grid } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  StarFilled, StarOutlined, SendOutlined, LockOutlined, GlobalOutlined, SnippetsOutlined, PrinterOutlined, ApiOutlined,
} from '@ant-design/icons';
import QRCode from 'qrcode';
import StageRail from '../design/base/components/StageRail';
import { useStore } from '../store/StoreContext';
import type { Rma } from '../data/types';
import { STAGES, stageIndex, STATUS } from '../data/constants';
import { code39Bars } from '../lib/barcode';
import { fmtAgo, fmtDate, fmtDateTime, initials } from '../lib/format';
import { DaysHeat, ProductCell, RmaStatus, SerialText, EmptyState } from './common';

const ref = (r: Rma) => r.rmaNo || r.reqNo;

/** The RMA list (row 44). Same attributes on every row; secondary columns only on wide screens (UX4). */
export function RmaTable({ rows, audience = 'staff', onOpen, pageSize = 10, extraColumns = [], compact = false, emptyText = 'No RMAs match' }: {
  rows: Rma[]; audience?: 'staff' | 'partner' | 'tech'; onOpen?: (r: Rma) => void; pageSize?: number;
  extraColumns?: ColumnsType<Rma>; compact?: boolean; emptyText?: ReactNode;
}) {
  const { productById, centreById, userById, me } = useStore();
  const phone = Grid.useBreakpoint().md === false;
  const wide: ('xxl')[] | undefined = compact ? undefined : ['xxl'];
  type Col = ColumnsType<Rma>[number];
  const all: (Col | null)[] = [
    {
      title: 'RMA', key: 'ref', width: 170,
      render: (_, r) => (
        <div>
          <div className="rma-ref">
            {ref(r)}
            {me && r.followBy.includes(me.id) ? <StarFilled className="follow-star" aria-label="Marked for follow-up" /> : null}
          </div>
          <div className="muted small">{r.kind === 'internal' ? 'internal job' : r.rmaNo ? r.reqNo : 'request'}</div>
        </div>
      ),
      sorter: (a, b) => ref(a).localeCompare(ref(b)),
    },
    { title: 'Product', key: 'product', width: 220, render: (_, r) => <ProductCell product={productById(r.productId)} /> },
    audience === 'staff' && !compact ? { title: 'Organisation', key: 'org', width: 190, render: (_, r) => <div className="ellipsis" style={{ maxWidth: 180 }}>{r.orgName}</div> } : null,
    audience === 'partner' ? { title: 'Your ref', key: 'cref', width: 130, render: (_, r) => <span className="small nowrap">{r.customerRef || '-'}</span> } : null,
    wide ? { title: 'Serial', key: 'serial', width: 190, responsive: wide, render: (_, r) => <SerialText serial={r.serial} hover={audience !== 'partner'} /> } : null,
    { title: 'Status', key: 'status', width: 230, render: (_, r) => <RmaStatus status={r.status} b2b={audience === 'partner'} /> },
    audience === 'tech' ? { title: 'Location', key: 'loc', width: 100, render: (_, r) => r.location || '-' } : null,
    wide && audience === 'staff' ? { title: 'Centre', key: 'centre', width: 150, responsive: wide, render: (_, r) => <span className="small">{centreById(r.serviceCentreId)?.code}</span> } : null,
    { title: 'Raised', key: 'created', width: 120, responsive: audience === 'tech' ? wide : undefined, render: (_, r) => <span className="small nowrap">{fmtDate(r.createdAt)}</span>, sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), defaultSortOrder: 'descend' },
    { title: <Tooltip title="Days since the unit arrived, or since the request if it has not arrived yet. 30 days = full bar.">Days</Tooltip>, key: 'days', width: 120, render: (_, r) => <DaysHeat from={r.dateReceived || r.createdAt} closed={r.status === 'COMPLETE' || r.status === 'DECLINED'} /> },
    wide && audience === 'staff' ? { title: 'Technician', key: 'tech', width: 150, responsive: wide, render: (_, r) => <span className="small">{userById(r.techId)?.name || '-'}</span> } : null,
    ...extraColumns,
  ];
  const cols = all.filter((c): c is Col => !!c);
  // On a phone the list becomes stacked rows: reference and status on top, the key facts under them (UX17).
  if (phone) return <RmaRows rows={rows} audience={audience} onOpen={onOpen} pageSize={pageSize} extraColumns={extraColumns} emptyText={emptyText} />;
  return (
    <Table<Rma>
      rowKey="id"
      columns={cols}
      dataSource={rows}
      size={compact ? 'small' : 'middle'}
      rowClassName={() => (onOpen ? 'is-clickable' : '')}
      onRow={(r) => ({ onClick: () => onOpen?.(r) })}
      pagination={rows.length > pageSize ? { pageSize, showSizeChanger: false } : false}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: <EmptyState text={emptyText} /> }}
    />
  );
}

/** The phone form of the RMA list: one tappable row per record, 10 at a time with "Show more". */
function RmaRows({ rows, audience, onOpen, pageSize, extraColumns, emptyText }: {
  rows: Rma[]; audience: 'staff' | 'partner' | 'tech'; onOpen?: (r: Rma) => void; pageSize: number;
  extraColumns: ColumnsType<Rma>; emptyText: ReactNode;
}) {
  const { me } = useStore();
  const [shown, setShown] = useState(pageSize);
  if (!rows.length) return <EmptyState text={emptyText} />;
  const sorted = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="rma-rows">
      {sorted.slice(0, shown).map((r, i) => (
        <div key={r.id} className={`rma-row${onOpen ? ' is-clickable' : ''}`} role={onOpen ? 'button' : undefined} tabIndex={onOpen ? 0 : undefined}
          onClick={() => onOpen?.(r)} onKeyDown={(e) => { if (onOpen && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(r); } }}>
          <Flex justify="space-between" align="center" gap={8} wrap>
            <span className="rma-ref">{ref(r)}{me && r.followBy.includes(me.id) ? <StarFilled className="follow-star" aria-label="Marked for follow-up" /> : null}</span>
            <RmaStatus status={r.status} b2b={audience === 'partner'} />
          </Flex>
          <div className="small" style={{ marginTop: 4 }}>
            <b>{r.productName}</b> <span className="muted">· {audience === 'partner' ? `your ref ${r.customerRef || '-'}` : audience === 'tech' ? r.location || 'no location' : r.orgName}</span>
          </div>
          <Flex justify="space-between" align="center" gap={8} wrap style={{ marginTop: 6 }}>
            <span className="muted small">Raised {fmtDate(r.createdAt)}</span>
            <DaysHeat from={r.dateReceived || r.createdAt} closed={r.status === 'COMPLETE' || r.status === 'DECLINED'} />
          </Flex>
          {extraColumns.length ? (
            <Flex gap={12} wrap align="center" style={{ marginTop: 6 }} onClick={(e) => e.stopPropagation()}>
              {extraColumns.map((c, ci) => {
                const cell = c.render ? c.render(undefined, r, i) : null;
                return cell ? <span key={String(c.key ?? ci)} className="small">{cell as ReactNode}</span> : null;
              })}
            </Flex>
          ) : null}
        </div>
      ))}
      {sorted.length > shown ? <Button block onClick={() => setShown((n) => n + pageSize)}>Show more ({sorted.length - shown} left)</Button> : null}
    </div>
  );
}

/** Star an RMA to come back to it (B2, B12): it shows in the Follow-up tab and on the dashboard. */
export function FollowButton({ rma }: { rma: Rma }) {
  const { me, toggleFollow } = useStore();
  const { message } = App.useApp();
  if (!me) return null;
  const on = rma.followBy.includes(me.id);
  const list = me.role === 'retailer' ? 'My RMAs' : 'RMA lookup';
  return (
    <Button icon={on ? <StarFilled className="follow-star" /> : <StarOutlined />} aria-pressed={on}
      onClick={() => { const now = toggleFollow(rma.id); message.success(now ? `${ref(rma)} marked for follow-up - it is in ${list}, Follow-up tab` : `${ref(rma)} removed from your follow-ups`); }}>
      {on ? 'Following up' : 'Follow up'}
    </Button>
  );
}

/** The replies CX sends again and again (B8), most used first with the count, so the usual choice stands out (B13). */
const NOTE_TEMPLATES = [
  { key: 'received', label: 'Unit received, being checked', used: 41, text: (r: string) => `We have received ${r} at our service centre. A technician will check it shortly and we will update you here.` },
  { key: 'done', label: 'Repair complete, shipping back', used: 37, text: (r: string) => `Good news: ${r} has been repaired and is on its way back to you. The tracking number follows by email.` },
  { key: 'pop', label: 'Proof of purchase needed', used: 23, text: (r: string) => `To continue with ${r} we need the proof of purchase (invoice or receipt, PDF or photo). Please reply here with it attached.` },
  { key: 'acc', label: 'Accessories missing', used: 12, text: (r: string) => `${r} arrived without some of the accessories listed on the request. Could you confirm whether they were sent, or send them quoting ${r}?` },
];

/** Notes synced with the Freshdesk ticket (row 45): internal notes for staff and 3P centres, public notes email the customer. */
export function NotesPanel({ rma, readOnly = false }: { rma: Rma; readOnly?: boolean }) {
  const { me, addNote } = useStore();
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const partner = me?.role === 'retailer';
  const [text, setText] = useState('');
  const [vis, setVis] = useState<'internal' | 'public'>(partner ? 'public' : 'internal');
  const thread = rma.notesThread.filter((n) => (partner ? n.visibility === 'public' : true));
  const send = () => {
    if (!text.trim()) return;
    addNote(rma.id, text.trim(), partner ? 'public' : vis);
    setText('');
    message.success(partner ? `Message sent to the CX team on ${ref(rma)}` : vis === 'internal' ? `Internal note added to ${ref(rma)}` : `Public note posted on ${ref(rma)} - the customer is emailed`);
  };
  return (
    <div>
      {thread.length ? (
        <Flex vertical gap={10} style={{ marginBottom: 16 }}>
          {thread.map((n) => (
            <Flex key={n.id} gap={10}>
              <span className="avatar-initials">{initials(n.who)}</span>
              <div className={`note note-${n.visibility}`}>
                <div className="small" style={{ fontWeight: 600 }}>
                  {n.who} <span className="muted">· {fmtAgo(n.at)}</span>
                  {!partner ? (n.visibility === 'internal'
                    ? <Tag className="note-tag"><LockOutlined /> Internal</Tag>
                    : <Tag className="note-tag"><GlobalOutlined /> Public</Tag>) : null}
                </div>
                <div style={{ marginTop: 4 }}>{n.text}</div>
              </div>
            </Flex>
          ))}
        </Flex>
      ) : <p className="muted small">No messages yet.</p>}
      {!readOnly ? (
        <div>
          {!partner ? (
            <Segmented<'internal' | 'public'> size="small" value={vis} onChange={setVis} style={{ marginBottom: 8 }}
              orientation={screens.sm === false ? 'vertical' : 'horizontal'}
              options={[{ value: 'internal', label: <span><LockOutlined /> Internal note (staff and 3P centres)</span> }, { value: 'public', label: <span><GlobalOutlined /> Public note (emails the customer)</span> }]} />
          ) : null}
          <Input.TextArea rows={3} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={partner ? 'Ask the CX team about this RMA' : vis === 'internal' ? 'Note for inMusic staff and service centres' : 'Message the customer'} />
          <Flex justify="space-between" align="center" gap={8} wrap style={{ marginTop: 8 }}>
            <span className="muted small"><ApiOutlined /> {rma.ticketNo ? `Synced with Freshdesk ticket #${rma.ticketNo}` : 'Internal job - no Freshdesk ticket'}</span>
            <Flex gap={8} wrap>
              {!partner && me?.role !== 'tech' && me?.role !== 'goodsin' ? (
                <Dropdown trigger={['click']} menu={{
                  items: NOTE_TEMPLATES.map((t, i) => ({ key: t.key, label: <span>{t.label} <span className="muted small">· used {t.used} times this month{i === 0 ? ' · most used' : ''}</span></span> })),
                  onClick: ({ key }) => { const t = NOTE_TEMPLATES.find((x) => x.key === key); if (t) { setVis('public'); setText(t.text(ref(rma))); } },
                }}>
                  <Button icon={<SnippetsOutlined />}>Use a template</Button>
                </Dropdown>
              ) : null}
              <Button type="primary" icon={<SendOutlined />} onClick={send} disabled={!text.trim()}>{partner ? 'Contact Support' : 'Post note'}</Button>
            </Flex>
          </Flex>
        </div>
      ) : null}
    </div>
  );
}

/** What happened to the RMA; partners see the public entries only. */
export function ActivityFeed({ rma, partner = false }: { rma: Rma; partner?: boolean }) {
  const items = [...rma.activity].filter((a) => (partner ? a.visibility === 'public' : true)).reverse();
  if (!items.length) return <EmptyState text="Nothing yet" />;
  return (
    <Timeline
      items={items.map((a) => ({
        content: (
          <div>
            <div>{a.text}</div>
            <div className="muted small">{a.who} · {fmtDateTime(a.at)}</div>
          </div>
        ),
      }))}
    />
  );
}

export function RmaRail({ rma }: { rma: Rma }) {
  if (rma.kind === 'internal') return null;
  return <StageRail stages={STAGES} current={stageIndex(rma.status)} error={rma.status === 'DECLINED'} label={`Progress of ${ref(rma)}`} />;
}

export function Barcode({ value, height = 52 }: { value: string; height?: number }) {
  const { bars, width } = code39Bars(value);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label={`Barcode ${value}`}>
      {bars.map((b, i) => <rect key={i} x={b.x} y={0} width={b.w} height={height} fill="currentColor" />)}
    </svg>
  );
}

export function QrImg({ value, size = 116 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => { QRCode.toDataURL(value, { margin: 0, width: size * 2 }).then(setSrc).catch(() => setSrc('')); }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code ${value}`} /> : <span style={{ width: size, height: size, display: 'inline-block' }} />;
}

/** The RMA paperwork (row 40): PDF with QR and barcode, or the courier collection label. A preview of a document. */
export function RmaDocumentModal({ rma, open, onClose, kind = 'rma' }: { rma: Rma | null | undefined; open: boolean; onClose: () => void; kind?: 'rma' | 'label' }) {
  const { centreById, productById } = useStore();
  if (!rma) return null;
  const centre = centreById(rma.serviceCentreId);
  const product = productById(rma.productId);
  const no = rma.rmaNo || rma.reqNo;
  return (
    <Modal open={open} onCancel={onClose} width={640} title={kind === 'rma' ? `RMA document - ${no}` : `Courier label - ${no}`}
      footer={[<Button key="p" icon={<PrinterOutlined />} onClick={() => window.print()}>Print</Button>, <Button key="c" type="primary" onClick={onClose}>Close</Button>]}>
      <div className="paper">
        {kind === 'rma' ? (
          <>
            <Flex justify="space-between" align="flex-start" gap={16} wrap>
              <div>
                <div className="paper-kicker">Return Merchandise Authorisation</div>
                <div className="paper-no">{no}</div>
                <div className="small">{STATUS[rma.status].label} · issued {fmtDate(rma.approvedAt)}</div>
              </div>
              <QrImg value={no} />
            </Flex>
            <div className="paper-grid">
              <div><b>Ship to</b><div>{centre?.name}</div><div className="small">{centre?.address}</div></div>
              <div><b>From</b><div>{rma.orgName}</div><div className="small">{rma.returnAddress}</div></div>
              <div><b>Product</b><div>{product?.brand} {product?.name}</div><div className="small mono">{rma.serial}</div></div>
              <div><b>Work order</b><div>{rma.workOrder} · {rma.warranty}</div><div className="small">Your ref {rma.customerRef || '-'}</div></div>
            </div>
            <div className="paper-bar"><Barcode value={no} /><div className="mono small" style={{ textAlign: 'center' }}>{no}</div></div>
            <p className="small">Pack the unit with the accessories listed on the request. Put this page inside the box and the label on the outside. The goods-in team scans the code on arrival.</p>
          </>
        ) : (
          <>
            <Flex justify="space-between" align="center" gap={16} wrap>
              <div>
                <div className="paper-kicker">{centre?.courier} - inMusic-paid collection</div>
                <div className="paper-no">{rma.trackingNo || '-'}</div>
              </div>
              <QrImg value={rma.trackingNo || no} size={96} />
            </Flex>
            <div className="paper-grid">
              <div><b>Deliver to</b><div>{centre?.name}</div><div className="small">{centre?.address}</div></div>
              <div><b>Collect from</b><div>{rma.orgName}</div><div className="small">{rma.returnAddress}</div></div>
            </div>
            <div className="paper-bar"><Barcode value={rma.trackingNo || no} /><div className="mono small" style={{ textAlign: 'center' }}>{no}</div></div>
          </>
        )}
      </div>
    </Modal>
  );
}

/** Photos and videos as small tiles (names only: files are simulated). */
export function MediaStrip({ items, emptyText = 'No photos or videos' }: { items: string[]; emptyText?: string }) {
  if (!items.length) return <p className="muted small">{emptyText}</p>;
  return (
    <Flex gap={8} wrap>
      {items.map((m) => <span key={m} className="media-tile" title={m}>{/\.(mp4|mov)$/i.test(m) ? 'Video' : 'Photo'}<span className="ellipsis small">{m}</span></span>)}
    </Flex>
  );
}
