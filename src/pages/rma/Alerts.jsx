import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Tabs, Button, Space, Tag, Empty, Modal, Input, App as AntdApp, Row, Col, Flex, Alert } from 'antd';
import { AlertOutlined, SwapOutlined, MessageOutlined, SendOutlined, CheckOutlined, ApiOutlined, CheckCircleFilled } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useUndo } from '../../components/useUndo.jsx';
import { useViewState } from '../../store/useViewState.js';
import { PageHeader, ProductCell, StatusTag, PhaseTag } from '../../components/common.jsx';
import { fmtAgo, fmtDateTime, nowIso } from '../../lib/format.js';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import { G } from '../../theme.js';

function RmaHead({ rma }) {
  const { productById } = useStore();
  const nav = useNavigate();
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
      <a onClick={() => nav(`/rmas/${rma.id}`)} style={{ fontWeight: 800, color: G.accentPressed }}>{rma.rmaNo || rma.reqNo}</a>
      <ProductCell product={productById(rma.productId)} sub={rma.accountName} />
      <StatusTag status={rma.status} />
    </div>
  );
}

export default function Alerts() {
  const { state, me, addNote, updateRma, processHandoff, markRead } = useStore();
  const { message } = AntdApp.useApp();
  const undo = useUndo();
  const nav = useNavigate();
  const { gap } = useDesign();
  const [tab, setTab] = useViewState('alerts.tab', 'disc');
  const [noteFor, setNoteFor] = useState(null);
  const [noteText, setNoteText] = useState('');

  const discrepancies = state.rmas.filter((r) => r.received?.discrepancies?.length);
  const openDisc = discrepancies.filter((r) => !r.received.reviewed);
  const reviewedDisc = discrepancies.filter((r) => r.received.reviewed);
  const handoffs = state.rmas.filter((r) => r.erpHandoff);
  const openHand = handoffs.filter((r) => !r.erpHandoff.processed);
  const doneHand = handoffs.filter((r) => r.erpHandoff.processed);
  const messages = state.notifications.filter((n) => n.kind === 'message' && (n.roles || []).includes(me.role === 'admin' ? 'cx' : me.role)).sort((a, b) => (a.at < b.at ? 1 : -1));

  const readMatching = (rmaId, kind) => state.notifications.filter((n) => n.rmaId === rmaId && n.kind === kind).forEach((n) => markRead(n.id));

  const openNote = (rma) => {
    setNoteFor(rma);
    setNoteText(`Hello ${rma.customerName === 'Store stock' ? rma.accountName : rma.customerName}, we have received ${rma.rmaNo} at our service centre. Our goods-in team noticed: ${rma.received.discrepancies.join('; ')}. Could you confirm whether these items were sent, or send them separately quoting ${rma.rmaNo}? Thank you.`);
  };
  const sendNote = () => {
    addNote(noteFor.id, noteText, 'public');
    message.success(`Public note posted to Freshdesk #${noteFor.ticketNo} - customer emailed`);
    setNoteFor(null);
  };
  const markReviewed = (rma) => {
    undo(`${rma.rmaNo} discrepancy marked as reviewed`, () => {
      updateRma(rma.id, { received: { ...rma.received, reviewed: true, reviewedBy: me.name, reviewedAt: nowIso() } }, { text: 'Goods-in discrepancy reviewed by CX' });
      readMatching(rma.id, 'mismatch');
    });
  };
  // Several discrepancies checked in one sitting: one click for all, with Undo (ux-behaviour B8, B5).
  const markAllReviewed = () => {
    const list = openDisc;
    undo(`${list.length} discrepancies marked as reviewed`, () => {
      list.forEach((rma) => {
        updateRma(rma.id, { received: { ...rma.received, reviewed: true, reviewedBy: me.name, reviewedAt: nowIso() } }, { text: 'Goods-in discrepancy reviewed by CX' });
        readMatching(rma.id, 'mismatch');
      });
    });
  };
  const process = (rma) => {
    undo(`${rma.rmaNo}: ${rma.erpHandoff.type.toLowerCase()} marked as processed in the ERP`, () => {
      processHandoff(rma.id);
      readMatching(rma.id, 'handoff');
    });
  };

  const discCard = (rma, done) => (
    <Card size="small" style={{ height: '100%', opacity: done ? 0.75 : 1 }} styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', gap: 12 } }}>
      <div>
        <RmaHead rma={rma} />
        <ul style={{ margin: '10px 0 0', paddingLeft: 18 }}>
          {rma.received.discrepancies.map((d) => <li key={d} style={{ color: 'var(--ant-color-error-text)', fontWeight: 600 }}>{d}</li>)}
        </ul>
        <div className="muted small" style={{ marginTop: 6 }}>Found by {rma.received.by || rma.receivedBy} · {fmtAgo(rma.received.at || rma.dateReceived)}{done ? ` · reviewed by ${rma.received.reviewedBy}` : ''}</div>
      </div>
      <Flex justify="flex-end" style={{ marginTop: 'auto' }}>
        {!done ? (
          <Space wrap style={{ justifyContent: 'flex-end' }}>
            <Button icon={<SendOutlined />} onClick={() => openNote(rma)}>Post public note to customer</Button>
            <Button type="primary" icon={<CheckOutlined />} onClick={() => markReviewed(rma)}>Mark reviewed</Button>
          </Space>
        ) : <Tag style={{ border: 'none', background: 'var(--ant-color-success-bg)', color: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' }}><CheckCircleFilled /> Reviewed</Tag>}
      </Flex>
    </Card>
  );

  const handCard = (rma, done) => (
    <Card size="small" style={{ height: '100%', opacity: done ? 0.8 : 1 }} styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', gap: 12 } }}>
      <div>
        <RmaHead rma={rma} />
        <div style={{ marginTop: 8 }}>
          <Tag style={{ border: 'none', background: rma.erpHandoff.type === 'Credit' ? 'var(--ant-color-error-bg)' : 'var(--ant-color-warning-bg)', color: rma.erpHandoff.type === 'Credit' ? 'var(--ant-color-error-text)' : 'var(--ant-color-text-heading)', fontSize: 13 }}>{rma.erpHandoff.type}</Tag>
          <span className="small" style={{ color: G.ink2 }}>{rma.erpHandoff.reason || rma.service?.externalNotes || 'Repair not possible - technician switched the work order.'}</span>
        </div>
        <div className="muted small" style={{ marginTop: 6 }}>
          Raised {fmtDateTime(rma.erpHandoff.at)}{done ? ` · processed by ${rma.erpHandoff.processedBy || 'admin'} · ERP ref ${rma.sapRef}` : ''}
        </div>
      </div>
      <Flex justify="flex-end" style={{ marginTop: 'auto' }}>
        {!done ? <Button type="primary" onClick={() => process(rma)}>Mark processed in ERP</Button> : <Tag style={{ border: 'none', background: 'var(--ant-color-success-bg)', color: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' }}><CheckCircleFilled /> Processed</Tag>}
      </Flex>
    </Card>
  );

  // Cards of one kind share a row: two per row on wide screens, each well over 320 px.
  const cardGrid = (list, render, done) => (
    <Row gutter={[gap, gap]}>
      {list.map((r) => <Col xs={24} xl={12} key={r.id}>{render(r, done)}</Col>)}
    </Row>
  );

  return (
    <div>
      <PageHeader
        title="Alerts & hand-offs"
        desc="Everything the portal flags for CX: goods-in found something different from the request, a technician switched a repair to replace or credit, or a customer sent a message."
        wbs={['verify', 'outcome', 'comms', 'sapFinance']}
      />
      <Flex vertical gap={24}>
        {/* Open counts as two-tier tiles (UX5); a tile opens its tab. */}
        <Row gutter={[gap, gap]}>
          <Col xs={12} lg={6}><StatusCount label="Discrepancies" hint="Open goods-in discrepancies" value={openDisc.length} tone="error" active={tab === 'disc'} onClick={() => setTab('disc')} /></Col>
          <Col xs={12} lg={6}><StatusCount label="Hand-offs" hint="Open replace / credit hand-offs" value={openHand.length} tone="warning" active={tab === 'hand'} onClick={() => setTab('hand')} /></Col>
          <Col xs={12} lg={6}><StatusCount label="Messages" hint="Customer messages" value={messages.length} tone="processing" active={tab === 'msg'} onClick={() => setTab('msg')} /></Col>
        </Row>

        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: 'disc',
              label: <span><AlertOutlined /> Goods-in discrepancies</span>,
              children: (
                <Flex vertical gap={16}>
                  <Alert type="info" showIcon title="Raised automatically when the condition or accessories recorded at goods-in differ from what the customer stated. An internal note is posted to the Freshdesk ticket." />
                  {openDisc.length > 1 ? (
                    <Flex justify="flex-end">
                      <Button icon={<CheckOutlined />} onClick={markAllReviewed}>Mark all {openDisc.length} reviewed</Button>
                    </Flex>
                  ) : null}
                  {openDisc.length ? cardGrid(openDisc, discCard, false) : <Card><Empty description="No open discrepancies" /></Card>}
                  {reviewedDisc.length ? <div><h3 style={{ fontSize: 14, color: G.ink3, margin: '8px 0 8px' }}>Reviewed</h3>{cardGrid(reviewedDisc, discCard, true)}</div> : null}
                </Flex>
              ),
            },
            {
              key: 'hand',
              label: <span><SwapOutlined /> Replace / credit hand-offs</span>,
              children: (
                <Flex vertical gap={16}>
                  <Alert type="warning" showIcon
                    title={<span>Manual ERP step in the MVP. <PhaseTag phase="Phase 2" style={{ marginLeft: 6 }} /> SAP Business One creates the replacement or credit automatically (Automated Financial Processing).</span>} />
                  {openHand.length ? cardGrid(openHand, handCard, false) : <Card><Empty description="No open hand-offs" /></Card>}
                  {doneHand.length ? <div><h3 style={{ fontSize: 14, color: G.ink3, margin: '8px 0 8px' }}>Processed</h3>{cardGrid(doneHand, handCard, true)}</div> : null}
                </Flex>
              ),
            },
            {
              key: 'msg',
              label: <span><MessageOutlined /> Customer messages</span>,
              children: messages.length ? (
                <Card>
                  {messages.map((n, i) => (
                    <div key={n.id} onClick={() => { markRead(n.id); if (n.rmaId) nav(`/rmas/${n.rmaId}`); }}
                      style={{ display: 'flex', gap: 10, padding: '10px 0', borderTop: i ? '1px solid var(--ant-color-fill-tertiary)' : 'none', cursor: 'pointer' }}>
                      <span style={{ color: G.accent, fontSize: 16 }}><MessageOutlined /></span>
                      <div>
                        <div style={{ fontWeight: 700 }}>{n.text}</div>
                        <div className="muted small"><ApiOutlined /> Contact Support message, posted to the Freshdesk ticket · {fmtAgo(n.at)}</div>
                      </div>
                    </div>
                  ))}
                </Card>
              ) : <Card><Empty description="No customer messages yet. Retailers send them with Contact Support on an RMA." /></Card>,
            },
          ]}
        />
      </Flex>

      <Modal open={!!noteFor} onCancel={() => setNoteFor(null)} onOk={sendNote} okText="Post public note" title={`Public note on ${noteFor?.rmaNo || ''}`} width={620}>
        <p className="small" style={{ color: G.ink2 }}>Posted to Freshdesk ticket #{noteFor?.ticketNo} as a public note - Freshdesk emails the customer.</p>
        <Input.TextArea rows={6} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
      </Modal>
    </div>
  );
}
