import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Row, Col, Input, Select, Button, Tag, Space, Segmented, Table, Modal, Form, InputNumber, Alert, Empty, Flex, App as AntdApp } from 'antd';
import { SearchOutlined, PlusOutlined, CloudUploadOutlined, AppstoreOutlined, UnorderedListOutlined, EyeInvisibleOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useViewState } from '../../store/useViewState.js';
import { PageHeader, ProductThumb } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { PRODUCT_CATEGORIES } from '../../data/constants.js';
import { fmtDate } from '../../lib/format.js';
import { G } from '../../theme.js';

const STAFF = ['cx', 'tech', 'admin', 'manager'];

export function ProductTags({ product, staff, isEmbargoed }) {
  const dnr = Object.entries(product.dnr || {}).filter(([, v]) => v).map(([k]) => k);
  return (
    <Space size={[4, 4]} wrap>
      {product.recall?.active ? <Tag style={{ background: G.negMuted, color: G.negPressed, border: 'none' }}>Recall</Tag> : null}
      {staff && dnr.length ? <Tag style={{ background: G.warnMuted, color: 'var(--ant-color-text-heading)', border: 'none' }}>DNR: {dnr.join(', ')}</Tag> : null}
      {product.eol ? <Tag style={{ background: G.bgMuted, color: G.ink2, border: 'none' }}>EOL</Tag> : null}
      {staff && isEmbargoed(product) ? <Tag style={{ background: G.yellowMuted, color: G.ink, border: 'none' }}><EyeInvisibleOutlined /> Embargoed until {fmtDate(product.embargoDate)}</Tag> : null}
    </Space>
  );
}

