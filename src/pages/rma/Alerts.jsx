import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Tabs, Button, Space, Tag, Empty, Modal, Input, App as AntdApp, Row, Col, Alert } from 'antd';
import { AlertOutlined, SwapOutlined, MessageOutlined, SendOutlined, CheckOutlined, ApiOutlined, CheckCircleFilled } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, ProductCell, StatusTag, PhaseTag } from '../../components/common.jsx';
import { fmtAgo, fmtDateTime, nowIso } from '../../lib/format.js';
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
  const nav = useNavigate();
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
    updateRma(rma.id, { received: { ...rma.received, reviewed: true, reviewedBy: me.name, reviewedAt: nowIso() } }, { text: 'Goods-in discrepancy reviewed by CX' });
    readMatching(rma.id, 'mismatch');
    message.success('Marked as reviewed');
  };
  const process = (rma) => {
    processHandoff(rma.id);
    readMatching(rma.id, 'handoff');
    message.success(`${rma.erpHandoff.type} marked as processed in the ERP`);
  };

  const discCard = (rma, done) => (
    <Card key={rma.id} size="small" style={{ marginBottom: 12, opacity: done ? 0.75 : 1 }}>
      <Row gutter={[12, 12]} align="middle">
        <Col xs={24} lg={15}>
          <RmaHead rma={rma} />
          <ul style={{ margin: '10px 0 0', paddingLeft: 18 }}>
            {rma.received.discrepancies.map((d) => <li key={d} style={{ color: 'var(--ant-color-error-text)', fontWeight: 600 }}>{d}</li>)}
          </ul>
          <div className="muted small" style={{ marginTop: 6 }}>Found by {rma.received.by || rma.receivedBy} · {fmtAgo(rma.received.at || rma.dateReceived)}{done ? ` · reviewed by ${rma.received.reviewedBy}` : ''}</div>
        </Col>
        <Col xs={24} lg={9} style={{ textAlign: 'right' }}>
          {!done ? (
            <Space wrap style={{ justifyContent: 'flex-end' }}>
              <Button icon={<SendOutlined />} onClick={() => openNote(rma)}>Post public note to customer</Button>
              <Button type="primary" icon={<CheckOutlined />} onClick={() => markReviewed(rma)}>Mark reviewed</Button>
            </Space>
          ) : <Tag style={{ border: 'none', background: 'var(--ant-color-success-bg)', color: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' }}><CheckCircleFilled /> Reviewed</Tag>}
        </Col>
      </Row>
    </Card>
  );

  const handCard = (rma, done) => (
    <Card key={rma.id} size="small" style={{ marginBottom: 12, opacity: done ? 0.8 : 1 }}>
      <Row gutter={[12, 12]} align="middle">
        <Col xs={24} lg={15}>
          <RmaHead rma={rma} />
          <div style={{ marginTop: 8 }}>
            <Tag style={{ border: 'none', background: rma.erpHandoff.type === 'Credit' ? 'var(--ant-color-error-bg)' : 'var(--ant-color-warning-bg)', color: rma.erpHandoff.type === 'Credit' ? 'var(--ant-color-error-text)' : 'var(--ant-color-text-heading)', fontSize: 13 }}>{rma.erpHandoff.type}</Tag>
            <span className="small" style={{ color: G.ink2 }}>{rma.erpHandoff.reason || rma.service?.externalNotes || 'Repair not possible - technician switched the work order.'}</span>
          </div>
          <div className="muted small" style={{ marginTop: 6 }}>
            Raised {fmtDateTime(rma.erpHandoff.at)}{done ? ` · processed by ${rma.erpHandoff.processedBy || 'admin'} · ERP ref ${rma.sapRef}` : ''}
          </div>
        </Col>
        <Col xs={24} lg={9} style={{ textAlign: 'right' }}>
          {!done ? <Button type="primary" onClick={() => process(rma)}>Mark processed in ERP</Button> : <Tag style={{ border: 'none', background: 'var(--ant-color-success-bg)', color: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' }}><CheckCircleFilled /> Processed</Tag>}
        </Col>
      </Row>
    </Card>
  );

  return (
    <div>
      <PageHeader
        title="Alerts & hand-offs"
        desc="Everything the portal flags for CX: goods-in found something different from the request, a technician switched a repair to replace or credit, or a customer sent a message."
        wbs={['verify', 'outcome', 'comms', 'sapFinance']}
      />
      <Tabs
        items={[
          {
            key: 'disc',
            label: <span><AlertOutlined /> Goods-in discrepancies {openDisc.length ? <Tag style={{ marginLeft: 4, border: 'none', background: 'var(--ant-color-error-bg)', color: 'var(--ant-color-error-text)' }}>{openDisc.length}</Tag> : null}</span>,
            children: (
              <div>
                <Alert type="info" showIcon style={{ marginBottom: 12 }} title="Raised automatically when the condition or accessories recorded at goods-in differ from what the customer stated. An internal note is posted to the Freshdesk ticket." />
                {openDisc.length ? openDisc.map((r) => discCard(r, false)) : <Card><Empty description="No open discrepancies" /></Card>}
                {reviewedDisc.length ? <><h3 style={{ fontSize: 14, color: G.ink3, margin: '18px 0 8px' }}>Reviewed</h3>{reviewedDisc.map((r) => discCard(r, true))}</> : null}
              </div>
            ),
          },
          {
            key: 'hand',
            label: <span><SwapOutlined /> Replace / credit hand-offs {openHand.length ? <Tag style={{ marginLeft: 4, border: 'none', background: 'var(--ant-color-warning-bg)', color: 'var(--ant-color-text-heading)' }}>{openHand.length}</Tag> : null}</span>,
            children: (
              <div>
                <Alert type="warning" showIcon style={{ marginBottom: 12 }}
                  title={<span>Manual ERP step in the MVP. <PhaseTag phase="Phase 2" style={{ marginLeft: 6 }} /> SAP Business One creates the replacement or credit automatically (Automated Financial Processing).</span>} />
                {openHand.length ? openHand.map((r) => handCard(r, false)) : <Card><Empty description="No open hand-offs" /></Card>}
                {doneHand.length ? <><h3 style={{ fontSize: 14, color: G.ink3, margin: '18px 0 8px' }}>Processed</h3>{doneHand.map((r) => handCard(r, true))}</> : null}
              </div>
            ),
          },
          {
            key: 'msg',
            label: <span><MessageOutlined /> Customer messages {messages.length ? <Tag style={{ marginLeft: 4, border: 'none', background: 'var(--ant-color-primary-bg)', color: G.accentPressed }}>{messages.length}</Tag> : null}</span>,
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

      <Modal open={!!noteFor} onCancel={() => setNoteFor(null)} onOk={sendNote} okText="Post public note" title={`Public note on ${noteFor?.rmaNo || ''}`} width={620}>
        <p className="small" style={{ color: G.ink2 }}>Posted to Freshdesk ticket #{noteFor?.ticketNo} as a public note - Freshdesk emails the customer.</p>
        <Input.TextArea rows={6} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
      </Modal>
    </div>
  );
}
