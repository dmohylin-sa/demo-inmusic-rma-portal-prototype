import { useMemo, useState } from 'react';
import { Card, Tabs, Input, Select, Table, Space, Tag, Typography, Flex, Alert, App as AntdApp } from 'antd';
import {
  SearchOutlined, FilePdfOutlined, FileExcelOutlined, PlayCircleOutlined, FileTextOutlined, AppstoreOutlined, DownloadOutlined, LockOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { WIKI } from '../../data/seed.js';
import { PageHeader, ProductCell, PhaseTag } from '../../components/common.jsx';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { fmtDate } from '../../lib/format.js';
import { G } from '../../theme.js';

const TYPE_OF = (f, group) => {
  if (group === 'testApps') return 'Test application';
  if (group === 'repairGuides') return f.kind === 'video' ? 'How-to video' : 'Repair guide / FAQ';
  switch (f.type) {
    case 'Service Manuals & Schematics': return 'Service manual / schematic';
    case 'ECNs': return 'ECN';
    case 'BOM (excel files)': return 'BOM';
    case 'Inspection Procedure': return 'Inspection procedure';
    default: return f.type || 'Document';
  }
};

const ICON = (t) => {
  if (t === 'How-to video') return <PlayCircleOutlined />;
  if (t === 'BOM') return <FileExcelOutlined />;
  if (t === 'Test application') return <AppstoreOutlined />;
  if (t === 'Repair guide / FAQ') return <FileTextOutlined />;
  return <FilePdfOutlined />;
};

// Engineering knowledge base: manuals, schematics, test apps, ECNs, BOMs and how-to videos (WBS: Engineering Knowledge Base).
export default function Knowledge() {
  const { state, isEmbargoed, productById } = useStore();
  const { message } = AntdApp.useApp();
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState(null);
  const [productId, setProductId] = useState(null);
  const [type, setType] = useState(null);

  const docs = useMemo(() => state.products.flatMap((p) => ['service', 'testApps', 'repairGuides'].flatMap((g) =>
    (p.files?.[g] || []).map((f) => ({
      key: `${p.id}-${f.name}`, productId: p.id, brand: p.brand, name: f.name, type: TYPE_OF(f, g),
      size: f.size, duration: f.duration, kind: f.kind, embargoed: isEmbargoed(p), embargoDate: p.embargoDate,
    })))), [state.products, isEmbargoed]);

  const types = [...new Set(docs.map((d) => d.type))];
  const brands = [...new Set(state.products.map((p) => p.brand))];
  const rows = docs.filter((d) => {
    const p = productById(d.productId);
    const text = `${d.name} ${d.type} ${p?.name} ${p?.brand}`.toLowerCase();
    return (!q || text.includes(q.toLowerCase())) && (!brand || d.brand === brand) && (!productId || d.productId === productId) && (!type || d.type === type);
  });
  const embargoedCount = docs.filter((d) => d.embargoed).length;
  const activeFilters = (brand ? 1 : 0) + (productId ? 1 : 0) + (type ? 1 : 0);
  const resetFilters = () => { setBrand(null); setProductId(null); setType(null); };

  const columns = [
    {
      title: 'Document', key: 'name',
      render: (_, d) => (
        <Space size={10}>
          <span className="icon-chip" style={{ width: 34, height: 34, fontSize: 16, borderRadius: 10, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed }}>{ICON(d.type)}</span>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontWeight: 700 }}>{d.name}</div>
            <div className="muted small">
              {d.type}{d.size ? ` · ${d.size}` : ''}{d.duration ? ` · ${d.duration}` : ''}
              {d.embargoed ? <Tag style={{ marginLeft: 8, background: G.negMuted, color: G.negPressed, border: 'none' }}><LockOutlined /> Embargoed - internal only</Tag> : null}
            </div>
          </div>
        </Space>
      ),
    },
    { title: 'Product', key: 'p', render: (_, d) => <ProductCell product={productById(d.productId)} /> },
    {
      title: '', key: 'a', align: 'right',
      render: (_, d) => (
        <Typography.Link style={{ fontWeight: 700 }} onClick={() => message.info(`Simulated ${d.kind === 'video' ? 'play' : 'download'}: ${d.name}`)}>
          {d.kind === 'video' ? <><PlayCircleOutlined /> Play</> : <><DownloadOutlined /> Download</>}
        </Typography.Link>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Engineering knowledge base"
        desc="Service manuals, schematics, test applications, ECNs, BOMs and how-to repair videos uploaded by the inMusic tech team - shared with internal and 3P technicians."
        wbs={['engKb', 'techAccess', 'compliance', 'wiki']}
      />
      <Card styles={{ body: { paddingTop: 6 } }}>
        <Tabs items={[
          {
            key: 'docs', label: `Service documents (${docs.length})`,
            children: (
              <>
                {embargoedCount ? (
                  <Alert type="info" showIcon style={{ marginBottom: 14 }}
                    title={`${embargoedCount} technical document(s) belong to products under embargo. Technicians can see them before launch; partners cannot, and marketing assets stay hidden from technicians.`} />
                ) : null}
                {/* One search over the list; brand, product and document type sit behind one Filter button. */}
                <Flex gap={8} align="center" style={{ marginBottom: 14 }}>
                  <Input allowClear prefix={<SearchOutlined />} placeholder="Search manuals, ECNs, videos..." value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 auto', maxWidth: 420 }} />
                  <FilterDrawer activeCount={activeFilters} onReset={resetFilters}>
                    <div>
                      <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Brand</div>
                      <Select allowClear placeholder="All brands" value={brand} onChange={(v) => { setBrand(v); setProductId(null); }} style={{ width: '100%' }} options={brands.map((b) => ({ value: b, label: b }))} />
                    </div>
                    <div>
                      <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Product</div>
                      <Select allowClear showSearch optionFilterProp="label" placeholder="All products" value={productId} onChange={setProductId} style={{ width: '100%' }}
                        options={state.products.filter((p) => !brand || p.brand === brand).map((p) => ({ value: p.id, label: p.name }))} />
                    </div>
                    <div>
                      <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Document type</div>
                      <Select allowClear placeholder="All document types" value={type} onChange={setType} style={{ width: '100%' }} options={types.map((t) => ({ value: t, label: t }))} />
                    </div>
                  </FilterDrawer>
                </Flex>
                <Table rowKey="key" columns={columns} dataSource={rows} pagination={{ pageSize: 10, showSizeChanger: false }} scroll={{ x: 720 }}
                  locale={{ emptyText: 'No documents match these filters' }} />
              </>
            ),
          },
          {
            key: 'wiki', label: <span>Repair Wiki <PhaseTag phase="Phase 2" style={{ marginLeft: 4 }} /></span>,
            children: (
              <>
                <Alert type="warning" showIcon style={{ marginBottom: 14 }}
                  title="Preview - Phase 2 in the WBS (Engineering Knowledge Base (Wiki))"
                  description="A searchable Wiki of global repair standards with video content and guided procedures. Shown here so the team can see where it would sit." />
                {WIKI.map((w) => (
                  <div className="file-row" key={w.id}>
                    <span className="icon-chip" style={{ width: 36, height: 36, fontSize: 17, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed, borderRadius: 10 }}>
                      {w.kind === 'video' ? <PlayCircleOutlined /> : <FileTextOutlined />}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{w.title}</div>
                      <div className="muted small">Updated {fmtDate(w.updated)}</div>
                    </div>
                    <Space wrap size={4}>{w.tags.map((t) => <Tag key={t} style={{ background: 'var(--ant-color-fill-secondary)', color: G.ink2, border: 'none' }}>{t}</Tag>)}</Space>
                  </div>
                ))}
              </>
            ),
          },
        ]} />
      </Card>
    </div>
  );
}
