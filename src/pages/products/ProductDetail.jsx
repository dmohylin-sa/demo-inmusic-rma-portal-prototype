import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Card, Row, Col, Tabs, Button, Result, Switch, Select, DatePicker, Checkbox, Table, Space, Modal, Input, Upload, Alert, Tag, Flex, App as AntdApp,
} from 'antd';
import {
  ArrowLeftOutlined, WarningOutlined, EyeInvisibleOutlined, UploadOutlined, LockOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { ProductThumb, Kv, FileList, PhaseTag, WbsChips, WbsOnly } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { ProductTags } from './ProductList.jsx';
import { makeSerial, prettySerial } from '../../lib/serial.js';
import { dayjs, fmtDate, fmtDateTime, money } from '../../lib/format.js';
import { G } from '../../theme.js';

const TERRITORIES = ['USA', 'Canada', 'Europe', 'Japan'];
const KEY_DEALERS = ['Costco', 'Guitar Centre', 'Sweeter Water', 'Thomann', 'Amazon'];
const REPAIR_HOURS = { 1: 0.75, 2: 2, 3: 3.5 };
const LABOUR_RATE = { USA: 60, Canada: 62, Europe: 55, Japan: 58 };
const REPAIRABILITY = { 1: '1 - 0-1 hours', 2: '2 - 1-3 hours', 3: '3 - 3+ hours' };

// Back-end margin analysis hint: repair cost (labour by repairability + average part) vs cost price.
function repairEstimate(p, territory) {
  const parts = p.parts || [];
  const avgPart = parts.length ? parts.reduce((s, x) => s + (x.cost || 0), 0) / parts.length : 0;
  const cost = REPAIR_HOURS[p.repairability || 2] * LABOUR_RATE[territory] + avgPart;
  const price = p.cost?.[territory] || 0;
  const pct = price ? Math.round((cost / price) * 100) : 0;
  return { cost: Math.round(cost), pct, suggestDnr: pct >= 40 };
}

export default function ProductDetail() {
  const { id } = useParams();
  const { state, me, productById, isEmbargoed, updateProduct } = useStore();
  const { message } = AntdApp.useApp();
  const nav = useNavigate();
  const { gap } = useDesign();
  const [showRecall, setShowRecall] = useState(false);
  const [upload, setUpload] = useState(null); // { area: 'service' | 'compliance' }
  const [upName, setUpName] = useState('');
  const [upType, setUpType] = useState('');
  const p = productById(id);
  const role = me.role;
  const partner = role === 'retailer' || role === 'distributor';

  if (!p) return <Card><Result status="404" title="Product not found" extra={<Button onClick={() => nav('/products')}>Back to products</Button>} /></Card>;
  const embargoed = isEmbargoed(p);
  if (partner && embargoed) {
    return (
      <Card>
        <Result icon={<EyeInvisibleOutlined style={{ color: G.accent }} />} title="Not available"
          subTitle="This product is not available to partners yet. Pages and documents are hidden until the embargo date."
          extra={<Button type="primary" onClick={() => nav('/products')}>Back to the product library</Button>}>
          <div style={{ display: 'flex', justifyContent: 'center' }}><WbsChips keys={['compliance', 'partnerAccess']} /></div>
        </Result>
      </Card>
    );
  }

  const isAdmin = role === 'admin';
  const staff = ['cx', 'tech', 'admin', 'manager'].includes(role);
  const canUploadService = isAdmin || (role === 'manager' && me.dept === 'Service');
  const canUploadCompliance = isAdmin || (role === 'manager' && me.dept === 'Compliance');
  const open = (f) => message.info(`Simulated ${f.kind === 'video' ? 'video playback' : 'download'}: ${f.name}`);
  const files = p.files || { service: [], testApps: [], repairGuides: [], compliance: [], marketing: [] };
  const superseded = p.supersededBy ? productById(p.supersededBy) : null;
  const dnrList = Object.entries(p.dnr || {}).filter(([, v]) => v).map(([k]) => k);

  const saveUpload = () => {
    if (!upName.trim()) return;
    const area = upload.area;
    const entry = { name: upName.trim(), type: upType || (area === 'compliance' ? 'Certificates & Reports' : 'Service Manuals & Schematics'), size: '-' };
    updateProduct(p.id, { files: { ...files, [area]: [...(files[area] || []), entry] } });
    message.success(`${entry.name} uploaded to ${area === 'compliance' ? 'Compliance' : 'Service files'}`);
    setUpload(null);
    setUpName('');
    setUpType('');
  };

  // ---------------- tabs
  // Primary record first at full width; the smaller panels follow below it, never beside it.
  const overview = (
    <Flex vertical gap={gap}>
      <Card title="Product information">
        <Kv rows={[
          ['Brand', p.brand],
          ['Product name', p.name],
          ['Category', p.category],
          ['EAN', <span key="e" className="mono">{p.ean}</span>],
          staff ? ['Engineering code', <span key="ec" className="mono">{p.engineeringCode}</span>] : null,
          staff ? ['Parent SKU', <span key="sk" className="mono">{p.sku}</span>] : null,
          ['Launch date', fmtDate(p.launchDate)],
          ['Internal battery', p.internalBattery ? 'Yes' : 'No'],
          ['Weight', p.weightKg ? `${p.weightKg} kg` : '-'],
          ['Dimensions (W x L x H)', p.dims],
          staff ? ['Serial format', p.serialFormat === 'inMusic' ? <span key="sf">inMusic format · sample <span className="mono">{prettySerial(makeSerial(p.pid, 6, 66))}</span></span> : 'Other format (excluded from automation rules)'] : null,
          p.eol ? ['Lifecycle', <span key="l">End of life{superseded ? <> · superseded by <a onClick={() => nav(`/products/${superseded.id}`)}>{superseded.name}</a></> : ''}</span>] : null,
          staff ? ['Date added', fmtDate(p.dateAdded)] : null,
          staff ? ['Last modified', `${fmtDateTime(p.lastModified?.at)} by ${p.lastModified?.by || '-'}`] : null,
        ]} />
      </Card>
      <Card title="What comes in the box">
        <Space size={[6, 6]} wrap>
          {(p.accessories || []).map((a) => <Tag key={a} style={{ background: G.bg2, color: G.ink2, border: 'none' }}>{a}</Tag>)}
        </Space>
        <div className="muted small" style={{ marginTop: 10 }}>Shown as a hint on the RMA form so customers know what to send back.</div>
      </Card>
      {staff ? (
        <Card title="Service flags">
          <Kv rows={[
            ['Do Not Repair', dnrList.length ? dnrList.join(', ') : 'Repairable in all territories'],
            ['Repairability', REPAIRABILITY[p.repairability] || '-'],
            ['Recall', p.recall?.active ? 'Active recall notice' : 'None'],
            ['Embargo', p.embargoDate ? `${embargoed ? 'Until' : 'Lifted'} ${fmtDateTime(p.embargoDate)}` : 'None'],
          ]} />
        </Card>
      ) : null}
    </Flex>
  );

  const commercialReadOnly = role !== 'admin';
  const showCost = role === 'admin' || role === 'manager';
  // Identifiers, prices, DNR switches and lifecycle settings are different kinds of block: stacked, each full width.
  const commercial = (
    <Flex vertical gap={gap}>
      <Card title="SAP and identifiers">
        <Kv rows={[
          ['SAP material description', p.sapMaterialDesc],
          ...Object.entries(p.sapSkus || {}).map(([k, v]) => [`SAP SKU - ${k}`, <span key={k} className="mono">{v}</span>]),
          ['B-Stock SAP MAT', <span key="bs" className="mono">{p.bStockMat}</span>],
          ['B-Stock repair MAT', <span key="bsr" className="mono">{p.bStockRepairMat}</span>],
          ['Plant locations', (p.plants || []).join(', ')],
          showCost ? ['Vendor', p.vendor] : null,
          showCost ? ['Country of origin', p.countryOfOrigin] : null,
          ['HS code', p.hsCode],
          ['EU commodity code', p.euCommodity],
        ]} />
        {role === 'cx' ? <div className="muted small" style={{ marginTop: 10 }}><LockOutlined /> Vendor, cost and trade prices are restricted for CX agents.</div> : null}
      </Card>
      {showCost ? (
        <Card title="Cost and trade price per territory">
          <Table size="small" pagination={false} rowKey="t" scroll={{ x: 'max-content' }} dataSource={TERRITORIES.map((t) => ({ t, ...repairEstimate(p, t) }))}
            columns={[
              { title: 'Territory', dataIndex: 't' },
              { title: 'Cost price', key: 'c', render: (_, r) => money(p.cost?.[r.t]) },
              { title: 'Trade price', key: 'tr', render: (_, r) => money(p.trade?.[r.t]) },
              { title: 'Typical repair', key: 'rc', render: (_, r) => <span>{money(r.cost)} <span className="muted small">({r.pct}% of cost)</span></span> },
            ]} />
          <div className="small" style={{ marginTop: 10, color: G.ink2, maxWidth: '75ch' }}>
            <InfoCircleOutlined style={{ color: G.accent }} /> Typical repair = labour by repairability ({REPAIR_HOURS[p.repairability || 2]} h) x territory rate + average part cost.
            At 40% of cost price or more the back end suggests Do Not Repair. Full margin analysis per RMA is <PhaseTag phase="Phase 2" style={{ marginLeft: 4 }} />
          </div>
        </Card>
      ) : null}
      <Card title="Do Not Repair per territory" extra={commercialReadOnly ? <span className="muted small">read-only</span> : null}>
        {TERRITORIES.map((t) => {
          const est = repairEstimate(p, t);
          return (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--ant-color-fill-tertiary)' }}>
              <b style={{ width: 70 }}>{t}</b>
              <Switch checked={!!p.dnr?.[t]} disabled={commercialReadOnly} checkedChildren="DNR" unCheckedChildren="Repair"
                onChange={(v) => { updateProduct(p.id, { dnr: { ...p.dnr, [t]: v } }); message.success(`${p.name}: ${v ? 'Do Not Repair' : 'repairable'} in ${t}`); }} />
              {showCost && est.suggestDnr && !p.dnr?.[t] ? <Tag style={{ background: G.warnMuted, color: 'var(--ant-color-text-heading)', border: 'none' }}>Suggested DNR ({est.pct}%)</Tag> : null}
            </div>
          );
        })}
        <div className="muted small" style={{ marginTop: 8 }}>A DNR product sends new RMAs to the CX queue for a replace / credit decision and shows a DNR banner to technicians.</div>
      </Card>
      <Card title="Lifecycle, embargo and dealers">
        {/* Settings column capped so the selects keep a readable width on a full-width card. */}
        <div style={{ display: 'grid', gap: 12, maxWidth: 640 }}>
          <Space wrap><b style={{ width: 120, display: 'inline-block' }}>End of life</b>
            <Switch checked={!!p.eol} disabled={commercialReadOnly} onChange={(v) => updateProduct(p.id, { eol: v })} />
          </Space>
          <div>
            <b>Superseded by</b>
            <Select allowClear disabled={commercialReadOnly} style={{ width: '100%', marginTop: 4 }} value={p.supersededBy} placeholder="None"
              onChange={(v) => updateProduct(p.id, { supersededBy: v || null })}
              options={state.products.filter((x) => x.id !== p.id).map((x) => ({ value: x.id, label: `${x.brand} - ${x.name}` }))} />
          </div>
          <div>
            <b>Embargo date and time</b>
            <div className="muted small">Pages and documents stay hidden from retailers and distributors until then.</div>
            <DatePicker showTime={{ format: 'HH:mm' }} format="DD MMM YYYY HH:mm" disabled={commercialReadOnly} style={{ width: '100%', marginTop: 4 }}
              value={p.embargoDate ? dayjs(p.embargoDate) : null}
              onChange={(v) => { updateProduct(p.id, { embargoDate: v ? v.toISOString() : null }); message.success(v ? `Embargoed until ${v.format('DD MMM YYYY HH:mm')}` : 'Embargo removed'); }} />
          </div>
          <div>
            <b>Active recall notice</b>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <Switch checked={!!p.recall?.active} disabled={commercialReadOnly}
                onChange={(v) => updateProduct(p.id, { recall: v ? { active: true, title: 'Recall notice', reason: p.recall?.reason || 'Describe the affected batch and the required action.' } : null })} />
              <span className="small muted">Shown in red to every role that opens the product or an RMA for it.</span>
            </div>
          </div>
          <div>
            <b>Sold-To key dealers</b>
            <div className="muted small">Affects the product list shown to those dealers when they raise an RMA.</div>
            <Checkbox.Group disabled={commercialReadOnly} style={{ marginTop: 6 }} value={p.keyDealers || []} options={KEY_DEALERS}
              onChange={(v) => updateProduct(p.id, { keyDealers: v })} />
          </div>
          <div className="small muted">Last modified {fmtDateTime(p.lastModified?.at)} by {p.lastModified?.by}</div>
        </div>
      </Card>
    </Flex>
  );

  const uploadBtn = (area) => <Button icon={<UploadOutlined />} onClick={() => { setUpload({ area }); setUpType(area === 'compliance' ? 'DOC' : 'Service Manuals & Schematics'); }}>Upload document</Button>;
  const byType = (t) => (files.service || []).filter((f) => f.type === t);
  // Four file lists of the same kind: they may share a row, two per row, equal height.
  const service = (
    <Flex vertical gap={gap}>
      {role === 'distributor' ? (
        <WbsOnly><Alert type="warning" showIcon title={<span>Service documents for distributors <PhaseTag phase="Open question" style={{ marginLeft: 6 }} /></span>}
          description="The scope says distributors need service documentation to support products in their territory; the WBS limits partners to marketing and sales material. Shown here so the decision can be made in the demo." /></WbsOnly>
      ) : null}
      {embargoed && role === 'tech' ? <Alert type="info" showIcon title="Embargoed product - technical documents are visible to technicians before launch." /> : null}
      <Row gutter={[gap, gap]}>
        <Col xs={24} xl={12}>
          <Card title="Service manuals and schematics" extra={canUploadService ? uploadBtn('service') : null} style={{ height: '100%' }}>
            <FileList files={byType('Service Manuals & Schematics')} onOpen={open} />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="Test applications" style={{ height: '100%' }}>
            <FileList files={(files.testApps || []).map((f) => ({ ...f, type: 'Test application' }))} onOpen={open} />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="ECNs, BOM and inspection procedure" style={{ height: '100%' }}>
            <FileList files={[...byType('ECNs'), ...byType('BOM (excel files)'), ...byType('Inspection Procedure'), ...(files.service || []).filter((f) => !['Service Manuals & Schematics', 'ECNs', 'BOM (excel files)', 'Inspection Procedure'].includes(f.type))]} onOpen={open} />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="Repair guides, FAQs and how-to videos" extra={<span className="muted small">uploaded by the inMusic tech team</span>} style={{ height: '100%' }}>
            <FileList files={files.repairGuides || []} onOpen={open} />
          </Card>
        </Col>
      </Row>
    </Flex>
  );

  const showPartCost = role === 'admin' || role === 'manager';
  const parts = (
    <Card title="Stocked parts / BOM" extra={<span className="small muted">Live stock and pricing from SAP B1 <PhaseTag phase="Phase 2" style={{ marginLeft: 4 }} /></span>}>
      <Table size="small" rowKey="sku" pagination={false} dataSource={p.parts || []} scroll={{ x: 600 }} locale={{ emptyText: 'No stocked parts - unit is replaced, not repaired' }}
        columns={[
          { title: 'Part SKU', dataIndex: 'sku', render: (v) => <span className="mono">{v}</span> },
          { title: 'Description', dataIndex: 'desc' },
          { title: 'Status', dataIndex: 'status', render: (v) => <Tag style={{ border: 'none', background: v === 'Active' ? G.posMuted : v === 'EOL' ? G.bgMuted : G.warnMuted, color: v === 'Active' ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : v === 'EOL' ? G.ink2 : 'var(--ant-color-text-heading)' }}>{v}</Tag> },
          showPartCost ? { title: 'Cost', dataIndex: 'cost', render: (v) => money(v) } : null,
          showPartCost ? { title: 'Price', dataIndex: 'price', render: (v) => money(v) } : null,
        ].filter(Boolean)} />
      {!showPartCost ? <div className="muted small" style={{ marginTop: 10 }}><LockOutlined /> Part cost and price are not shown to this role.</div> : null}
    </Card>
  );

  const compliance = (
    <Card title="Compliance files" extra={canUploadCompliance ? uploadBtn('compliance') : role === 'manager' ? <span className="muted small">Managed by the Compliance dept admin</span> : null}>
      <p className="small" style={{ color: G.ink2, marginTop: 0 }}>Declarations of conformity, certificates and test reports - what distributors need to import the product. {embargoed && staff ? 'Hidden from partners until the embargo date.' : ''}</p>
      <FileList files={files.compliance || []} onOpen={open} emptyText="No compliance files yet" />
    </Card>
  );

  const marketing = (
    <Card title="Marketing and sales material">
      {embargoed && staff ? <Alert type="info" showIcon style={{ marginBottom: 12 }} title={`Hidden from retailers and distributors until ${fmtDateTime(p.embargoDate)}.`} /> : null}
      <FileList files={files.marketing || []} onOpen={open} emptyText="No marketing material yet" />
    </Card>
  );

  const tabs = [
    { key: 'overview', label: 'Overview', children: overview, roles: ['retailer', 'distributor', 'cx', 'tech', 'admin', 'manager'] },
    { key: 'commercial', label: 'Commercial & SAP', children: commercial, roles: ['admin', 'manager', 'cx'] },
    { key: 'service', label: 'Service files', children: service, roles: ['tech', 'admin', 'cx', 'manager', 'distributor'] },
    { key: 'parts', label: 'Parts list', children: parts, roles: ['tech', 'admin', 'cx', 'manager'] },
    { key: 'compliance', label: 'Compliance', children: compliance, roles: ['admin', 'cx', 'tech', 'distributor', 'manager'] },
    { key: 'marketing', label: 'Marketing & sales', children: marketing, roles: ['retailer', 'distributor', 'cx', 'admin', 'manager'] },
  ].filter((t) => t.roles.includes(role));

  const wbs = partner ? ['partnerAccess', 'compliance'] : role === 'tech' ? ['techAccess', 'engKb', 'productDb'] : role === 'manager' ? ['productDb', 'deptAdmin'] : ['productDb', 'compliance'];

  return (
    <div>
      <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => nav('/products')} style={{ padding: 0, marginBottom: 8 }}>{partner ? 'Product library' : 'Product database'}</Button>
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: 14, flexWrap: 'wrap' }}>
        <ProductThumb product={p} size={68} />
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="eyebrow" style={{ color: G.accentPressed }}>{p.brand} · {p.category}</div>
          <h2 className="section-title" style={{ marginTop: 2 }}>{p.name}</h2>
          <div style={{ marginTop: 6 }}><ProductTags product={p} staff={staff} isEmbargoed={isEmbargoed} /></div>
          <WbsChips keys={wbs} />
        </div>
      </div>

      {p.recall?.active ? (
        <div className="banner-recall" style={{ marginBottom: 12 }}>
          <WarningOutlined /> {p.recall.title || 'Recall notice'} - there is an active recall against this product.{' '}
          <a style={{ color: G.negPressed, textDecoration: 'underline' }} onClick={() => setShowRecall(!showRecall)}>{showRecall ? 'Hide reason' : 'Show why'}</a>
          {showRecall ? <div style={{ marginTop: 6, fontWeight: 500 }}>{p.recall.reason}</div> : null}
        </div>
      ) : null}
      {embargoed && role === 'tech' ? (
        <div className="banner-dnr" style={{ marginBottom: 12, background: G.yellowMuted, borderColor: G.yellow, color: G.ink }}>
          <EyeInvisibleOutlined /> Embargoed until {fmtDateTime(p.embargoDate)} - technical documents are visible to technicians, marketing assets are hidden.
        </div>
      ) : null}
      {embargoed && ['admin', 'cx', 'manager'].includes(role) ? (
        <div className="banner-dnr" style={{ marginBottom: 12, background: G.yellowMuted, borderColor: G.yellow, color: G.ink }}>
          <EyeInvisibleOutlined /> Embargoed until {fmtDateTime(p.embargoDate)} - invisible to retailers and distributors until then.
        </div>
      ) : null}

      <Tabs items={tabs.map(({ key, label, children }) => ({ key, label, children }))} />

      <Modal open={!!upload} onCancel={() => setUpload(null)} title={`Upload to ${upload?.area === 'compliance' ? 'Compliance' : 'Service files'}`} okText="Upload" onOk={saveUpload} okButtonProps={{ disabled: !upName.trim() }}>
        <Space orientation="vertical" style={{ width: '100%' }}>
          <Upload showUploadList={false} beforeUpload={(f) => { setUpName(f.name); return false; }}>
            <Button icon={<UploadOutlined />}>Choose file</Button>
          </Upload>
          <Input value={upName} onChange={(e) => setUpName(e.target.value)} placeholder="File name" />
          <Select style={{ width: '100%' }} value={upType} onChange={setUpType}
            options={(upload?.area === 'compliance' ? ['DOC', 'Certificates & Reports'] : ['Service Manuals & Schematics', 'ECNs', 'BOM (excel files)', 'Inspection Procedure']).map((t) => ({ value: t, label: t }))} />
          <div className="muted small">Department admins can add or delete files in their own area only; product information stays read-only for them.</div>
        </Space>
      </Modal>
    </div>
  );
}
