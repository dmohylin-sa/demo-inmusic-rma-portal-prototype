// One product: overview with regional SKUs and EANs, Do Not Repair per territory, embargo and recall, files by
// kind, and the (mocked) SAP data. Tabs follow the role: partners get marketing files only, technicians service
// files and no costs, admins and CX the commercial data.
import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Alert, App, Button, Card, DatePicker, Flex, Input, Modal, Select, Switch, Tabs, Tag, Tooltip, Upload, theme,
} from 'antd';
import type { Dayjs } from 'dayjs';
import {
  AlertOutlined, ApiOutlined, CheckCircleOutlined, CloudUploadOutlined, DatabaseOutlined, DeleteOutlined, DownloadOutlined,
  FileTextOutlined, LockOutlined, PlusOutlined, StopOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUi } from '../../store/UiContext';
import { useViewState } from '../../store/useViewState';
import { canEditProduct, canManageFile, isEmbargoed, isPartner, seesCosts, visibleFiles } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import BarList from '../../design/base/components/BarList';
import { EmptyState, FieldError, FieldLabel, FuturePreview, Kv, PageHeader, PhasePill, ProductThumb, PhoneTable } from '../../components/common';
import { useUndo } from '../../components/useUndo';
import { SAP_REGIONS, TERRITORIES } from '../../data/constants';
import type { Department, FileArea, FileKind, Product, ProductFile, SapRegion, SparePart, User } from '../../data/types';
import { dayjs, fmtDate, fmtDateTime, money, nowIso, plural } from '../../lib/format';

const REGION_LABEL: Record<SapRegion, string> = { USA: 'USA', CA: 'Canada', UK: 'United Kingdom', EU: 'Europe', JP: 'Japan', AU: 'Australia' };
const AREA_LABEL: Record<FileArea, string> = { marketing: 'Marketing and sales', service: 'Service', compliance: 'Compliance' };
const AREA_DEPT: Record<FileArea, Department> = { marketing: 'Product', service: 'Service', compliance: 'Compliance' };
const DEPT_AREA: Partial<Record<Department, FileArea>> = { Product: 'marketing', Service: 'service', Compliance: 'compliance' };
const KINDS: Record<FileArea, FileKind[]> = {
  service: ['Service manual', 'Schematic', 'Test application', 'ECN', 'BOM', 'How-to video', 'How-to document'],
  marketing: ['Images', 'Sales deck', 'Spec sheet'],
  compliance: ['Declaration of conformity', 'Certificate', 'Test report'],
};
const KIND_ORDER: FileKind[] = [...KINDS.service, ...KINDS.marketing, ...KINDS.compliance];
const EXT: Partial<Record<FileKind, string>> = { 'Test application': 'zip', BOM: 'xlsx', 'How-to video': 'mp4', Images: 'zip' };

type TabKey = 'overview' | 'dnr' | 'compliance' | 'files' | 'sap';

const isComplianceAdmin = (u: User | null) => !!u && (u.role === 'superadmin' || (u.role === 'deptadmin' && u.dept === 'Compliance'));
const uploadAreas = (u: User | null): FileArea[] => {
  if (!u) return [];
  if (u.role === 'superadmin') return ['service', 'marketing', 'compliance'];
  if (u.role === 'deptadmin' && u.dept && DEPT_AREA[u.dept]) return [DEPT_AREA[u.dept] as FileArea];
  return [];
};

