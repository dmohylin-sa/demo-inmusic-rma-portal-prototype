// Engineering library (technicians and the Super Admin): every product's service documents and how-to videos,
// most opened first, embargoed ones included and marked; with Phase 2 in scope, the repair wiki (row 58).
import type { ReactNode } from 'react';
import { App, Button, Card, Checkbox, Col, Collapse, Flex, Input, Row, Segmented, Select, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ExperimentOutlined, FileExcelOutlined, FilePdfOutlined, FileTextOutlined, FileZipOutlined, FireOutlined, LockOutlined,
  PlayCircleOutlined, SearchOutlined, VideoCameraOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUi } from '../../store/UiContext';
import { useViewState } from '../../store/useViewState';
import { isEmbargoed, visibleFiles } from '../../store/scope';
import type { FileKind, Product, ProductFile } from '../../data/types';
import { EmptyState, FieldLabel, InScope, PageHeader, PhasePill, PhoneTable } from '../../components/common';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import ClampText from '../../design/base/components/ClampText';
import { useDesign } from '../../design/base/components/DesignProvider';
import { daysAgoIso, fmtDate, plural } from '../../lib/format';

type TabKey = 'docs' | 'videos' | 'wiki';
interface Filters { brands: string[]; products: string[]; kinds: FileKind[] }
const NO_FILTERS: Filters = { brands: [], products: [], kinds: [] };
const DOC_KINDS: FileKind[] = ['Service manual', 'Schematic', 'Test application', 'ECN', 'BOM', 'How-to document'];
const KIND_LABEL: Partial<Record<FileKind, string>> = {
  'Service manual': 'Service manual', Schematic: 'Schematic', 'Test application': 'Test application',
  ECN: 'ECN', BOM: 'BOM (Excel)', 'How-to document': 'How-to document', 'How-to video': 'How-to video',
};

interface LibRow { file: ProductFile; product: Product }

/** Guided repair procedures (row 58), written for the demo. */
const WIKI = [
  {
    id: 'w1', title: 'Replace the jog wheel ribbon cable (ECN-3022-14)', family: 'Denon DJ players - SC6000, Prime 4+',
    video: 'SC6000 jog ribbon cable replacement.mp4', updated: 6,
    steps: [
      'Check the serial against the recall batch window on the product page before you start.',
      'Disconnect power and wait 2 minutes; remove the 8 bottom-panel screws.',
      'Lift the jog wheel assembly and release the ribbon connector latch with a plastic spudger.',
      'Fit the new ribbon cable (SC6K-JOG-RIB) with the blue tab facing the main board.',
      'Reassemble, run the Test Utility jog calibration and confirm the touch sensor in both directions.',
      'Record the part on the job and note "ECN-3022-14 applied" in the internal notes.',
    ],
  },
  {
    id: 'w2', title: 'Replace an MPC pad assembly and calibrate the pads', family: 'Akai MPC - Live II, One+',
    video: 'MPC pad assembly replacement.mp4', updated: 14,
    steps: [
      'Back up the customer\'s projects only if the customer asked for it on the request.',
      'Remove the knobs, the 14 top-panel screws and lift the top panel from the front edge.',
      'Unclip the pad sheet ribbon and lift out the pad assembly.',
      'Fit the new pad assembly and check every pad sits flat in its well.',
      'Run Pad Calibration from the service menu (hold SHIFT + MENU at power-on).',
      'Play every pad at three velocities and log the result on the job.',
    ],
  },
  {
    id: 'w3', title: 'Recover a unit with firmware recovery mode', family: 'Standalone devices - Akai MPC, Denon DJ Prime',
    video: 'Firmware recovery mode - standalone devices.mp4', updated: 3,
    steps: [
      'Download the current firmware image from the product\'s service documents.',
      'Power off; hold the recovery key combination from the service manual while powering on.',
      'Connect USB to the bench PC and flash the image with the Test Utility.',
      'Let the unit reboot twice without interrupting it.',
      'Run a full function test and record the firmware version in the service record.',
    ],
  },
  {
    id: 'w4', title: 'Replace a touchscreen module and calibrate touch', family: 'Touchscreen units - Prime 4+, SC6000, MPC',
    video: 'Touchscreen module replacement.mp4', updated: 21,
    steps: [
      'Fit an ESD strap; the display flex is static sensitive.',
      'Remove the bezel screws and lift the bezel from the lower edge.',
      'Release the display and touch flex connectors, then lift out the module.',
      'Fit the new module and reconnect both flex cables fully square.',
      'Run Touch Calibration (5 points) and the dead-pixel check from the Test Utility.',
    ],
  },
  {
    id: 'w5', title: 'Replace a platter motor and calibrate the speed', family: 'Platters and turntables - Rane ONE, Numark PT01',
    video: 'Platter motor replacement and speed calibration.mp4', updated: 33,
    steps: [
      'Remove the platter and the 6 motor-cover screws.',
      'Disconnect the motor harness and remove the motor mount.',
      'Fit the new motor (R1-PLATTER-MOTOR) and torque the mount screws to 0.6 Nm.',
      'Run the speed calibration at 33 and 45 RPM; both within 0.1%.',
      'Run a 30-minute soak test and record torque and speed on the job.',
    ],
  },
  {
    id: 'w6', title: 'Clean or replace a keybed contact strip', family: 'Keyboards - Alesis Recital Pro, Moog Matriarch',
    video: 'Keybed contact strip service.mp4', updated: 48,
    steps: [
      'Identify the dead or double-triggering keys with the MIDI monitor in the Test Utility.',
      'Open the case and lift the keybed; keep the screws in key order.',
      'Clean the contact strip with isopropyl alcohol; replace it (RCP-KEY-CONTACT) if it is torn.',
      'Reassemble and test every key for velocity across the full range.',
    ],
  },
];

