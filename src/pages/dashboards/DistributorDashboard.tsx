// The distribution partner's first screen: the product library for its brands, what is new and what peers open most.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Button, Card, Col, Flex, Input, Row } from 'antd';
import { SearchOutlined, ArrowRightOutlined, FileTextOutlined, FireOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { orgOf, visibleFiles } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import ClampText from '../../design/base/components/ClampText';
import { EmptyState, ProductThumb } from '../../components/common';
import { fmtAgo, fmtDate, plural } from '../../lib/format';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default function DistributorDashboard() {
  const { db, me, products } = useStore();
  const nav = useNavigate();
  const { gap } = useDesign();
  const [q, setQ] = useState('');
  if (!me) return null;
  const org = orgOf(db, me);
  const list = products();
  const newest = [...list].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded)).slice(0, 6);
  const files = list
    .flatMap((p) => visibleFiles(me, p).map((f) => ({ f, p })))
    .sort((a, b) => b.f.opens30d - a.f.opens30d)
    .slice(0, 6);
  const totalFiles = list.reduce((n, p) => n + visibleFiles(me, p).length, 0);
  const search = (v: string) => nav(v.trim() ? `/products?q=${encodeURIComponent(v.trim())}` : '/products');

  return (
    <Flex vertical gap={24}>
      <div className="hero">
        <div className="eyebrow">{org ? `${org.name} · distribution partner` : 'Distribution partner'}</div>
        <h1>{greeting()}, {me.name.split(/\s+/)[0]}</h1>
        <div className="sub">
          {plural(list.length, 'product')} and {plural(totalFiles, 'marketing file')} for {org?.brands.length ? org.brands.join(', ') : 'your brands'}
          {org?.territories.length ? `, for ${org.territories.join(' and ')}` : ''}.
        </div>
        <Flex gap={8} wrap style={{ marginTop: 18, maxWidth: 560 }}>
          <Input size="large" allowClear prefix={<SearchOutlined />} placeholder="Search products, SKUs or files" value={q}
            onChange={(e) => setQ(e.target.value)} onPressEnter={() => search(q)} style={{ flex: '1 1 280px' }} aria-label="Search the product library" />
          <Button size="large" type="primary" onClick={() => search(q)}>Search the library</Button>
        </Flex>
      </div>

      <Alert type="info" showIcon
        title="You service units in your own territory"
        description="Distribution partners repair and replace units locally and do not raise RMAs to inMusic. The product library has the marketing and sales material you need for that." />

      <Card title="Newest products" extra={<Button type="link" onClick={() => nav('/products')}>Open the library <ArrowRightOutlined /></Button>}>
        {newest.length ? (
          <Row gutter={[gap, gap]}>
            {newest.map((p) => (
              <Col xs={24} md={12} xl={8} key={p.id}>
                <Flex gap={12} align="center" className="clickable-row" role="link" tabIndex={0} style={{ margin: 0, padding: 10 }}
                  onClick={() => nav(`/products/${p.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') nav(`/products/${p.id}`); }}>
                  <ProductThumb product={p} size={44} />
                  <div style={{ minWidth: 0 }}>
                    <ClampText strong>{p.name}</ClampText>
                    <ClampText className="muted small">{p.brand} · {p.category}</ClampText>
                    <div className="muted small">Added {fmtDate(p.dateAdded)}</div>
                  </div>
                </Flex>
              </Col>
            ))}
          </Row>
        ) : <EmptyState text="No products are released for your brands yet." />}
      </Card>

      <Card title="Most opened marketing files" extra={<span className="muted small">Opens by partners in the last 30 days</span>}>
        {files.length ? (
          <Flex vertical gap={4}>
            {files.map(({ f, p }, i) => (
              <Flex key={`${p.id}-${f.id}`} justify="space-between" align="center" gap={12} wrap className="clickable-row" role="link" tabIndex={0}
                onClick={() => nav(`/products/${p.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') nav(`/products/${p.id}`); }}>
                <Flex gap={10} align="baseline" style={{ minWidth: 0, flex: '1 1 380px' }}>
                  <FileTextOutlined className="muted" />
                  <div style={{ minWidth: 0 }}>
                    <ClampText strong>{f.name}</ClampText>
                    <ClampText className="muted small">{f.kind} · {p.brand} {p.name} · updated {fmtAgo(f.updatedAt)}</ClampText>
                  </div>
                </Flex>
                <span className="nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {i === 0 ? <><FireOutlined style={{ color: 'var(--ant-color-primary)' }} /> <b>Most opened</b> · </> : null}
                  opened {plural(f.opens30d, 'time')}
                </span>
              </Flex>
            ))}
          </Flex>
        ) : <EmptyState text="No marketing files for your brands yet." />}
      </Card>
    </Flex>
  );
}
