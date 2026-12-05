// Product database (inMusic staff) and Product library (partners): one search, one Filter drawer, cards or a
// table, and "Add product" for Product and Compliance admins. Partners see their brands only, nothing embargoed.
import { useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  App, AutoComplete, Button, Card, Checkbox, Col, Drawer, Flex, Form, Input, Row, Segmented, Select, Tag, Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AppstoreOutlined, DownloadOutlined, FileTextOutlined, PlusOutlined, SearchOutlined, UnorderedListOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { canEditProduct, isEmbargoed, isPartner, seesCosts, visibleFiles } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import EntityCard from '../../design/base/components/EntityCard';
import ClampText from '../../design/base/components/ClampText';
import { EmptyState, FieldLabel, Kv, PageHeader, ProductCell, ProductThumb, PhoneTable } from '../../components/common';
import { useUndo } from '../../components/useUndo';
import { BRANDS, SAP_REGIONS, TERRITORIES } from '../../data/constants';
import type { Product, SapRegion, Territory } from '../../data/types';
import { fmtDate, money, nowIso, uid } from '../../lib/format';

type Flag = 'embargoed' | 'recall' | 'eol';
interface Filters { brands: string[]; categories: string[]; dnr: Territory[]; flags: Flag[] }
const NO_FILTERS: Filters = { brands: [], categories: [], dnr: [], flags: [] };

const REGION_LABEL: Record<SapRegion, string> = { USA: 'USA', CA: 'Canada', UK: 'United Kingdom', EU: 'Europe', JP: 'Japan', AU: 'Australia' };

const dnrList = (p: Product) => TERRITORIES.filter((t) => p.dnr[t]);

function matches(p: Product, q: string) {
  if (!q) return true;
  const hay = [p.name, p.short, p.sku, p.brand, p.category, p.engineeringCode, ...Object.values(p.sapSkus), ...Object.values(p.eans)]
    .filter(Boolean).join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** Pills on a product: embargo (staff), recall (inMusic staff only), end of life. Null when there is none. */
function productFlags(p: Product, { embargo, recall }: { embargo: boolean; recall: boolean }) {
  const tags = [];
  if (embargo && isEmbargoed(p.embargoDate)) {
    tags.push(<Tooltip key="emb" title={`Hidden from partners until ${fmtDate(p.embargoDate)}`}><Tag color="warning">Embargoed</Tag></Tooltip>);
  }
  if (recall && p.recall) tags.push(<Tooltip key="rec" title={p.recall.title}><Tag color="error">Recall</Tag></Tooltip>);
  if (p.eol) tags.push(<Tag key="eol">End of life</Tag>);
  return tags.length ? <Flex gap={4} wrap>{tags}</Flex> : null;
}

export default function ProductList() {
  const { me, db, products } = useStore();
  const { gap } = useDesign();
  const { message } = App.useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const library = me?.role === 'retailer' || me?.role === 'distributor';
  const staff = !library;
  const internal = !isPartner(me);
  const costs = seesCosts(me);
  const [q, setQ] = useViewState<string>('products.q', '', params.get('q'));
  const [view, setView] = useViewState<'cards' | 'table'>('products.view', library ? 'cards' : 'table');
  const [filters, setFilters] = useViewState<Filters>('products.filters', NO_FILTERS);
  const [adding, setAdding] = useState(false);

  const all = products();
  const brandOptions = useMemo(() => [...new Set(all.map((p) => p.brand))].sort(), [all]);
  const categoryOptions = useMemo(() => [...new Set(all.map((p) => p.category))].sort(), [all]);

  const rows = all
    .filter((p) => matches(p, q.trim()))
    .filter((p) => !filters.brands.length || filters.brands.includes(p.brand))
    .filter((p) => !filters.categories.length || filters.categories.includes(p.category))
    .filter((p) => !staff || !filters.dnr.length || filters.dnr.some((t) => p.dnr[t]))
    .filter((p) => !staff || !filters.flags.includes('embargoed') || isEmbargoed(p.embargoDate))
    .filter((p) => !internal || !filters.flags.includes('recall') || !!p.recall)
    .filter((p) => !filters.flags.includes('eol') || p.eol)
    .sort((a, b) => a.name.localeCompare(b.name));

  const activeCount = [filters.brands.length, filters.categories.length, staff ? filters.dnr.length : 0, filters.flags.length].filter(Boolean).length;
  const open = (p: Product) => nav(`/products/${p.id}`);
  const onKey = (p: Product) => (e: KeyboardEvent) => { if (e.key === 'Enter') open(p); };

  const flagOptions = [
    ...(staff ? [{ value: 'embargoed', label: 'Embargoed' }] : []),
    ...(internal ? [{ value: 'recall', label: 'Active recall' }] : []),
    { value: 'eol', label: 'End of life' },
  ];

  const columns: ColumnsType<Product> = [
    {
      title: 'Product', key: 'product', width: 240, sorter: (a, b) => a.name.localeCompare(b.name),
      render: (_, p) => <ProductCell product={p} sub={`${p.brand} · ${p.category}`} />,
    },
    {
      title: 'SKU', key: 'sku', width: 160, sorter: (a, b) => a.sku.localeCompare(b.sku),
      render: (_, p) => (
        <div>
          <div className="mono nowrap">{p.sku}</div>
          {internal ? <div className="muted small nowrap">Eng. {p.engineeringCode || '-'}</div> : null}
        </div>
      ),
    },
    ...(staff ? [
      {
        title: 'Do Not Repair', key: 'dnr', width: 150,
        render: (_: unknown, p: Product) => {
          const list = dnrList(p);
          return list.length ? <span className="small">{list.join(', ')}</span> : <span className="muted small">None</span>;
        },
      },
      {
        title: 'Embargo', key: 'embargo', width: 130, responsive: ['xxl' as const],
        sorter: (a: Product, b: Product) => (a.embargoDate || '').localeCompare(b.embargoDate || ''),
        render: (_: unknown, p: Product) => (isEmbargoed(p.embargoDate)
          ? <span className="small nowrap">Until {fmtDate(p.embargoDate)}</span>
          : <span className="muted small">None</span>),
      },
    ] : [{ title: 'Category', key: 'cat', width: 170, render: (_: unknown, p: Product) => <span className="small">{p.category}</span> }]),
    {
      title: 'Notices', key: 'flags', width: 140,
      render: (_, p) => productFlags(p, { embargo: false, recall: internal }) ?? <span className="muted small">-</span>,
    },
    ...(costs ? [
      { title: 'Cost', key: 'cost', width: 90, align: 'right' as const, render: (_: unknown, p: Product) => <span className="nowrap">{p.sap.cost ? money(p.sap.cost) : '-'}</span> },
      { title: 'Trade price', key: 'trade', width: 110, align: 'right' as const, render: (_: unknown, p: Product) => <span className="nowrap">{p.sap.tradePrice ? money(p.sap.tradePrice) : '-'}</span> },
    ] : []),
  ];

  const filtered = !!q.trim() || activeCount > 0;
  const empty = (
    <EmptyState
      text={filtered
        ? `No products match${q.trim() ? ` "${q.trim()}"` : ''}${activeCount ? ' with these filters' : ''}.`
        : library ? 'No products are available for your brands yet.' : 'No products yet.'}
      action={filtered ? <Button onClick={() => { setQ(''); setFilters(NO_FILTERS); }}>Clear search and filters</Button> : undefined}
    />
  );

  return (
    <div>
      <PageHeader
        title={library ? 'Product library' : 'Product database'}
        desc={library
          ? 'Products of your brands with their marketing and sales material. Open a product to see every file.'
          : 'Every inMusic product with its regional SKUs, Do Not Repair status, embargo and files.'}
        extra={canEditProduct(me) ? <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>Add product</Button> : null}
      />
      <Card
        title={
          <Segmented<'cards' | 'table'>
            value={view}
            onChange={setView}
            options={[
              { value: 'cards', label: 'Cards', icon: <AppstoreOutlined /> },
              { value: 'table', label: 'Table', icon: <UnorderedListOutlined /> },
            ]}
          />
        }
        extra={
          <Flex gap={8} wrap>
            <Input
              prefix={<SearchOutlined />}
              placeholder="Search name, SKU or EAN"
              allowClear
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ width: 240 }}
              aria-label="Search products"
            />
            <FilterDrawer activeCount={activeCount} onReset={() => setFilters(NO_FILTERS)}>
              <Form layout="vertical" component="div" requiredMark={false}>
                <Form.Item label={<FieldLabel hint="Products of any of these brands.">Brand</FieldLabel>}>
                  <Select mode="multiple" allowClear placeholder="All brands" value={filters.brands}
                    onChange={(v: string[]) => setFilters({ ...filters, brands: v })}
                    options={brandOptions.map((b) => ({ value: b, label: b }))} />
                </Form.Item>
                <Form.Item label={<FieldLabel hint="Products in any of these categories.">Category</FieldLabel>}>
                  <Select mode="multiple" allowClear placeholder="All categories" value={filters.categories}
                    onChange={(v: string[]) => setFilters({ ...filters, categories: v })}
                    options={categoryOptions.map((c) => ({ value: c, label: c }))} />
                </Form.Item>
                {staff ? (
                  <Form.Item label={<FieldLabel hint="Marked Do Not Repair in any of these markets.">Do Not Repair in</FieldLabel>}>
                    <Select mode="multiple" allowClear placeholder="Any territory" value={filters.dnr}
                      onChange={(v: Territory[]) => setFilters({ ...filters, dnr: v })}
                      options={TERRITORIES.map((t) => ({ value: t, label: t }))} />
                  </Form.Item>
                ) : null}
                <Form.Item label={<FieldLabel hint="Products that carry any of these flags.">Show only</FieldLabel>}>
                  <Checkbox.Group
                    value={filters.flags}
                    onChange={(v) => setFilters({ ...filters, flags: v as Flag[] })}
                    options={flagOptions}
                  />
                </Form.Item>
              </Form>
            </FilterDrawer>
          </Flex>
        }
      >
        {view === 'table' ? (
          <PhoneTable<Product> keep={['product', 'flags']}
            rowKey="id"
            columns={columns}
            dataSource={rows}
            size="middle"
            rowClassName={() => 'is-clickable'}
            onRow={(p) => ({ onClick: () => open(p) })}
            pagination={rows.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: empty }}
          />
        ) : rows.length ? (
          <Row gutter={[gap, gap]}>
            {rows.map((p) => {
              const top = library ? [...visibleFiles(me, p)].sort((a, b) => b.opens30d - a.opens30d)[0] : null;
              return (
                <Col xs={24} md={12} xl={8} key={p.id}>
                  <EntityCard
                    hoverable
                    size="small"
                    role="link"
                    tabIndex={0}
                    aria-label={`Open ${p.name}`}
                    onClick={() => open(p)}
                    onKeyDown={onKey(p)}
                    title={
                      <Flex gap={10} align="center" style={{ minWidth: 0 }}>
                        <ProductThumb product={p} size={34} />
                        <div style={{ minWidth: 0, lineHeight: 1.25 }}>
                          <ClampText>{p.name}</ClampText>
                          <ClampText className="muted small" style={{ fontWeight: 400 }}>{p.brand}</ClampText>
                        </div>
                      </Flex>
                    }
                    extra={productFlags(p, { embargo: staff, recall: internal })}
                    note={library ? (
                      top ? (
                        <>
                          <ClampText style={{ color: 'var(--ant-color-text)' }}><FileTextOutlined /> {top.name}</ClampText>
                          <ClampText>Most downloaded by partners · {top.opens30d} in 30 days</ClampText>
                        </>
                      ) : 'No marketing files yet'
                    ) : undefined}
                    footer={library && top ? (
                      <Button size="small" icon={<DownloadOutlined />} aria-label={`Download ${top.name}`}
                        onClick={() => message.success(`${top.name} downloaded`)}>
                        Download
                      </Button>
                    ) : undefined}
                  >
                    <Kv columns={1} clamp rows={[
                      ['SKU', <span key="sku" className="mono">{p.sku}</span>],
                      ['Category', p.category],
                      ...(staff ? [['Do Not Repair', dnrList(p).join(', ') || 'None'] as [string, string]] : []),
                      ...(costs ? [['Trade price', p.sap.tradePrice ? money(p.sap.tradePrice) : '-'] as [string, string]] : []),
                    ]} />
                  </EntityCard>
                </Col>
              );
            })}
          </Row>
        ) : empty}
      </Card>
      {canEditProduct(me) ? (
        <AddProductDrawer open={adding} onClose={() => setAdding(false)} existing={db.products} categories={categoryOptions} />
      ) : null}
    </div>
  );
}

