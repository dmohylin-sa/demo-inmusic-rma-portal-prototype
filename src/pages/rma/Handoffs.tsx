// Alerts & hand-offs (rows 48, 53, 45; row 67 in Phase 2): goods-in differences to review, replacements and credits
// to process in the ERP, and the messages partners sent through Contact Support. The status counts switch the list.
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { App, Button, Card, Col, Flex, Input, Modal, Row, Tag } from 'antd';
import { ApiOutlined, CheckOutlined, MailOutlined, MessageOutlined, WarningOutlined } from '@ant-design/icons';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useUi } from '../../store/UiContext';
import { useUndo } from '../../components/useUndo';
import { EmptyState, InScope, Kv, PageHeader, PhasePill, ProductCell, RmaStatus, PhoneTable } from '../../components/common';
import { WARRANTY_LABEL } from '../../data/constants';
import type { Rma } from '../../data/types';
import { fmtAgo, fmtDateTime, plural } from '../../lib/format';

type Tab = 'diffs' | 'handoffs' | 'messages';
const TABS: Tab[] = ['diffs', 'handoffs', 'messages'];
const refOf = (r: Rma) => r.rmaNo || r.reqNo;

/** A polite public note that names what is missing or different (B8: no typing from scratch). */
function draftNote(r: Rma) {
  const list = r.received?.discrepancies || [];
  const missing = list.filter((d) => /^Missing:|^Accessories:/i.test(d))
    .map((d) => d.replace(/^Missing:\s*/i, '').replace(/^Accessories:\s*/i, '').replace(/ listed on the request but not in the box/i, ''));
  const hello = `Hello ${r.customerName && r.customerName !== 'Store stock' ? r.customerName : r.orgName},`;
  if (missing.length) {
    const items = missing.join(' and ');
    const many = missing.length > 1 || /,| and /.test(items);
    return `${hello} thank you for sending ${refOf(r)}. When we checked the unit we found that the ${items} listed on the request ${many ? 'were' : 'was'} not in the box. Could you send ${many ? 'them' : 'it'} to us quoting ${refOf(r)}, or let us know if ${many ? 'they were' : 'it was'} not part of the return? The repair continues in the meantime.`;
  }
  return `${hello} thank you for sending ${refOf(r)}. When we checked the unit we noticed a difference from the request: ${list.join('; ')}. Could you confirm the details so we can carry on with the repair?`;
}

