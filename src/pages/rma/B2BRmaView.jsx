import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Row, Col, Card, Button, Space, Result, Alert, App as AntdApp } from 'antd';
import {
  ArrowLeftOutlined, FilePdfOutlined, PrinterOutlined, ClockCircleOutlined, StopOutlined, CheckOutlined, CloseOutlined, LockOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, StatusTag, HeatDays, Kv, MediaStrip, ProductCell, PhaseTag, SerialText, WbsChips } from '../../components/common.jsx';
import { RmaRail, RmaDocumentModal, NotesPanel, ActivityFeed } from '../../components/rma.jsx';
import { S } from '../../data/constants.js';
import { fmtDate, money } from '../../lib/format.js';
import { G } from '../../theme.js';

// Retailer (B2B) view of one RMA: only the fields the scope lists for B2B customers.
export default function B2BRmaView() {
  const { id } = useParams();
  const { me, rmaById, productById, centreById, accountById, setStatus } = useStore();
  const { message, modal } = AntdApp.useApp();
  const nav = useNavigate();
  const [doc, setDoc] = useState(null);
  const r = rmaById(id);

  if (!r) {
    return <Card><Result status="404" title="RMA not found" extra={<Button onClick={() => nav('/rmas')}>Back to My RMAs</Button>} /></Card>;
  }
  if (r.accountId !== me.accountId) {
    return (
      <Card>
        <Result
          icon={<LockOutlined style={{ color: G.accent }} />}
          title="Not your account's RMA"
          subTitle='Partner Access Control: "The system must restrict the user to viewing only RMAs associated with their own account."'
          extra={<Button type="primary" onClick={() => nav('/rmas')}>Back to My RMAs</Button>}
        >
          <div style={{ display: 'flex', justifyContent: 'center' }}><WbsChips keys={['partnerAccess']} /></div>
        </Result>
      </Card>
    );
  }

  const product = productById(r.productId);
  const centre = centreById(r.serviceCentreId);
  const acc = accountById(r.accountId);
  const approved = !!r.rmaNo;
  const closed = r.status === S.COMPLETE || r.status === S.DECLINED;
  const est = r.service?.estimate;
  const estTotal = est ? (est.parts || 0) + (est.labour || 0) + (est.shipping || 0) : 0;

  const respond = (accept) => {
    modal.confirm({
      title: accept ? 'Accept the estimate?' : 'Decline the estimate?',
      content: accept
        ? `The repair goes ahead and ${money(estTotal, est?.currency || 'USD')} will be invoiced.`
        : 'The unit will be returned unrepaired. You can still message support first.',
      okText: accept ? 'Accept estimate' : 'Decline estimate',
      okButtonProps: accept ? {} : { danger: true },
      onOk: () => {
        if (accept) setStatus(r.id, S.WITH_TECH, 'Customer accepted the estimate');
        else setStatus(r.id, S.AWAIT_CUST, 'Customer declined the estimate');
        message.success(accept ? 'Estimate accepted - the technician has been notified' : 'Estimate declined - CX will arrange the return');
      },
    });
  };

  return (
    <div>
      <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => nav('/rmas')} style={{ padding: 0, marginBottom: 8 }}>My RMAs</Button>
      <PageHeader
        eyebrow={approved ? `Request ${r.reqNo}` : 'RMA request'}
        title={<span>{r.rmaNo || r.reqNo} <StatusTag status={r.status} b2b style={{ verticalAlign: 'middle', marginLeft: 8 }} /></span>}
        desc={`${product?.brand} ${product?.name} · your ref ${r.customerRef || '-'} · raised ${fmtDate(r.createdAt)}`}
        wbs={['b2bLookup', 'partnerAccess', 'comms']}
        extra={approved ? [
          <Button key="pdf" icon={<FilePdfOutlined />} onClick={() => setDoc('rma')}>RMA PDF</Button>,
          acc?.labelEligible ? <Button key="lbl" icon={<PrinterOutlined />} onClick={() => setDoc('label')}>Return label</Button> : null,
        ].filter(Boolean) : null}
      />

      <Card style={{ marginBottom: 16 }}><RmaRail rma={r} /></Card>

      {r.status === S.PENDING ? (
        <Alert style={{ marginBottom: 16 }} type="warning" showIcon icon={<ClockCircleOutlined />}
          message="Under review by inMusic CX"
          description="Your request did not match every automatic approval rule, so an agent is checking it. You will get the RMA number, paperwork and label by email once it is approved." />
      ) : null}
      {r.status === S.DECLINED ? (
        <Alert style={{ marginBottom: 16 }} type="error" showIcon icon={<StopOutlined />}
          message="Request declined"
          description={<span><b>Reason:</b> {r.declineReason}. Reply below with Contact Support if you have more information.</span>} />
      ) : null}
      {r.status === S.APPROVED ? (
        <Alert style={{ marginBottom: 16 }} type="info" showIcon
          message={`Approved - please ship the unit to ${centre?.name}`}
          description={<span>Print the RMA PDF and put it inside the box{acc?.labelEligible ? ', and stick the prepaid label on the parcel' : ''}. Address: {centre?.address}{r.consignmentNo ? ` · consignment ${r.consignmentNo}` : ''}</span>} />
      ) : null}
      {r.status === S.ESTIMATE && est ? (
        <Card style={{ marginBottom: 16, boxShadow: `inset 0 4px 0 ${G.yellow}, 0 6px 18px rgba(0,0,128,.06)` }} title={<span>Out-of-warranty estimate</span>} extra={<PhaseTag phase="Not estimated" />}>
          <Row gutter={[16, 12]} align="middle">
            <Col xs={24} md={14}>
              <Kv rows={[
                ['Parts', money(est.parts, est.currency || 'USD')],
                ['Labour', money(est.labour, est.currency || 'USD')],
                ['Shipping', money(est.shipping, est.currency || 'USD')],
                ['Total', <b key="t" style={{ fontSize: 16 }}>{money(estTotal, est.currency || 'USD')}</b>],
              ]} />
              {r.service?.externalNotes ? <div className="small" style={{ marginTop: 10, color: G.ink2 }}><b>Technician:</b> {r.service.externalNotes}</div> : null}
            </Col>
            <Col xs={24} md={10}>
              <Space wrap>
                <Button type="primary" icon={<CheckOutlined />} onClick={() => respond(true)}>Accept estimate</Button>
                <Button danger icon={<CloseOutlined />} onClick={() => respond(false)}>Decline estimate</Button>
              </Space>
              <div className="muted small" style={{ marginTop: 8 }}>The scope has the Estimate Sent and Awaiting Customer statuses, but no WBS story builds the customer&apos;s reply step yet.</div>
            </Col>
          </Row>
        </Card>
      ) : null}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="RMA details" style={{ marginBottom: 16 }}>
            <div style={{ marginBottom: 14 }}><ProductCell product={product} /></div>
            <Kv rows={[
              ['RMA No.', r.rmaNo || 'Issued on approval'],
              ['Assigned service centre', centre?.name],
              ['SAP reference', r.sapRef || '-'],
              ['Ticket No.', `#${r.ticketNo}`],
              ['Date raised', fmtDate(r.createdAt)],
              ['Date received', fmtDate(r.dateReceived)],
              ['Date completed', fmtDate(r.dateCompleted)],
              ['Customer reference', r.customerRef || '-'],
              ['Brand', r.brand],
              ['Product', r.productName],
              ['Serial number', <SerialText key="s" serial={r.serial} hover={false} />],
              ['Status', <StatusTag key="st" status={r.status} b2b />],
              ['Condition', `${r.received?.condition || r.condition}${r.received ? ' (checked at goods-in)' : ' (as reported)'}`],
              ['Work order', r.workOrder],
              ['Days in system', closed ? 'Closed' : <HeatDays key="h" from={r.dateReceived || r.createdAt} />],
            ]} />
          </Card>
          <Card title="Media" style={{ marginBottom: 16 }}>
            <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>From the service team (inspection photos and videos)</div>
            <MediaStrip items={r.engineerMedia || []} emptyText="No engineer media yet - photos are added during inspection." />
            <div className="small" style={{ fontWeight: 700, margin: '14px 0 6px' }}>Uploaded with your request</div>
            <MediaStrip items={r.media || []} emptyText="None" />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Contact support" style={{ marginBottom: 16 }}>
            <NotesPanel rma={r} mode="retailer" />
          </Card>
          <Card title="Status history">
            <ActivityFeed rma={r} audience="public" />
          </Card>
        </Col>
      </Row>

      <RmaDocumentModal rma={r} open={!!doc} onClose={() => setDoc(null)} kind={doc || 'rma'} />
    </div>
  );
}
