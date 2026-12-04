import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Row, Col, Card, Button, Space, Empty } from 'antd';
import {
  UnorderedListOutlined, ClockCircleOutlined, CarOutlined, CheckCircleOutlined, PlusCircleOutlined,
  CloudUploadOutlined, PrinterOutlined, FileTextOutlined, AppstoreOutlined, ArrowRightOutlined, BellOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import MetricCard from '../../components/MetricCard.jsx';
import { WbsChips, StatusTag, ProductThumb } from '../../components/common.jsx';
import { RmaTable, RmaDocumentModal } from '../../components/rma.jsx';
import { S, OPEN_STATUSES } from '../../data/constants.js';
import { daysSince, fmtAgo, fmtDate, money } from '../../lib/format.js';
import { G } from '../../theme.js';

export default function RetailerDashboard() {
  const { me, accountById, visibleRmas, productById, visibleProducts, myNotifications } = useStore();
  const nav = useNavigate();
  const [doc, setDoc] = useState(null);
  const acc = accountById(me.accountId);
  const rows = visibleRmas();
  const open = rows.filter((r) => OPEN_STATUSES.includes(r.status));
  const pending = rows.filter((r) => r.status === S.PENDING);
  const awaiting = rows.filter((r) => r.status === S.APPROVED);
  const done30 = rows.filter((r) => r.status === S.COMPLETE && daysSince(r.dateCompleted) <= 30);
  const actions = rows.filter((r) => r.status === S.APPROVED || r.status === S.ESTIMATE);
  const recent = [...rows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 5);
  const notes = myNotifications().slice(0, 4);
  const marketing = visibleProducts().filter((p) => (acc?.brands || []).includes(p.brand) && p.files?.marketing?.length).slice(0, 3);

  return (
    <div>
      <div className="hero">
        <span className="eyebrow">Retail partner portal</span>
        <h1>Welcome back, {me.name.split(' ')[0]}</h1>
        <div className="sub">
          {acc?.name} - raise returns in a minute, track every unit you sent back and talk to inMusic CX without email threads.
          {acc?.repairRights ? ' Your account has repair rights, so requests that pass the checks are approved instantly.' : ' Requests from your account are reviewed by a CX agent.'}
        </div>
        <Space wrap style={{ marginTop: 18 }}>
          <Button type="primary" size="large" icon={<PlusCircleOutlined />} onClick={() => nav('/rma/new')}>New RMA request</Button>
          <Button size="large" icon={<CloudUploadOutlined />} onClick={() => nav('/rma/bulk')} ghost>Bulk upload (CSV)</Button>
        </Space>
      </div>
      <WbsChips keys={['access', 'partnerAccess', 'singleRma', 'bulkRma', 'b2bLookup']} style={{ marginBottom: 6 }} />

      <Row gutter={[16, 16]} style={{ marginTop: 14 }}>
        <Col xs={12} lg={6}><MetricCard label="Open RMAs" value={open.length} sub="across all your stores" icon={<UnorderedListOutlined />} tone="primary" onClick={() => nav('/rmas')} /></Col>
        <Col xs={12} lg={6}><MetricCard label="Pending approval" value={pending.length} sub="under review by inMusic CX" icon={<ClockCircleOutlined />} tone="warn" onClick={() => nav('/rmas')} /></Col>
        <Col xs={12} lg={6}><MetricCard label="Awaiting delivery" value={awaiting.length} sub="approved - ship these units" icon={<CarOutlined />} tone="neutral" onClick={() => nav('/rmas')} /></Col>
        <Col xs={12} lg={6}><MetricCard label="Completed (30 days)" value={done30.length} sub="repaired, replaced or credited" icon={<CheckCircleOutlined />} tone="pos" onClick={() => nav('/rmas')} /></Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <Card title="Needs your action" extra={<span className="muted small">{actions.length} item(s)</span>} style={{ height: '100%' }}>
            {actions.length ? actions.map((r) => {
              const p = productById(r.productId);
              const est = r.service?.estimate;
              return (
                <div key={r.id} className="file-row" style={{ flexWrap: 'wrap' }}>
                  <ProductThumb product={p} size={38} />
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ fontWeight: 800 }}>{r.rmaNo} <span className="muted small" style={{ fontWeight: 600 }}>· {p?.name}</span></div>
                    <div className="small" style={{ color: G.ink2 }}>
                      {r.status === S.APPROVED
                        ? `Approved ${fmtAgo(r.approvedAt)} - print the paperwork and ship to the service centre.`
                        : `Out-of-warranty estimate: ${money((est?.parts || 0) + (est?.labour || 0) + (est?.shipping || 0), est?.currency || 'USD')} - accept or decline.`}
                    </div>
                  </div>
                  <StatusTag status={r.status} b2b />
                  {r.status === S.APPROVED ? (
                    <Button icon={<PrinterOutlined />} onClick={() => setDoc(r)}>Paperwork</Button>
                  ) : (
                    <Button type="primary" icon={<FileTextOutlined />} onClick={() => nav(`/rmas/${r.id}`)}>Respond</Button>
                  )}
                </div>
              );
            }) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing waiting on you" />}
          </Card>
        </Col>
        <Col xs={24} lg={9}>
          <Card title={<span><BellOutlined /> Latest updates</span>} style={{ height: '100%' }}>
            {notes.length ? notes.map((n) => (
              <div key={n.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--ant-color-fill-tertiary)', cursor: n.rmaId ? 'pointer' : 'default' }} onClick={() => n.rmaId && nav(`/rmas/${n.rmaId}`)}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{n.title}</div>
                <div className="small" style={{ color: G.ink2 }}>{n.text}</div>
                <div className="muted small">{fmtAgo(n.at)}</div>
              </div>
            )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No updates" />}
            <div className="muted small" style={{ marginTop: 10 }}>Every status change also emails you through the Freshdesk ticket.</div>
          </Card>
        </Col>
      </Row>

      <Card title="Recent RMAs" style={{ marginTop: 16 }} extra={<Button type="link" onClick={() => nav('/rmas')}>All my RMAs <ArrowRightOutlined /></Button>}>
        <RmaTable rows={recent} audience="b2b" onOpen={(r) => nav(`/rmas/${r.id}`)} pageSize={5} />
      </Card>

      <Card title={<span><AppstoreOutlined /> Marketing and sales material</span>} style={{ marginTop: 16 }}
        extra={<Button type="link" onClick={() => nav('/products')}>Product library <ArrowRightOutlined /></Button>}>
        <p className="small" style={{ color: G.ink2, marginTop: 0 }}>Images, sales decks and spec sheets for the brands inMusic supplies to {acc?.name}. Unreleased products stay hidden until their embargo date.</p>
        <Row gutter={[12, 12]}>
          {marketing.map((p) => (
            <Col xs={24} md={8} key={p.id}>
              <Card hoverable onClick={() => nav(`/products/${p.id}`)} styles={{ body: { padding: 14 } }}>
                <Space size={12}>
                  <ProductThumb product={p} size={44} />
                  <div>
                    <div style={{ fontWeight: 800 }}>{p.name}</div>
                    <div className="muted small">{p.brand} · {p.files.marketing.length} files · updated {fmtDate(p.lastModified?.at)}</div>
                  </div>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      <RmaDocumentModal rma={doc} open={!!doc} onClose={() => setDoc(null)} kind="rma" />
    </div>
  );
}