function fileIcon(f: ProductFile) {
  if (f.kind === 'How-to video') return <VideoCameraOutlined />;
  if (f.kind === 'Test application') return <ExperimentOutlined />;
  if (/\.xlsx?$/i.test(f.name)) return <FileExcelOutlined />;
  if (/\.zip$/i.test(f.name)) return <FileZipOutlined />;
  if (/\.pdf$/i.test(f.name)) return <FilePdfOutlined />;
  return <FileTextOutlined />;
}

function EmbargoLine({ f }: { f: ProductFile }) {
  if (!isEmbargoed(f.embargoDate)) return null;
  return (
    <div className="small">
      <LockOutlined style={{ color: 'var(--ant-color-warning)' }} /> Embargoed - visible to service staff only, until {fmtDate(f.embargoDate)}
    </div>
  );
}

export default function Knowledge() {
  const { me, products } = useStore();
  const { inScope } = useUi();
  const { message } = App.useApp();
  const { gap } = useDesign();
  const [tab, setTab] = useViewState<TabKey>('kb.tab', 'docs');
  const [q, setQ] = useViewState<string>('kb.q', '');
  const [filters, setFilters] = useViewState<Filters>('kb.filters', NO_FILTERS);

  const wikiOn = inScope('Phase 2');
  const activeTab: TabKey = tab === 'wiki' && !wikiOn ? 'docs' : tab;

  // Every service file the person may open, across products (technicians see embargoed service files, row 26).
  const all: LibRow[] = products().flatMap((p) => visibleFiles(me, p).filter((f) => f.area === 'service').map((f) => ({ file: f, product: p })));
  const term = q.trim().toLowerCase();
  const matches = (x: LibRow) => {
    if (filters.brands.length && !filters.brands.includes(x.product.brand)) return false;
    if (filters.products.length && !filters.products.includes(x.product.id)) return false;
    if (!term) return true;
    return [x.file.name, x.product.name, x.product.brand, x.file.kind].some((v) => v.toLowerCase().includes(term));
  };
  const docs = all.filter((x) => x.file.kind !== 'How-to video' && matches(x) && (!filters.kinds.length || filters.kinds.includes(x.file.kind)))
    .sort((a, b) => b.file.opens30d - a.file.opens30d);
  const videos = all.filter((x) => x.file.kind === 'How-to video' && matches(x)).sort((a, b) => b.file.opens30d - a.file.opens30d);
  const wiki = WIKI.filter((w) => !term || [w.title, w.family, ...w.steps].some((v) => v.toLowerCase().includes(term)));

  // The three most opened documents overall carry the marker (B13).
  const topIds = new Set([...all].filter((x) => x.file.kind !== 'How-to video').sort((a, b) => b.file.opens30d - a.file.opens30d).slice(0, 3).map((x) => x.file.id));
  const topVideo = [...all].filter((x) => x.file.kind === 'How-to video').sort((a, b) => b.file.opens30d - a.file.opens30d)[0]?.file.id;

  const brands = Array.from(new Set(products().map((p) => p.brand))).sort();
  const productOptions = products().filter((p) => !filters.brands.length || filters.brands.includes(p.brand)).map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }));
  const activeFilters = filters.brands.length + filters.products.length + filters.kinds.length;

  const openFile = (f: ProductFile) => message.success(`${f.name} opened`);
  const playVideo = (name: string) => message.success(`Playing ${name}`);

  const cols: ColumnsType<LibRow> = [
    {
      title: 'Document', key: 'name', width: 380,
      render: (_, x) => (
        <Flex gap={10} align="center" style={{ minWidth: 0 }}>
          <span style={{ fontSize: 18, color: 'var(--ant-color-text-secondary)' }}>{fileIcon(x.file)}</span>
          <div style={{ minWidth: 0, lineHeight: 1.3 }}>
            <div className="ellipsis" style={{ maxWidth: 330 }} title={x.file.name}>{x.file.name}</div>
            {isEmbargoed(x.file.embargoDate) ? <EmbargoLine f={x.file} /> : <div className="small muted">{x.file.size}</div>}
          </div>
        </Flex>
      ),
    },
    { title: 'Product', key: 'product', width: 190, render: (_, x) => <div className="ellipsis" style={{ maxWidth: 180 }}>{x.product.name}<div className="small muted ellipsis">{x.product.brand}</div></div> },
    { title: 'Kind', key: 'kind', width: 150, render: (_, x) => <span className="small nowrap">{KIND_LABEL[x.file.kind] || x.file.kind}</span> },
    { title: 'Updated', key: 'updated', width: 120, render: (_, x) => <span className="small nowrap">{fmtDate(x.file.updatedAt)}</span> },
    {
      title: <Tooltip title="How many times technicians opened it in the last 30 days">Opened (30 days)</Tooltip>, key: 'opens', width: 140,
      sorter: (a, b) => a.file.opens30d - b.file.opens30d,
      render: (_, x) => (
        <span className="nowrap">
          {x.file.opens30d}
          {topIds.has(x.file.id) ? <Tooltip title="One of the most opened by technicians"><FireOutlined aria-label="Most opened" style={{ marginLeft: 6, color: 'var(--ant-color-primary)' }} /></Tooltip> : null}
        </span>
      ),
    },
    { title: '', key: 'open', width: 80, align: 'right', render: (_, x) => <Button size="small" onClick={(e) => { e.stopPropagation(); openFile(x.file); }}>Open</Button> },
  ];

  const tabs: { value: TabKey; label: ReactNode }[] = [
    { value: 'docs', label: <span>Documents <span className="muted">{docs.length}</span></span> },
    { value: 'videos', label: <span>How-to videos <span className="muted">{videos.length}</span></span> },
    ...(wikiOn ? [{ value: 'wiki' as const, label: <span>Repair wiki <span className="muted">{wiki.length}</span></span> }] : []),
  ];

  const docsView = (
    <PhoneTable<LibRow> keep={['name', 'product', 'open']}
      rowKey={(x) => x.file.id}
      size="middle"
      columns={cols}
      dataSource={docs}
      rowClassName={() => 'is-clickable'}
      onRow={(x) => ({ onClick: () => openFile(x.file) })}
      pagination={docs.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
      locale={{ emptyText: <EmptyState text={term || activeFilters ? 'No documents match the search or filters.' : 'No service documents yet.'}
        action={term || activeFilters ? <Button onClick={() => { setQ(''); setFilters(NO_FILTERS); }}>Clear search and filters</Button> : undefined} /> }}
    />
  );

  const plate = { background: 'var(--ant-color-fill-quaternary)', borderRadius: 12, padding: 12, height: '100%' } as const;
  const videosView = videos.length ? (
    <Row gutter={[gap, gap]}>
      {videos.map((x) => (
        <Col xs={24} md={12} xl={8} key={x.file.id}>
          <Flex vertical gap={8} style={plate}>
            <button type="button" onClick={() => playVideo(x.file.name)} aria-label={`Play ${x.file.name}`}
              style={{ all: 'unset', cursor: 'pointer', height: 110, borderRadius: 8, background: 'var(--ant-color-fill-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <PlayCircleOutlined style={{ fontSize: 36, color: 'var(--ant-color-text-secondary)' }} />
            </button>
            <div style={{ lineHeight: 1.3 }}>
              <ClampText lines={2} strong>{x.file.name.replace(/\.(mp4|mov)$/i, '')}</ClampText>
              <ClampText className="small muted">{x.product.brand} {x.product.name} · {x.file.size}</ClampText>
              <EmbargoLine f={x.file} />
            </div>
            <Flex justify="space-between" align="center" gap={8} style={{ marginTop: 'auto' }}>
              <span className="small muted">
                {plural(x.file.opens30d, 'view')} in 30 days
                {x.file.id === topVideo ? <span> · <FireOutlined style={{ color: 'var(--ant-color-primary)' }} /> most watched</span> : null}
              </span>
              <Button size="small" icon={<PlayCircleOutlined />} onClick={() => playVideo(x.file.name)}>Play</Button>
            </Flex>
          </Flex>
        </Col>
      ))}
    </Row>
  ) : (
    <EmptyState text={term || activeFilters ? 'No videos match the search or filters.' : 'No how-to videos yet.'}
      action={term || activeFilters ? <Button onClick={() => { setQ(''); setFilters(NO_FILTERS); }}>Clear search and filters</Button> : undefined} />
  );

  const wikiView = (
    <InScope phase="Phase 2">
      <div>
        <Flex align="center" gap={8} className="small muted" style={{ marginBottom: 12 }}>
          <PhasePill phase="Phase 2" /> Guided repair procedures written by the inMusic service team - the global repair standard.
        </Flex>
        {wiki.length ? (
          <Collapse
            items={wiki.map((w) => ({
              key: w.id,
              label: (
                <div style={{ lineHeight: 1.3 }}>
                  <div style={{ fontWeight: 600 }}>{w.title}</div>
                  <div className="small muted">{w.family} · {plural(w.steps.length, 'step')} · updated {fmtDate(daysAgoIso(w.updated))}</div>
                </div>
              ),
              children: (
                <Flex vertical gap={12}>
                  <ol style={{ margin: 0, paddingInlineStart: 20, maxWidth: '75ch' }}>
                    {w.steps.map((s) => <li key={s} style={{ marginBottom: 6 }}>{s}</li>)}
                  </ol>
                  <div>
                    <Button icon={<PlayCircleOutlined />} onClick={() => playVideo(w.video)}>Watch the video</Button>
                    <span className="small muted" style={{ marginLeft: 8 }}>{w.video}</span>
                  </div>
                </Flex>
              ),
            }))}
          />
        ) : <EmptyState text="No procedure matches the search." action={<Button onClick={() => setQ('')}>Clear the search</Button>} />}
      </div>
    </InScope>
  );

  return (
    <>
      <PageHeader
        title="Engineering library"
        desc="Service manuals, schematics, test applications, ECNs, BOMs and how-to videos for every product, most opened first. Embargoed documents are for service staff only."
      />
      <Card
        title={<Segmented<TabKey> value={activeTab} onChange={setTab} options={tabs} aria-label="Library section" />}
        extra={
          <Flex gap={8}>
            <Input allowClear prefix={<SearchOutlined />} placeholder={activeTab === 'wiki' ? 'Search procedures' : 'Search documents and products'}
              value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 250 }} aria-label="Search the library" />
            <FilterDrawer activeCount={activeFilters} onReset={() => setFilters(NO_FILTERS)} title="Filter the library">
              <div>
                <FieldLabel hint="Documents for products of these brands.">Brand</FieldLabel>
                <Select mode="multiple" allowClear placeholder="Any brand" value={filters.brands}
                  onChange={(v: string[]) => setFilters({ ...filters, brands: v, products: filters.products.filter((id) => products().some((p) => p.id === id && (!v.length || v.includes(p.brand)))) })}
                  options={brands.map((b) => ({ value: b, label: b }))} style={{ width: '100%' }} aria-label="Brand" />
              </div>
              <div>
                <FieldLabel hint="Documents for these products.">Product</FieldLabel>
                <Select mode="multiple" allowClear showSearch={{ optionFilterProp: 'label' }} placeholder="Any product" value={filters.products}
                  onChange={(v: string[]) => setFilters({ ...filters, products: v })} options={productOptions} style={{ width: '100%' }} aria-label="Product" />
              </div>
              <div>
                <FieldLabel hint="Applies to the Documents tab.">Kind of document</FieldLabel>
                <Checkbox.Group value={filters.kinds} onChange={(v) => setFilters({ ...filters, kinds: v as FileKind[] })}
                  options={DOC_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] || k }))} style={{ display: 'grid', gap: 8 }} />
              </div>
              {wikiOn ? <p className="small muted" style={{ margin: 0 }}>The repair wiki uses the search only.</p> : null}
            </FilterDrawer>
          </Flex>
        }
      >
        {activeTab === 'docs' ? docsView : activeTab === 'videos' ? videosView : wikiView}
      </Card>
    </>
  );
}