export default function ProductList() {
  const { state, me, visibleProducts, isEmbargoed, createProduct, accountById } = useStore();
  const { message } = AntdApp.useApp();
  const nav = useNavigate();
  const { gap } = useDesign();
  const [q, setQ] = useViewState('products.q', '');
  const [brand, setBrand] = useViewState('products.brand', null);
  const [cat, setCat] = useViewState('products.cat', null);
  const [view, setView] = useViewState('products.view', 'grid');
  const [adding, setAdding] = useState(false);
  const [form] = Form.useForm();
  const staff = STAFF.includes(me.role);
  const partner = me.role === 'retailer' || me.role === 'distributor';
  const products = visibleProducts();
  const acc = me.accountId ? accountById(me.accountId) : null;

  const rows = useMemo(() => products.filter((p) => {
    if (brand && p.brand !== brand) return false;
    if (cat && p.category !== cat) return false;
    const n = q.trim().toLowerCase();
    if (!n) return true;
    return `${p.brand} ${p.name} ${p.category} ${p.ean} ${p.sku} ${staff ? p.engineeringCode : ''}`.toLowerCase().includes(n);
  }), [products, brand, cat, q, staff]);

  const brands = [...new Set(products.map((p) => p.brand))].sort();
  const activeFilters = (brand ? 1 : 0) + (cat ? 1 : 0);
  const resetFilters = () => { setBrand(null); setCat(null); };
  const title = partner ? 'Product library' : 'Product database';
  const desc = {
    retailer: 'Marketing and sales material for the products inMusic supplies to you - images, sales decks and spec sheets to download.',
    distributor: 'Search a product and download the compliance documents needed to import it, plus images and sales material.',
    cx: 'Product information for handling returns: SKUs, accessories, DNR and recall flags, service and compliance documents. Cost and vendor data are restricted.',
    tech: 'Basic product information, images, service documents and parts lists. No vendor or cost information for this role.',
    admin: 'The foundation of the portal: parent SKUs, regional SAP SKUs, EANs, serial formats, cost and trade prices, DNR per territory, embargo dates and all files.',
    manager: 'Read access to the product database; department admins manage the files in their own area (e.g. Compliance uploads certificates).',
  }[me.role];

  const addProduct = (v) => {
    const sku = v.sku.toUpperCase().replace(/\s+/g, '');
    const id = createProduct({
      brand: v.brand, name: v.name, short: v.name, category: v.category, pid: v.pid, sku, ean: v.ean || '-', engineeringCode: v.engineeringCode || '-',
      sapMaterialDesc: `${v.brand} ${v.name}`.toUpperCase(), plants: ['1010'], vendor: 'To be set', countryOfOrigin: 'CN', internalBattery: false,
      serialFormat: 'inMusic', accessories: ['User Manual'], dnr: { USA: false, Canada: false, Europe: false, Japan: false }, eol: false, supersededBy: null,
      recall: null, embargoDate: null, keyDealers: [], repairability: 2, weightKg: 0, dims: '-', launchDate: null,
      cost: { USA: v.cost || 0, Canada: v.cost || 0, Europe: v.cost || 0, Japan: v.cost || 0 },
      trade: { USA: v.trade || 0, Canada: v.trade || 0, Europe: v.trade || 0, Japan: v.trade || 0 },
      sapSkus: { USA: `${sku}-US`, CA: `${sku}-CA`, UK: `${sku}-UK`, EU: `${sku}-EU`, JP: `${sku}-JP`, AU: `${sku}-AU` },
      bStockMat: `${sku}-BS`, bStockRepairMat: `${sku}-BSR`, hsCode: '-', euCommodity: '-',
      files: { service: [], testApps: [], repairGuides: [], compliance: [], marketing: [] }, parts: [],
    });
    setAdding(false);
    form.resetFields();
    message.success(`${v.name} added to the product database`);
    nav(`/products/${id}`);
  };

  return (
    <div>
      <PageHeader
        title={title}
        desc={desc}
        wbs={partner ? ['partnerAccess', 'compliance'] : me.role === 'tech' ? ['productDb', 'techAccess', 'engKb'] : ['productDb', 'compliance']}
        extra={me.role === 'admin' ? [
          <Button key="i" icon={<CloudUploadOutlined />} onClick={() => message.info('Simulated: CSV import of products validates each row against the product template, then creates or updates parent SKUs.')}>Import CSV</Button>,
          <Button key="a" type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>Add product</Button>,
        ] : null}
      />

      <Flex vertical gap={24}>
        {partner ? (
          <Alert type="info" showIcon icon={<EyeInvisibleOutlined />}
            title="Embargoed products are hidden until their embargo date"
            description={me.role === 'retailer'
              ? `Showing products for the brands inMusic supplies to ${acc?.name}. Unreleased products and their documents appear automatically on the launch date.`
              : 'Unreleased products and their documents appear automatically on the embargo date, so nothing leaks before launch.'} />
        ) : null}

        <Card>
          <Flex justify="space-between" align="center" gap={12} wrap>
            <Input allowClear size="large" prefix={<SearchOutlined />} placeholder="Name, brand, SKU, EAN" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 260px', maxWidth: 420 }} />
            <Flex gap={8} align="center">
              <FilterDrawer activeCount={activeFilters} onReset={resetFilters}>
                <div>
                  <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Brand</div>
                  <Select allowClear style={{ width: '100%' }} placeholder="All brands" value={brand} onChange={setBrand} options={brands.map((b) => ({ value: b, label: b }))} />
                </div>
                <div>
                  <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Category</div>
                  <Select allowClear style={{ width: '100%' }} placeholder="All categories" value={cat} onChange={setCat} options={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
                </div>
              </FilterDrawer>
              <Segmented value={view} onChange={setView} options={[{ value: 'grid', icon: <AppstoreOutlined /> }, { value: 'table', icon: <UnorderedListOutlined /> }]} />
            </Flex>
          </Flex>
        </Card>

        {!rows.length ? <Card><Empty description="No products match" /></Card> : view === 'grid' ? (
          <Row gutter={[gap, gap]}>
            {rows.map((p) => (
              <Col xs={24} md={12} xl={8} key={p.id}>
                <Card hoverable onClick={() => nav(`/products/${p.id}`)} style={{ height: '100%' }} styles={{ body: { padding: 16 } }}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <ProductThumb product={p} size={52} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>{p.name}</div>
                      <div className="muted small" style={{ fontWeight: 600 }}>{p.brand} · {p.category}</div>
                      <div style={{ marginTop: 8 }}><ProductTags product={p} staff={staff} isEmbargoed={isEmbargoed} /></div>
                    </div>
                  </div>
                  <div className="small" style={{ marginTop: 12, color: G.ink2, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    {me.role !== 'tech' ? <span>{p.files?.marketing?.length || 0} marketing</span> : null}
                    {me.role !== 'retailer' ? <span>{p.files?.compliance?.length || 0} compliance</span> : null}
                    {['tech', 'admin', 'cx', 'distributor'].includes(me.role) ? <span>{p.files?.service?.length || 0} service docs</span> : null}
                    {me.role === 'admin' ? <span className="mono">{p.sku}</span> : null}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        ) : (
          <Card styles={{ body: { padding: 0 } }}>
            <Table
              className="clickable-rows" rowKey="id" dataSource={rows} pagination={false} scroll={{ x: 820 }}
              onRow={(p) => ({ onClick: () => nav(`/products/${p.id}`) })}
              columns={[
                { title: 'Product', key: 'p', render: (_, p) => <Space><ProductThumb product={p} size={34} /><div><b>{p.name}</b><div className="muted small">{p.brand}</div></div></Space> },
                { title: 'Category', dataIndex: 'category' },
                staff ? { title: 'Parent SKU', dataIndex: 'sku', render: (v) => <span className="mono">{v}</span> } : null,
                { title: 'EAN', dataIndex: 'ean', render: (v) => <span className="mono">{v}</span> },
                me.role === 'admin' ? { title: 'Cost (US)', key: 'c', render: (_, p) => `$${p.cost?.USA ?? '-'}` } : null,
                { title: 'Flags', key: 'f', render: (_, p) => <ProductTags product={p} staff={staff} isEmbargoed={isEmbargoed} /> },
              ].filter(Boolean)}
            />
          </Card>
        )}
      </Flex>

      <Modal open={adding} onCancel={() => setAdding(false)} title="Add a parent product" okText="Create product" onOk={() => form.submit()} width={620}>
        <p className="small" style={{ color: G.ink2 }}>Creates the parent SKU. Regional SAP SKUs, B-Stock materials and files can be completed on the product page (or imported by CSV).</p>
        <Form form={form} layout="vertical" onFinish={addProduct} requiredMark={false} initialValues={{ brand: 'Akai Professional', category: 'MIDI Controller' }}>
          <Row gutter={12}>
            <Col xs={24} md={12}><Form.Item name="brand" label="Brand" rules={[{ required: true }]}><Select options={[...new Set(state.products.map((p) => p.brand))].map((b) => ({ value: b, label: b }))} /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="name" label="Product name (SAP region free)" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="category" label="Category" rules={[{ required: true }]}><Select options={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))} /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="sku" label="Parent SKU" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item name="pid" label="Serial product ID (4 digits)" rules={[{ required: true, pattern: /^\d{4}$/, message: '4 digits' }]}><Input maxLength={4} /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item name="ean" label="EAN"><Input /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item name="engineeringCode" label="Engineering code"><Input /></Form.Item></Col>
            <Col xs={12} md={12}><Form.Item name="cost" label="Cost price $ (all territories)"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col xs={12} md={12}><Form.Item name="trade" label="Trade price $"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