export default function Handoffs() {
  const { rmas, me, myNotifications, productById, addNote, reviewDiscrepancy, processHandoff, markRead, markAllRead } = useStore();
  const { gap } = useDesign();
  const { inScope } = useUi();
  const { message } = App.useApp();
  const undo = useUndo();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const linkTab = params.get('tab') as Tab | null;
  const [tab, setTab] = useViewState<Tab>('handoffs.tab', 'diffs', linkTab && TABS.includes(linkTab) ? linkTab : null);
  const [noteFor, setNoteFor] = useState<Rma | null>(null);
  const [noteText, setNoteText] = useState('');
  const [noteTried, setNoteTried] = useState(false);

  const all = rmas();
  const diffs = all.filter((r) => r.received?.discrepancies.length && !r.received.reviewed)
    .sort((a, b) => (a.received?.at || '').localeCompare(b.received?.at || ''));
  const handoffs = all.filter((r) => r.handoff && !r.handoff.processed).sort((a, b) => (a.handoff?.at || '').localeCompare(b.handoff?.at || ''));
  const processed = all.filter((r) => r.handoff?.processed).sort((a, b) => (b.handoff?.processedAt || '').localeCompare(a.handoff?.processedAt || ''));
  const messages = myNotifications().filter((n) => n.kind === 'message' && n.rmaId).sort((a, b) => b.at.localeCompare(a.at));
  const unread = messages.filter((n) => me && !n.readBy.includes(me.id));

  const changeTab = (t: Tab) => { setTab(t); if (params.size) setParams({}, { replace: true }); };
  const openNote = (r: Rma) => { setNoteFor(r); setNoteText(draftNote(r)); setNoteTried(false); };
  const postNote = () => {
    if (!noteFor) return;
    if (!noteText.trim()) { setNoteTried(true); return; }
    addNote(noteFor.id, noteText.trim(), 'public');
    message.success(`Public note posted on ${refOf(noteFor)} - the customer is emailed`);
    setNoteFor(null);
  };

  const counts = [
    { key: 'diffs' as const, label: 'Goods-in differences', value: diffs.length, tone: 'warning', hint: 'Units that arrived different from the request' },
    { key: 'handoffs' as const, label: 'Replacements and credits to process', value: handoffs.length, tone: 'processing', hint: 'Repairs that were not possible' },
    { key: 'messages' as const, label: 'Customer messages', value: unread.length, tone: 'default', hint: 'Unread Contact Support messages from partners' },
  ];

  return (
    <div>
      <PageHeader title="Alerts & hand-offs"
        desc="What other teams passed to CX: differences found at goods-in, replacements and credits to process, and partner messages." />
      <Flex vertical gap={16}>
        <Row gutter={[gap, gap]}>
          {counts.map((c) => (
            <Col xs={24} sm={12} lg={8} key={c.key}>
              <StatusCount label={c.label} value={c.value} tone={c.tone} hint={c.hint} active={tab === c.key} onClick={() => changeTab(c.key)} />
            </Col>
          ))}
        </Row>

        {tab === 'diffs' ? (
          <Card title={`Goods-in differences (${diffs.length})`}
            extra={diffs.length >= 2 ? (
              <Button icon={<CheckOutlined />} onClick={() => {
                const ids = diffs.map((r) => r.id);
                undo(`${plural(ids.length, 'difference')} marked reviewed`, () => ids.forEach((id) => reviewDiscrepancy(id)));
              }}>Mark all {diffs.length} reviewed</Button>
            ) : null}>
            {diffs.length ? (
              <Row gutter={[gap, gap]}>
                {diffs.map((r) => (
                  <Col xs={24} xl={12} key={r.id}>
                    <Card size="small" title={<span className="rma-ref">{refOf(r)}</span>} extra={<RmaStatus status={r.status} />} style={{ height: '100%' }}>
                      <Flex vertical gap={12}>
                        <ProductCell product={productById(r.productId)} sub={r.orgName} />
                        <ul className="reason-list">{r.received?.discrepancies.map((d) => <li key={d}><WarningOutlined /><span>{d}</span></li>)}</ul>
                        <span className="muted small">Found by {r.received?.by} at goods-in, {fmtDateTime(r.received?.at)}</span>
                        <Flex justify="flex-end" gap={8} wrap>
                          <Button type="link" onClick={() => nav(`/rmas/${r.id}`)}>Open RMA</Button>
                          <Button icon={<MailOutlined />} onClick={() => openNote(r)}>Post a public note</Button>
                          <Button icon={<CheckOutlined />} onClick={() => undo(`Difference on ${refOf(r)} marked reviewed`, () => reviewDiscrepancy(r.id))}>Mark reviewed</Button>
                        </Flex>
                      </Flex>
                    </Card>
                  </Col>
                ))}
              </Row>
            ) : <EmptyState text="No differences to review. When goods-in finds a unit that differs from its request, it shows here." />}
          </Card>
        ) : null}

        {tab === 'handoffs' ? (
          <>
            <Card title={`Replacements and credits to process (${handoffs.length})`}>
              <Flex vertical gap={16}>
                <InScope phase="Phase 2" fallback={
                  <span className="muted small">For each one, create the replacement or credit order in the ERP by hand, then mark it processed here.</span>
                }>
                  <Flex gap={8} align="center" wrap className="small">
                    <PhasePill phase="Phase 2" />
                    <span><ApiOutlined /> SAP Business One creates these orders automatically when a technician closes an RMA as a replacement or credit. Processed ones show their SAP order number.</span>
                  </Flex>
                </InScope>
                {handoffs.length ? (
                  <Row gutter={[gap, gap]}>
                    {handoffs.map((r) => {
                      const h = r.handoff;
                      if (!h) return null;
                      return (
                        <Col xs={24} xl={12} key={r.id}>
                          <Card size="small" style={{ height: '100%' }}
                            title={<Flex component="span" gap={8} align="center"><span className="rma-ref">{refOf(r)}</span><Tag>{h.type}</Tag></Flex>}
                            extra={<RmaStatus status={r.status} />}>
                            <Flex vertical gap={12}>
                              <ProductCell product={productById(r.productId)} sub={r.orgName} />
                              <Kv columns={1} rows={[
                                ['Reason', h.reason],
                                ['Technician', h.by],
                                ['Date', fmtDateTime(h.at)],
                                ['Warranty', WARRANTY_LABEL[r.warranty]],
                              ]} />
                              <Flex justify="flex-end" gap={8} wrap>
                                <Button type="link" onClick={() => nav(`/rmas/${r.id}`)}>Open RMA</Button>
                                <Button icon={<CheckOutlined />} onClick={() => undo(`${h.type} for ${refOf(r)} marked processed in the ERP`, () => processHandoff(r.id))}>
                                  Mark processed in the ERP
                                </Button>
                              </Flex>
                            </Flex>
                          </Card>
                        </Col>
                      );
                    })}
                  </Row>
                ) : <EmptyState text="Nothing to process. When a technician finds a repair is not possible, the replacement or credit shows here." />}
              </Flex>
            </Card>
            <Card title={`Processed (${processed.length})`}>
              <PhoneTable<Rma> keep={['ref', 'type', 'sap']} rowKey="id" size="middle" dataSource={processed} scroll={{ x: 'max-content' }}
                pagination={processed.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
                rowClassName={() => 'is-clickable'} onRow={(r) => ({ onClick: () => nav(`/rmas/${r.id}`) })}
                locale={{ emptyText: <EmptyState text="Nothing processed yet." /> }}
                columns={[
                  { title: 'RMA', key: 'ref', width: 170, render: (_, r) => <span className="rma-ref">{refOf(r)}</span> },
                  { title: 'Type', key: 'type', width: 120, render: (_, r) => r.handoff?.type },
                  { title: 'Product', key: 'product', width: 220, render: (_, r) => <ProductCell product={productById(r.productId)} sub={r.orgName} /> },
                  { title: 'Processed by', key: 'by', width: 170, render: (_, r) => <span className="small">{r.handoff?.processedBy || '-'}</span> },
                  { title: 'When', key: 'at', width: 170, render: (_, r) => <span className="small nowrap">{fmtDateTime(r.handoff?.processedAt)}</span> },
                  ...(inScope('Phase 2') ? [{ title: 'SAP order', key: 'sap', width: 140, render: (_: unknown, r: Rma) => <span className="mono small">{r.handoff?.sapOrder || '-'}</span> }] : []),
                ]} />
            </Card>
          </>
        ) : null}

        {tab === 'messages' ? (
          <Card title={`Customer messages (${messages.length})`}
            extra={unread.length ? (
              <Button onClick={() => { markAllRead(unread.map((n) => n.id)); message.success(`${plural(unread.length, 'message')} marked read`); }}>Mark all read</Button>
            ) : null}>
            {messages.length ? (
              <Flex vertical gap={4}>
                {messages.map((n) => {
                  const isUnread = !!me && !n.readBy.includes(me.id);
                  const open = () => { markRead(n.id); nav(`/rmas/${n.rmaId}`); };
                  return (
                    <Flex key={n.id} className="clickable-row" gap={12} align="flex-start" role="link" tabIndex={0}
                      onClick={open} onKeyDown={(e) => { if (e.key === 'Enter') open(); }}>
                      <MessageOutlined style={{ marginTop: 4, color: isUnread ? 'var(--ant-color-primary)' : 'var(--ant-color-text-tertiary)' }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <Flex justify="space-between" gap={8} wrap>
                          <span style={{ fontWeight: isUnread ? 700 : 500 }}>{n.title}</span>
                          <span className="muted small nowrap">{fmtAgo(n.at)}{isUnread ? ' · unread' : ''}</span>
                        </Flex>
                        <div className="muted">{n.text}</div>
                      </div>
                    </Flex>
                  );
                })}
              </Flex>
            ) : <EmptyState text="No messages. When a partner uses Contact Support on an RMA, the message shows here." />}
          </Card>
        ) : null}
      </Flex>

      <Modal open={!!noteFor} onCancel={() => setNoteFor(null)} onOk={postNote} destroyOnHidden
        title={noteFor ? `Public note on ${refOf(noteFor)}` : 'Public note'} okText="Post public note">
        <Flex vertical gap={10}>
          <Input.TextArea rows={6} value={noteText} onChange={(e) => setNoteText(e.target.value)} status={noteTried && !noteText.trim() ? 'error' : undefined} />
          {noteTried && !noteText.trim() ? <div className="field-error" role="alert">Write the message before posting it.</div> : null}
          <span className="muted small"><MailOutlined /> The customer is emailed{noteFor?.ticketNo ? ` through Freshdesk ticket #${noteFor.ticketNo}` : ''}. Edit the text first if you need to.</span>
        </Flex>
      </Modal>
    </div>
  );
}
