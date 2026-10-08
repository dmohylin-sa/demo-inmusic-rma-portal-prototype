import { useNavigate } from 'react-router-dom';
import { Row, Col, Card, Table, Button, Empty, Space } from 'antd';
import { InboxOutlined, CheckCircleOutlined, UserSwitchOutlined, AlertOutlined, ScanOutlined, LockOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { S } from '../../data/constants.js';
import MetricCard from '../../components/MetricCard.jsx';
import { WbsChips, ProductCell, SerialText, StatusTag, HeatDays } from '../../components/common.jsx';
import { dayjs, fmtDate, fmtDateTime } from '../../lib/format.js';
import { G } from '../../theme.js';

// Goods-in overview: what is on its way, what arrived, what still needs a technician.
export default function GoodsInDashboard() {
  const { me, visibleRmas, productById, centreById, userById } = useStore();
  const nav = useNavigate();
  const centre = centreById(me.centreId);
  const rmas = visibleRmas();
  const expected = rmas.filter((r) => r.status === S.APPROVED);
  const receivedToday = rmas.filter((r) => r.dateReceived && dayjs(r.dateReceived).isSame(dayjs(), 'day'));
  const waitingTech = rmas.filter((r) => r.status === S.RECEIVED && !r.techId);
  const weekAgo = dayjs().subtract(7, 'day');
  const discrepancies = rmas.filter((r) => {
    const at = r.received?.at || r.dateReceived;
    return r.received?.discrepancies?.length > 0 && at && dayjs(at).isAfter(weekAgo);
  });
  const recent = rmas.filter((r) => r.dateReceived).sort((a, b) => (a.dateReceived < b.dateReceived ? 1 : -1)).slice(0, 6);

  return (
    <div>
      <div className="hero" style={{ marginBottom: 20 }}>
        <span className="eyebrow">Warehouse goods-in · {centre?.name}</span>
        <h1>Good to see you, {me.name.split(' ')[0]}</h1>
        <div className="sub">
          Scan parcels in, check each unit against its RMA request, book it to a location and hand it to a technician.
          This role gets a simplified receiving screen only.
        </div>
        <Space style={{ marginTop: 16 }} wrap>
          <Button type="primary" size="large" icon={<ScanOutlined />} onClick={() => nav('/goods-in')}>Scan &amp; receive</Button>
        </Space>
      </div>
      <WbsChips keys={['goodsInAccess', 'receipt', 'verify', 'assign']} style={{ marginBottom: 16 }} />

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Expected deliveries" value={expected.length} sub="Approved, awaiting delivery" tone="primary" icon={<InboxOutlined />} /></Col>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Received today" value={receivedToday.length} sub={dayjs().format('dddd DD MMM')} icon={<CheckCircleOutlined />} tone="pos" /></Col>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Waiting for a technician" value={waitingTech.length} sub="Received, not yet assigned" icon={<UserSwitchOutlined />} tone={waitingTech.length ? 'warn' : 'neutral'} /></Col>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Discrepancies this week" value={discrepancies.length} sub="Flagged to the CX team" icon={<AlertOutlined />} tone={discrepancies.length ? 'neg' : 'neutral'} /></Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card title="Expected deliveries" extra={<span className="muted small">{expected.length} parcel(s) on the way</span>}>
            <Table
              rowKey="id"
              size="small"
              dataSource={expected}
              pagination={false}
              scroll={{ x: 640 }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing on the way" /> }}
              columns={[
                { title: 'RMA', key: 'ref', render: (_, r) => <b style={{ color: G.accentPressed }}>{r.rmaNo}</b> },
                { title: 'Product', key: 'p', render: (_, r) => <ProductCell product={productById(r.productId)} /> },
                { title: 'From', key: 'acc', render: (_, r) => <div><div style={{ fontWeight: 600 }}>{r.accountName}</div><div className="muted small">{r.consignmentNo || 'Customer ships'}</div></div> },
                { title: 'Approved', key: 'a', render: (_, r) => <span className="small">{fmtDate(r.approvedAt)}</span> },
                { title: '', key: 'act', align: 'right', render: (_, r) => <Button type="primary" ghost size="small" icon={<ScanOutlined />} onClick={() => nav(`/goods-in?rma=${r.id}`)}>Receive</Button> },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={<span><LockOutlined /> Restricted for this role</span>} style={{ height: '100%' }}>
            <p style={{ marginTop: 0, color: G.ink2 }}>
              WBS, Warehouse Goods-In Access Control: <i>&quot;The system must restrict this role from accessing financial, technical repair, or product database information.&quot;</i>
            </p>
            <ul style={{ paddingLeft: 18, color: G.ink2, margin: 0 }}>
              <li>No costs, prices or margins</li>
              <li>No repair records, fault diagnosis or service notes</li>
              <li>No product database or service documents</li>
              <li>Only RMAs routed to {centre?.name?.replace('inMusic ', '')}</li>
            </ul>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="Received, waiting for a technician">
            {waitingTech.length ? waitingTech.map((r) => (
              <div className="file-row" key={r.id}>
                <ProductCell product={productById(r.productId)} sub={r.rmaNo} />
                <div style={{ flex: 1 }} />
                <HeatDays from={r.dateReceived} />
                <Button size="small" type="primary" icon={<ArrowRightOutlined />} onClick={() => nav(`/goods-in?rma=${r.id}`)}>Assign</Button>
              </div>
            )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Every received unit has a technician" />}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Recently received">
            {recent.length ? recent.map((r) => (
              <div className="file-row" key={r.id}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{r.rmaNo} · {r.productName}</div>
                  <div className="muted small">{fmtDateTime(r.dateReceived)} · {r.receivedBy}{r.location ? ` · ${r.location}` : ''}{r.techId ? ` · ${userById(r.techId)?.name}` : ''}</div>
                  <div className="small"><SerialText serial={r.serial} hover={false} /></div>
                </div>
                <StatusTag status={r.status} />
              </div>
            )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No receipts yet" />}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