export default function ProductDetail() {
  const { id } = useParams();
  const { me, productById, products } = useStore();
  const { gap } = useDesign();
  const nav = useNavigate();
  const [tab, setTab] = useViewState<TabKey>('product.tab', 'overview');
  const p = productById(id);
  const library = me?.role === 'retailer' || me?.role === 'distributor';
  const back = { label: library ? 'Product library' : 'Product database', to: '/products' };

  if (!me) return null;
  if (!p || !products().some((x) => x.id === p.id)) {
    return (
      <div>
        <PageHeader back={back} title="Product not available" />
        <Card>
          <EmptyState
            text={library
              ? 'This product is not in your library. It may not be released yet, or it belongs to a brand outside your account.'
              : 'This product does not exist any more. It may have been removed, or the link is out of date.'}
            action={<Button type="primary" onClick={() => nav('/products')}>Back to the {library ? 'product library' : 'product database'}</Button>}
          />
        </Card>
      </div>
    );
  }

  const internal = !isPartner(me);
  const costs = seesCosts(me);
  const compliance = isComplianceAdmin(me);
  const files = visibleFiles(me, p);
  const embargoed = isEmbargoed(p.embargoDate);

  const items: { key: TabKey; label: ReactNode; children: ReactNode }[] = [
    { key: 'overview', label: 'Overview', children: <OverviewTab p={p} internal={internal} /> },
    ...(!library ? [{ key: 'dnr' as const, label: 'Do Not Repair', children: <DnrTab p={p} /> }] : []),
    ...(compliance ? [{ key: 'compliance' as const, label: 'Embargo and recall', children: <ComplianceTab p={p} key={`${p.embargoDate}-${p.recall?.since}`} /> }] : []),
    {
      key: 'files',
      label: `${library ? 'Marketing files' : me.role === 'tech' ? 'Service files' : 'Files'} (${files.length})`,
      children: <FilesTab p={p} />,
    },
    ...(costs ? [{ key: 'sap' as const, label: 'SAP data', children: <SapTab p={p} /> }] : []),
  ];
  const active = items.some((i) => i.key === tab) ? tab : 'overview';

  return (
    <div>
      <PageHeader
        back={back}
        eyebrow={p.brand}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <ProductThumb product={p} size={44} />
            <span>{p.name}</span>
          </span>
        }
        desc={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="mono">{p.sku}</span>
            <span>· {p.category}</span>
            {!library && embargoed ? <Tag color="warning">Embargoed until {fmtDate(p.embargoDate)}</Tag> : null}
            {internal && p.recall ? <Tag color="error" icon={<AlertOutlined />}>Recall</Tag> : null}
            {p.eol ? <Tag>End of life</Tag> : null}
          </span>
        }
      />
      <Flex vertical gap={gap}>
        {internal && p.recall ? (
          <Alert
            type="error"
            showIcon
            icon={<AlertOutlined />}
            title={`Recall notice: ${p.recall.title}`}
            description={
              <div>
                <div className="copy">{p.recall.text}</div>
                <div className="small" style={{ marginTop: 6 }}>Active since {fmtDate(p.recall.since)} · <LockOutlined /> Visible to inMusic staff only</div>
              </div>
            }
          />
        ) : null}
        <Card>
          <Tabs activeKey={active} onChange={(k) => setTab(k as TabKey)} items={items} />
        </Card>
      </Flex>
    </div>
  );
}

function OverviewTab({ p, internal }: { p: Product; internal: boolean }) {
  const { gap } = useDesign();
  const rows: [ReactNode, ReactNode][] = [
    ['Brand', p.brand],
    ['Category', p.category],
    ['Parent SKU', <span key="sku" className="mono">{p.sku}</span>],
    ...(internal ? [
      ['Engineering code', <span key="eng" className="mono">{p.engineeringCode || '-'}</span>] as [ReactNode, ReactNode],
      ['Product ID in serials', <span key="pid" className="mono">{p.pid}</span>] as [ReactNode, ReactNode],
    ] : []),
    ['Date added', fmtDate(p.dateAdded)],
    ...(internal ? [['Last changed', `${fmtDate(p.lastModified.at)} by ${p.lastModified.by}`] as [ReactNode, ReactNode]] : []),
    ['Status', p.eol ? 'End of life' : 'Current'],
  ];
  return (
    <Flex vertical gap={gap * 3}>
      <Kv rows={rows} />
      <div>
        <h3 className="section-title" style={{ fontSize: 15, marginBottom: 8 }}>Regional SKUs and EANs</h3>
        <PhoneTable<{ region: SapRegion }> keep={['region', 'sku', 'ean']}
          rowKey="region"
          size="small"
          pagination={false}
          dataSource={SAP_REGIONS.map((region) => ({ region }))}
          columns={[
            { title: 'Region', key: 'region', width: 160, render: (_, r) => REGION_LABEL[r.region] },
            { title: 'SAP SKU', key: 'sku', width: 220, render: (_, r) => <span className="mono">{p.sapSkus[r.region] || '-'}</span> },
            { title: 'EAN', key: 'ean', width: 200, render: (_, r) => <span className="mono">{p.eans[r.region] || '-'}</span> },
          ]}
        />
      </div>
    </Flex>
  );
}