interface AddForm {
  sku: string;
  brand: string;
  name: string;
  category: string;
  engineeringCode: string;
  sapSkus?: Partial<Record<SapRegion, string>>;
  eans?: Partial<Record<SapRegion, string>>;
}

/** Create a parent SKU with brand, name, category, engineering code, regional SAP SKUs and EANs. */
function AddProductDrawer({ open, onClose, existing, categories }: { open: boolean; onClose: () => void; existing: Product[]; categories: string[] }) {
  const { me, createProduct } = useStore();
  const undo = useUndo();
  const nav = useNavigate();
  const [form] = Form.useForm<AddForm>();

  const fillFromParent = () => {
    const sku = String(form.getFieldValue('sku') || '').trim().toUpperCase();
    if (!sku) { void form.validateFields(['sku']); return; }
    const current = (form.getFieldValue('sapSkus') || {}) as Partial<Record<SapRegion, string>>;
    form.setFieldValue('sapSkus', Object.fromEntries(SAP_REGIONS.map((r) => [r, current[r] || `${sku}-${r}`])));
  };

  const submit = (v: AddForm) => {
    const sku = v.sku.trim().toUpperCase();
    const pid = String(Math.max(1000, ...existing.map((p) => Number(p.pid) || 0)) + 1).padStart(4, '0');
    const now = nowIso();
    const product: Product = {
      id: uid('p'), pid, sku, brand: v.brand, name: v.name.trim(), short: v.name.trim(), category: v.category.trim(),
      engineeringCode: v.engineeringCode.trim(),
      sapSkus: Object.fromEntries(SAP_REGIONS.map((r) => [r, v.sapSkus?.[r]?.trim() || ''])) as Record<SapRegion, string>,
      eans: Object.fromEntries(SAP_REGIONS.filter((r) => v.eans?.[r]?.trim()).map((r) => [r, v.eans?.[r]?.trim() || ''])) as Partial<Record<SapRegion, string>>,
      dnr: { USA: false, Canada: false, Europe: false, Japan: false, Australia: false },
      embargoDate: null, recall: null, eol: false,
      sap: { cost: 0, tradePrice: 0, msrp: 0, currency: 'USD', lastSync: now },
      parts: [], files: [], dateAdded: now, lastModified: { at: now, by: me?.name || 'System' },
    };
    undo(`${product.name} added to the product database`, () => createProduct(product));
    form.resetFields();
    onClose();
    nav(`/products/${product.id}`);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add product"
      size={560}
      destroyOnHidden
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => form.submit()}>Add product</Button>
        </Flex>
      }
    >
      <Form<AddForm> form={form} layout="vertical" requiredMark={false} onFinish={submit}>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item name="sku" validateTrigger="onBlur"
              label={<FieldLabel required hint="Letters, digits and hyphens, for example AKP-MPCONE.">Parent SKU</FieldLabel>}
              rules={[
                { required: true, message: 'Enter the parent SKU' },
                { pattern: /^[A-Za-z0-9-]{3,}$/, message: 'Use letters, digits and hyphens only (at least 3)' },
                {
                  validator: (_, value: string) => {
                    const hit = value ? existing.find((p) => p.sku.toUpperCase() === value.trim().toUpperCase()) : null;
                    return hit ? Promise.reject(new Error(`${hit.name} already uses this SKU. Choose another one.`)) : Promise.resolve();
                  },
                },
              ]}>
              <Input className="mono" placeholder="AKP-MPCONE" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="brand" label={<FieldLabel required hint="Partners with this brand see the product.">Brand</FieldLabel>} rules={[{ required: true, message: 'Choose the brand' }]}>
              <Select placeholder="Choose a brand" options={BRANDS.map((b) => ({ value: b, label: b }))} showSearch />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="name" label={<FieldLabel required hint="As printed on the box and in the catalogue.">Product name</FieldLabel>} rules={[{ required: true, whitespace: true, message: 'Enter the product name' }]}>
              <Input placeholder="MPC One+" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="category" label={<FieldLabel required hint="Pick one in use, or type a new one.">Category</FieldLabel>} rules={[{ required: true, whitespace: true, message: 'Choose or type a category' }]}>
              <AutoComplete
                placeholder="Choose or type"
                options={categories.map((c) => ({ value: c }))}
                filterOption={(input, o) => String(o?.value || '').toLowerCase().includes(input.toLowerCase())}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="engineeringCode" label={<FieldLabel required hint="The internal code engineering uses for the model.">Engineering code</FieldLabel>} rules={[{ required: true, whitespace: true, message: 'Enter the engineering code' }]}>
              <Input className="mono" placeholder="ENG-1234" />
            </Form.Item>
          </Col>
        </Row>
        <Flex justify="space-between" align="baseline" gap={8} wrap style={{ marginBottom: 8 }}>
          <FieldLabel optional hint="The SAP SKU and the 13-digit EAN for each region.">Regional SAP SKUs and EANs</FieldLabel>
          <Button type="link" size="small" onClick={fillFromParent}>Fill SKUs from the parent SKU</Button>
        </Flex>
        {SAP_REGIONS.map((r) => (
          <Row gutter={12} key={r} align="top">
            <Col xs={24} sm={6}><div className="small" style={{ paddingTop: 6, fontWeight: 600 }}>{REGION_LABEL[r]}</div></Col>
            <Col xs={12} sm={9}>
              <Form.Item name={['sapSkus', r]}>
                <Input className="mono" placeholder={`SAP SKU (${r})`} aria-label={`SAP SKU for ${REGION_LABEL[r]}`} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={9}>
              <Form.Item name={['eans', r]} rules={[{ pattern: /^\d{13}$/, message: 'An EAN has 13 digits' }]}>
                <Input className="mono" placeholder="EAN, 13 digits" inputMode="numeric" maxLength={13} aria-label={`EAN for ${REGION_LABEL[r]}`} />
              </Form.Item>
            </Col>
          </Row>
        ))}
        <p className="muted small" style={{ marginTop: 4 }}>
          Do Not Repair, embargo and files are set on the product page once it is added. Prices and stock come from the SAP data.
        </p>
      </Form>
    </Drawer>
  );
}
