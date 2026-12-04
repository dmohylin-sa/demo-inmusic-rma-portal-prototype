import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Row, Col, Card, Button, Input, Space, Empty } from 'antd';
import {
  CheckCircleOutlined, StopOutlined, SearchOutlined, SafetyCertificateOutlined, LockOutlined,
  BarChartOutlined, ArrowRightOutlined, AppstoreOutlined, FileProtectOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { WbsChips, PhaseTag, ProductThumb } from '../../components/common.jsx';
import { fmtAgo } from '../../lib/format.js';
import { G } from '../../theme.js';

const CAN = [
  'Search the product database (limited partner view)',
  'Download compliance documents needed to import (DoC, certificates, test reports)',
  'Download images, sales decks and spec sheets',
  'See recall notices on products',
];
const CANNOT = [
  'Raise RMAs - the portal denies the request',
  'See embargoed products before their embargo date',
  'See cost, vendor or SAP commercial data',
  'See other partners\' data',
];

export default function DistributorDashboard() {
  const { me, accountById, visibleProducts, myNotifications } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const acc = accountById(me.accountId);
  const products = visibleProducts();

  const updates = useMemo(() => {
    const list = [];
    [...products].sort((a, b) => ((a.lastModified?.at || '') < (b.lastModified?.at || '') ? 1 : -1)).forEach((p) => {
      (p.files?.compliance || []).slice(0, 1).forEach((f) => list.push({ p, f }));
    });
    return list.slice(0, 5);
  }, [products]);

  const matches = q.trim()
    ? products.filter((p) => `${p.brand} ${p.name} ${p.category} ${p.ean}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5)
    : [];
  const notes = myNotifications().slice(0, 3);

  return (
    <div>
      <div className="hero">
        <span className="eyebrow">Distribution partner portal</span>
        <h1>Welcome, {me.name.split(' ')[0]}</h1>
        <div className="sub">
          {acc?.name} - one place for the service, compliance and sales material you need to import and support inMusic products in your territory.
          This replaces the old bespoke documents portal.
        </div>
        <Space wrap style={{ marginTop: 18 }}>
          <Button type="primary" size="large" icon={<AppstoreOutlined />} onClick={() => nav('/products')}>Open product library</Button>
        </Space>
      </div>
      <WbsChips keys={['access', 'partnerAccess', 'compliance', 'rules']} style={{ marginBottom: 6 }} />

      <Row gutter={[16, 16]} style={{ marginTop: 14 }}>
        <Col xs={24} lg={14}>
          <Card title={<span><SearchOutlined /> Find a product</span>} style={{ height: '100%' }}>
            <Input size="large" allowClear prefix={<SearchOutlined />} placeholder="Product name, brand, category or EAN" value={q} onChange={(e) => setQ(e.target.value)} />
            <div style={{ marginTop: 12 }}>
              {q.trim() ? (matches.length ? matches.map((p) => (
                <div key={p.id} className="file-row" style={{ cursor: 'pointer' }} onClick={() => nav(`/products/${p.id}`)}>
                  <ProductThumb product={p} size={36} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800 }}>{p.name}</div>
                    <div className="muted small">{p.brand} · {p.category} · {(p.files?.compliance || []).length} compliance docs</div>
                  </div>
                  <ArrowRightOutlined style={{ color: G.accent }} />
                </div>
              )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No product matches" />) : (
                <div className="small muted">{products.length} products available to your account. Embargoed products appear automatically on their launch date.</div>
              )}
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Your access" style={{ height: '100%' }}>
            {CAN.map((t) => <div key={t} className="small" style={{ display: 'flex', gap: 8, marginBottom: 6 }}><CheckCircleOutlined style={{ color: G.posText, marginTop: 3 }} /><span>{t}</span></div>)}
            <div style={{ height: 8 }} />
            {CANNOT.map((t) => <div key={t} className="small" style={{ display: 'flex', gap: 8, marginBottom: 6 }}><StopOutlined style={{ color: G.neg, marginTop: 3 }} /><span>{t}</span></div>)}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card title={<span><SafetyCertificateOutlined /> Recent compliance document updates</span>} style={{ height: '100%' }}>
            {updates.map(({ p, f }) => (
              <div key={`${p.id}-${f.name}`} className="file-row">
                <span className="icon-chip" style={{ width: 36, height: 36, fontSize: 17, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed, borderRadius: 10 }}><FileProtectOutlined /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</div>
                  <div className="muted small">{p.brand} {p.name} · {f.type} · updated {fmtAgo(p.lastModified?.at)}</div>
                </div>
                <Button size="small" onClick={() => nav(`/products/${p.id}`)}>Open</Button>
              </div>
            ))}
            {notes.length ? (
              <div className="panel small" style={{ marginTop: 12 }}>
                {notes.map((n) => <div key={n.id}><b>{n.title}:</b> {n.text}</div>)}
              </div>
            ) : null}
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title={<span><LockOutlined /> Why no RMAs?</span>} style={{ height: '100%' }}>
            <p style={{ color: G.ink2, marginTop: 0 }}>
              Distributors import goods into their own territory and handle returns and servicing there, at their own cost -
              in-house or through their own 3P service partners. That is why distributor accounts have no RMA rights, and the
              portal rules deny any request from this role.
            </p>
            <Button danger icon={<StopOutlined />} onClick={() => nav('/rma/new')}>Try to request an RMA</Button>
            <div className="muted small" style={{ marginTop: 8 }}>Shows the access rule the portal enforces.</div>
            <WbsChips keys={['rules']} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={12}>
          <Card title={<span><BarChartOutlined /> Own-account reports</span>} extra={<PhaseTag phase="Phase 2" />} style={{ height: '100%' }}>
            <p className="small" style={{ color: G.ink2, marginTop: 0 }}>A limited dashboard for your own account arrives with the Partner Performance Portal story.</p>
            <Button onClick={() => nav('/partner-reports')}>Preview</Button>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Quarterly parts-claim reports (APAC)" extra={<PhaseTag phase="Not estimated" />} style={{ height: '100%' }}>
            <p className="small" style={{ color: G.ink2, marginTop: 0 }}>
              Some APAC distributors claim back the cost of certain parts each quarter by sending a repair report. The scope mentions it,
              but the WBS has no story for it yet - a candidate to add to the estimate.
            </p>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