function DnrTab({ p }: { p: Product }) {
  const { me, updateProduct } = useStore();
  const { token } = theme.useToken();
  const undo = useUndo();
  const nav = useNavigate();
  const editable = canEditProduct(me);
  const toggle = (t: (typeof TERRITORIES)[number], on: boolean) =>
    undo(`${p.name}: Do Not Repair ${on ? 'on' : 'off'} in ${t}`,
      () => updateProduct(p.id, { dnr: { ...p.dnr, [t]: on } }, `Do Not Repair ${on ? 'on' : 'off'} in ${t}`));
  return (
    <Flex vertical gap={12}>
      <p className="muted copy" style={{ margin: 0 }}>
        Where a product is Do Not Repair, requests from that territory go to an agent, who arranges a replacement or a
        credit instead of a repair.
        {seesCosts(me) ? <> The repair cost against the trade price is in <Button type="link" size="small" style={{ padding: 0 }} onClick={() => nav('/reports/margin')}>Repair or credit</Button>.</> : null}
      </p>
      <div>
        {TERRITORIES.map((t) => (
          <Flex key={t} justify="space-between" align="center" gap={12}
            style={{ padding: '10px 0', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
            <span style={{ fontWeight: 600 }}>{t}</span>
            {editable ? (
              <Flex align="center" gap={10}>
                <span className="small muted">{p.dnr[t] ? 'Do Not Repair' : 'Repairable'}</span>
                <Switch checked={p.dnr[t]} onChange={(on) => toggle(t, on)} aria-label={`Do Not Repair in ${t}`} />
              </Flex>
            ) : p.dnr[t] ? (
              <span><StopOutlined style={{ color: token.colorError }} /> Do Not Repair</span>
            ) : (
              <span><CheckCircleOutlined style={{ color: token.colorSuccess }} /> Repairable</span>
            )}
          </Flex>
        ))}
      </div>
      {!editable ? <span className="muted small">Product and Compliance admins change these settings.</span> : null}
    </Flex>
  );
}

function ComplianceTab({ p }: { p: Product }) {
  const { updateProduct } = useStore();
  const { gap } = useDesign();
  const undo = useUndo();
  const embargoed = isEmbargoed(p.embargoDate);
  const [date, setDate] = useState<Dayjs | null>(embargoed && p.embargoDate ? dayjs(p.embargoDate) : null);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);

  const sameDate = !!date && !!p.embargoDate && date.isSame(dayjs(p.embargoDate), 'day');
  const setEmbargo = () => {
    if (!date) return;
    const iso = date.startOf('day').toISOString();
    undo(`${p.name} embargoed until ${fmtDate(iso)} - hidden from partners`,
      () => updateProduct(p.id, { embargoDate: iso }, `Embargo date set to ${fmtDate(iso)}`));
  };
  const clearEmbargo = () => undo(`${p.name} embargo cleared - partners can see it now`,
    () => updateProduct(p.id, { embargoDate: null }, 'Embargo cleared'));

  const setRecall = () => {
    setTried(true);
    if (!title.trim() || !text.trim()) return;
    undo(`Recall notice set on ${p.name} - shown to inMusic staff`,
      () => updateProduct(p.id, { recall: { title: title.trim(), text: text.trim(), since: nowIso() } }, `Recall notice set: ${title.trim()}`));
  };
  const clearRecall = () => undo(`Recall notice cleared on ${p.name}`,
    () => updateProduct(p.id, { recall: null }, 'Recall notice cleared'));

  const dateReason = !date ? 'Pick a date first' : sameDate ? 'This is the embargo date already' : null;

  return (
    <Flex vertical gap={gap * 3}>
      <section>
        <h3 className="section-title" style={{ fontSize: 15, marginBottom: 4 }}>Embargo</h3>
        <p className="muted copy" style={{ marginTop: 0 }}>
          {embargoed
            ? `Hidden from partners until ${fmtDate(p.embargoDate)}. Technicians already see its service documents.`
            : 'Not embargoed. Partners with this brand see the product and its marketing files.'}
        </p>
        <FieldLabel hint="Partners see the product from this date.">Embargo date</FieldLabel>
        <DatePicker
          value={date}
          onChange={setDate}
          format="DD MMM YYYY"
          disabledDate={(d) => d.isBefore(dayjs().add(1, 'day').startOf('day'))}
          style={{ width: 220 }}
          aria-label="Embargo date"
        />
        <div className="muted small" style={{ marginTop: 6 }}>Partners cannot see this product or its files until then.</div>
        <Flex gap={8} justify="flex-end" style={{ marginTop: 12 }}>
          <Tooltip title={embargoed ? undefined : 'No embargo is set'}>
            <span><Button disabled={!embargoed} onClick={clearEmbargo}>Clear embargo</Button></span>
          </Tooltip>
          <Tooltip title={dateReason ?? undefined}>
            <span><Button type="primary" disabled={!!dateReason} onClick={setEmbargo}>Set embargo date</Button></span>
          </Tooltip>
        </Flex>
      </section>

      <section>
        <h3 className="section-title" style={{ fontSize: 15, marginBottom: 4 }}>Recall notice</h3>
        <p className="muted copy" style={{ marginTop: 0 }}>Shown at the top of this product to inMusic staff only. Partners never see it.</p>
        {p.recall ? (
          <Flex vertical gap={12} style={{ maxWidth: 640 }}>
            <Alert type="error" showIcon icon={<AlertOutlined />} title={p.recall.title}
              description={<><div>{p.recall.text}</div><div className="small" style={{ marginTop: 6 }}>Active since {fmtDate(p.recall.since)}</div></>} />
            <Flex justify="flex-end"><Button onClick={clearRecall}>Clear recall notice</Button></Flex>
          </Flex>
        ) : (
          <Flex vertical gap={12} style={{ maxWidth: 640 }}>
            <div>
              <FieldLabel hint="A short name for the problem being recalled." required>Title</FieldLabel>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Power supply may overheat"
                status={tried && !title.trim() ? 'error' : undefined} aria-label="Recall title" />
              <FieldError show={tried && !title.trim()} text="Enter a short title, for example the fault being recalled" />
            </div>
            <div>
              <FieldLabel hint="Which units are affected and what staff must do." required>Notice</FieldLabel>
              <Input.TextArea value={text} onChange={(e) => setText(e.target.value)} rows={3}
                placeholder="Which units are affected and what staff must do"
                status={tried && !text.trim() ? 'error' : undefined} aria-label="Recall notice" />
              <FieldError show={tried && !text.trim()} text="Say which units are affected and what staff must do" />
            </div>
            <Flex justify="flex-end"><Button type="primary" onClick={setRecall}>Set recall notice</Button></Flex>
          </Flex>
        )}
      </section>
    </Flex>
  );
}

function FilesTab({ p }: { p: Product }) {
  const { me, removeProductFile } = useStore();
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const undo = useUndo();
  const [uploading, setUploading] = useState(false);
  const library = me?.role === 'retailer' || me?.role === 'distributor';
  const internal = !isPartner(me);
  const files = visibleFiles(me, p);
  const areas = uploadAreas(me);
  const groups = KIND_ORDER
    .map((kind) => ({ kind, list: files.filter((f) => f.kind === kind).sort((a, b) => b.opens30d - a.opens30d) }))
    .filter((g) => g.list.length);
  const deptAdmin = me?.role === 'deptadmin';

  const remove = (f: ProductFile) => undo(`${f.name} removed from ${p.name}`, () => removeProductFile(p.id, f.id));

  const uploadButton = areas.length ? (
    <Button icon={<CloudUploadOutlined />} onClick={() => setUploading(true)}>Upload file</Button>
  ) : deptAdmin ? (
    <Tooltip title="Your department has no product files to manage">
      <span><Button icon={<CloudUploadOutlined />} disabled>Upload file</Button></span>
    </Tooltip>
  ) : null;

  return (
    <Flex vertical gap={20}>
      <Flex justify="space-between" align="center" gap={12} wrap>
        <span className="muted">
          {library ? 'Marketing and sales material for this product. ' : ''}
          {plural(files.length, 'file')}, most opened first in each group.
        </span>
        {uploadButton}
      </Flex>
      {groups.length ? groups.map((g) => (
        <section key={g.kind}>
          <div style={{ fontWeight: 600, color: token.colorTextHeading, marginBottom: 4 }}>
            {g.kind} <span className="muted small" style={{ fontWeight: 400 }}>· {g.list.length}</span>
          </div>
          {g.list.map((f, i) => {
            const emb = isEmbargoed(f.embargoDate);
            const manage = canManageFile(me, f);
            return (
              <Flex key={f.id} justify="space-between" align="center" gap={12} wrap
                style={{ padding: '10px 0', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
                <Flex gap={10} align="center" style={{ minWidth: 0, flex: '1 1 320px' }}>
                  <FileTextOutlined style={{ fontSize: 18, color: token.colorTextSecondary }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontWeight: 600 }}>{f.name}</div>
                    <div className="muted small">
                      {internal ? `${AREA_LABEL[f.area]} · ` : ''}{f.size} · updated {fmtDate(f.updatedAt)} · opened {f.opens30d} times in 30 days
                    </div>
                  </div>
                </Flex>
                <Flex gap={8} align="center" wrap>
                  {i === 0 && g.list.length > 1 && f.opens30d > 0 ? <Tag>{library ? 'Most downloaded by partners' : 'Most opened'}</Tag> : null}
                  {emb && !library ? <Tooltip title="Partners cannot see this file until then"><Tag color="warning">Embargoed until {fmtDate(f.embargoDate)}</Tag></Tooltip> : null}
                  <Button size="small" icon={<DownloadOutlined />} onClick={() => message.success(`${f.name} downloaded`)}>Download</Button>
                  {manage ? (
                    <Button size="small" icon={<DeleteOutlined />} onClick={() => remove(f)} aria-label={`Remove ${f.name}`}>Remove</Button>
                  ) : deptAdmin ? (
                    <Tooltip title={`Only the ${f.dept} department can remove this file`}>
                      <span><Button size="small" icon={<DeleteOutlined />} disabled aria-label={`Remove ${f.name}`}>Remove</Button></span>
                    </Tooltip>
                  ) : null}
                </Flex>
              </Flex>
            );
          })}
        </section>
      )) : (
        <EmptyState
          text={library ? 'No marketing files for this product yet.' : 'No files on this product yet.'}
          action={areas.length ? <Button icon={<PlusOutlined />} onClick={() => setUploading(true)}>Upload the first file</Button> : undefined}
        />
      )}
      {internal ? (
        <FuturePreview title="Compliance documents for partners" row={59}>
          <p className="muted small" style={{ marginTop: 0 }}>
            Compliance admins host certificates and test reports on the product and choose which partners may download them.
          </p>
          {['Declaration of conformity (CE / UKCA)', 'FCC test report', 'RoHS certificate'].map((n, i) => (
            <Flex key={n} justify="space-between" gap={12} style={{ padding: '6px 0', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
              <span><FileTextOutlined /> {n}</span>
              <span className="muted small">{i === 1 ? 'inMusic staff only' : 'Shared with distributors'}</span>
            </Flex>
          ))}
        </FuturePreview>
      ) : null}
      {areas.length ? <UploadModal p={p} areas={areas} open={uploading} onClose={() => setUploading(false)} /> : null}
    </Flex>
  );
}

function UploadModal({ p, areas, open, onClose }: { p: Product; areas: FileArea[]; open: boolean; onClose: () => void }) {
  const { addProductFile } = useStore();
  const undo = useUndo();
  const [area, setArea] = useState<FileArea>(areas[0]);
  const [kind, setKind] = useState<FileKind>(KINDS[areas[0]][0]);
  const [name, setName] = useState('');
  const [size, setSize] = useState('');
  const [embargo, setEmbargo] = useState<Dayjs | null>(null);
  const [tried, setTried] = useState(false);

  const reset = () => { setName(''); setSize(''); setEmbargo(null); setTried(false); };
  const close = () => { reset(); onClose(); };
  const sample = () => {
    const ext = EXT[kind] || 'pdf';
    setName(`${p.short || p.name} - ${kind}.${ext}`);
    setSize(ext === 'mp4' ? '184 MB' : ext === 'zip' ? '36.2 MB' : ext === 'xlsx' ? '220 KB' : '2.4 MB');
  };
  const save = () => {
    setTried(true);
    if (!name) return;
    undo(`${name} added to ${p.name} as ${kind}`, () => addProductFile(p.id, {
      name, area, kind, size: size || '1.0 MB', embargoDate: embargo ? embargo.startOf('day').toISOString() : null, dept: AREA_DEPT[area],
    }));
    close();
  };

  return (
    <Modal open={open} onCancel={close} title={`Upload a file to ${p.name}`} okText="Add file" onOk={save} destroyOnHidden>
      <Flex vertical gap={14}>
        <div>
          <FieldLabel hint="The document, image or video to add." required>File</FieldLabel>
          <Flex gap={8} wrap align="center">
            <Upload
              showUploadList={false}
              beforeUpload={(file) => {
                setName(file.name);
                setSize(file.size > 1048576 ? `${(file.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`);
                return false;
              }}
            >
              <Button icon={<CloudUploadOutlined />}>Choose a file</Button>
            </Upload>
            <Button type="link" onClick={sample}>Add a sample file</Button>
          </Flex>
          {name ? <div className="small" style={{ marginTop: 6 }}><FileTextOutlined /> {name} <span className="muted">· {size}</span></div> : null}
          <FieldError show={tried && !name} text="Choose a file from your computer, or add a sample file" />
        </div>
        <div>
          <FieldLabel hint="Decides who sees the file." required>Area</FieldLabel>
          <Select<FileArea>
            value={area}
            style={{ width: '100%' }}
            disabled={areas.length === 1}
            onChange={(a) => { setArea(a); setKind(KINDS[a][0]); }}
            options={areas.map((a) => ({ value: a, label: AREA_LABEL[a] }))}
          />
          {areas.length === 1 ? <div className="muted small" style={{ marginTop: 4 }}>Your department manages {AREA_LABEL[area].toLowerCase()} files.</div> : null}
        </div>
        <div>
          <FieldLabel hint="Sorts the file in the library." required>Kind</FieldLabel>
          <Select<FileKind> value={kind} style={{ width: '100%' }} onChange={setKind} options={KINDS[area].map((k) => ({ value: k, label: k }))} />
        </div>
        <div>
          <FieldLabel optional hint="Hidden from partners until then; technicians see service files.">Embargo until</FieldLabel>
          <DatePicker value={embargo} onChange={setEmbargo} format="DD MMM YYYY" style={{ width: 220 }}
            disabledDate={(d) => d.isBefore(dayjs().add(1, 'day').startOf('day'))} aria-label="Embargo until" />
        </div>
      </Flex>
    </Modal>
  );
}

function SapTab({ p }: { p: Product }) {
  const { db } = useStore();
  const { inScope } = useUi();
  const { gap } = useDesign();
  const live = inScope('Phase 2');
  const centres = db.centres;
  const source = live ? (
    <span><ApiOutlined /> Live from SAP Business One <PhasePill phase="Phase 2" /></span>
  ) : (
    <span className="muted"><DatabaseOutlined /> Mocked SAP data, refreshed from CSV · last refresh {fmtDateTime(p.sap.lastSync)}</span>
  );
  if (!p.sap.tradePrice && !p.parts.length) {
    return (
      <Flex vertical gap={12}>
        {source}
        <EmptyState text="This product is not in the SAP data yet. Its prices, stock and spare parts appear after the next refresh." />
      </Flex>
    );
  }
  const margin = p.sap.tradePrice ? (p.sap.tradePrice - p.sap.cost) / p.sap.tradePrice : null;
  const stock = centres.map((c) => {
    const units = p.parts.reduce((s, part) => s + (part.stock[c.id] || 0), 0);
    const out = p.parts.filter((part) => !(part.stock[c.id] > 0)).length;
    return { label: `${c.code} - ${c.name}`, value: units, hint: out ? `${plural(out, 'part')} out of stock here` : 'Every part in stock' };
  });
  return (
    <Flex vertical gap={gap * 3}>
      <div className="small">{source}</div>
      <Kv columns={2} rows={[
        ['Cost', money(p.sap.cost)],
        ['Trade price', money(p.sap.tradePrice)],
        ['MSRP', money(p.sap.msrp)],
        ['Margin at trade price', margin === null ? '-' : `${Math.round(margin * 100)}%`],
      ]} />
      <div>
        <h3 className="section-title" style={{ fontSize: 15, marginBottom: 8 }}>Spare-part stock by service centre</h3>
        <BarList title="Spare-part units in stock by service centre" data={stock} format={(v) => `${v} units`} labelWidth={240}
          emptyText="No spare parts listed for this product" />
      </div>
      <div>
        <h3 className="section-title" style={{ fontSize: 15, marginBottom: 8 }}>Spare parts</h3>
        <PhoneTable<SparePart> keep={['desc', 'cost']}
          rowKey="sku"
          size="small"
          pagination={false}
          dataSource={p.parts}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <EmptyState text="No spare parts listed for this product" /> }}
          columns={[
            { title: 'SKU', dataIndex: 'sku', width: 140, render: (v: string) => <span className="mono nowrap">{v}</span> },
            { title: 'Description', dataIndex: 'desc', width: 220, render: (v: string) => <div className="ellipsis" style={{ maxWidth: 210 }}>{v}</div> },
            { title: 'Cost', dataIndex: 'cost', width: 80, align: 'right', render: (v: number) => money(v) },
            ...centres.map((c) => ({
              title: <Tooltip title={c.name}>{c.code}</Tooltip>,
              key: c.id,
              width: 84,
              align: 'right' as const,
              render: (_: unknown, part: SparePart) => {
                const n = part.stock[c.id] || 0;
                return n > 0 ? <span style={{ fontVariantNumeric: 'tabular-nums' }}>{n}</span>
                  : <Tooltip title={`Out of stock at ${c.code}`}><span className="muted"><StopOutlined /> 0</span></Tooltip>;
              },
            })),
          ]}
        />
      </div>
    </Flex>
  );
}
