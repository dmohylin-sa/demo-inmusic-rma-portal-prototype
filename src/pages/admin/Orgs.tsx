// Partner organisations: retailers, distributors and 3P service centres. Each holds the scope every one of its
// staff logins inherits (brands, centres, territories, return and repair rights).
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { App, Button, Card, Drawer, Flex, Input, Segmented, Select, Switch, Tooltip, type TableColumnsType } from 'antd';
import { CheckOutlined, MinusOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { EmptyState, FieldError, FieldLabel, PageHeader, PhoneTable } from '../../components/common';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import StatusTag, { type StatusMap } from '../../design/base/components/StatusTag';
import { BRANDS, TERRITORIES } from '../../data/constants';
import type { Organisation, OrgStatus, OrgType, Territory } from '../../data/types';
import { centreForCountry, territoryOf } from '../../lib/rules';

const ORG_TYPE: Record<OrgType, string> = { retailer: 'Retailer', distributor: 'Distributor', '3p': '3P service centre' };
const ORG_STATUS: StatusMap = {
  active: { label: 'Active', color: 'success' },
  suspended: { label: 'Suspended', color: 'warning' },
  deactivated: { label: 'Deactivated', color: 'default' },
};
const COUNTRY: Record<string, string> = {
  US: 'United States', CA: 'Canada', UK: 'United Kingdom', IE: 'Ireland', DE: 'Germany', AT: 'Austria', CH: 'Switzerland',
  NL: 'Netherlands', BE: 'Belgium', LU: 'Luxembourg', ES: 'Spain', PT: 'Portugal', SE: 'Sweden', JP: 'Japan', AU: 'Australia',
};
const countryName = (c: string) => COUNTRY[c] || c;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Tab = 'all' | OrgType;
interface Filters { status: OrgStatus[]; brands: string[]; territories: Territory[]; returns: 'any' | 'yes' | 'no' }
const NO_FILTERS: Filters = { status: [], brands: [], territories: [], returns: 'any' };

type OrgForm = Omit<Organisation, 'id' | 'createdAt' | 'status' | 'type'> & { type: OrgType | null };
const EMPTY_FORM: OrgForm = {
  name: '', type: null, country: '', brands: [], centreIds: [], territories: [], returnRights: true, repairRights: false,
  labelEligible: true, billing: '', phone: '', email: '', stores: [],
};

function Yes({ on }: { on: boolean }) {
  return on
    ? <CheckOutlined style={{ color: 'var(--ant-color-success)' }} aria-label="Yes" />
    : <MinusOutlined className="muted" aria-label="No" />;
}

export default function Orgs() {
  const { db, centreById } = useStore();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const statusParam = params.get('status') as OrgStatus | null;

  const [tab, setTab] = useViewState<Tab>('admin-orgs-tab', 'all', statusParam ? 'all' : null);
  const [q, setQ] = useViewState('admin-orgs-q', '', statusParam ? '' : null);
  const [filters, setFilters] = useViewState<Filters>('admin-orgs-filters', NO_FILTERS, statusParam ? { ...NO_FILTERS, status: [statusParam] } : null);
  const [drawer, setDrawer] = useState({ open: false, seq: 0 });

  const staffCount = useMemo(() => {
    const m = new Map<string, number>();
    db.users.forEach((u) => { if (u.orgId) m.set(u.orgId, (m.get(u.orgId) || 0) + 1); });
    return m;
  }, [db.users]);

  const needle = q.trim().toLowerCase();
  const rows = db.orgs.filter((o) => {
    if (tab !== 'all' && o.type !== tab) return false;
    if (needle && ![o.name, countryName(o.country), o.email].some((v) => v.toLowerCase().includes(needle))) return false;
    if (filters.status.length && !filters.status.includes(o.status)) return false;
    if (filters.brands.length && !o.brands.some((b) => filters.brands.includes(b))) return false;
    if (filters.territories.length && !o.territories.some((t) => filters.territories.includes(t as Territory))) return false;
    if (filters.returns === 'yes' && !o.returnRights) return false;
    if (filters.returns === 'no' && o.returnRights) return false;
    return true;
  });
  const activeFilters = (filters.status.length ? 1 : 0) + (filters.brands.length ? 1 : 0) + (filters.territories.length ? 1 : 0) + (filters.returns !== 'any' ? 1 : 0);

  const listText = (items: string[], all: number, allText: string) => (items.length >= all ? allText : items.join(', ') || '-');

  const columns: TableColumnsType<Organisation> = [
    {
      title: 'Organisation', key: 'name', width: 190,
      sorter: (a, b) => a.name.localeCompare(b.name), defaultSortOrder: 'ascend',
      render: (_, o) => (
        <div style={{ lineHeight: 1.3, minWidth: 0 }}>
          <div className="ellipsis" style={{ fontWeight: 600, maxWidth: 158 }}>{o.name}</div>
          <div className="muted small">{countryName(o.country)}</div>
        </div>
      ),
    },
    { title: 'Type', key: 'type', width: 150, render: (_, o) => <span className="nowrap">{ORG_TYPE[o.type]}</span> },
    {
      title: 'Brands', key: 'brands', width: 160,
      render: (_, o) => {
        const text = listText(o.brands, BRANDS.length, 'All brands');
        return <Tooltip title={o.brands.join(', ')}><div className="ellipsis" style={{ maxWidth: 128 }}>{text}</div></Tooltip>;
      },
    },
    {
      title: 'Centres', key: 'centres', width: 150, responsive: ['xxl'],
      render: (_, o) => {
        const text = o.centreIds.map((id) => centreById(id)?.name || id).join(', ') || '-';
        return <Tooltip title={text}><div className="ellipsis" style={{ maxWidth: 118 }}>{text}</div></Tooltip>;
      },
    },
    {
      title: 'Territories', key: 'territories', width: 120,
      render: (_, o) => <Tooltip title={o.territories.join(', ')}><div className="ellipsis" style={{ maxWidth: 88 }}>{o.territories.join(', ') || '-'}</div></Tooltip>,
    },
    {
      title: <Tooltip title="Return rights: its staff can raise RMAs. Repair rights: requests that pass the checks are approved automatically.">Rights</Tooltip>,
      key: 'rights', width: 115,
      render: (_, o) => (
        <div className="small" style={{ lineHeight: 1.45 }}>
          <div><Yes on={o.returnRights} /> returns</div>
          <div><Yes on={o.repairRights} /> repairs</div>
        </div>
      ),
    },
    { title: 'Status', key: 'status', width: 125, render: (_, o) => <span className="status-pill"><StatusTag status={o.status} map={ORG_STATUS} /></span> },
    {
      title: 'Staff', key: 'staff', width: 90, align: 'right',
      sorter: (a, b) => (staffCount.get(a.id) || 0) - (staffCount.get(b.id) || 0),
      render: (_, o) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{staffCount.get(o.id) || 0}</span>,
    },
  ];

  const count = (t: OrgType) => db.orgs.filter((o) => o.type === t).length;
  const tabOptions = [
    { value: 'all' as Tab, label: `All ${db.orgs.length}` },
    { value: 'retailer' as Tab, label: `Retailers ${count('retailer')}` },
    { value: 'distributor' as Tab, label: `Distributors ${count('distributor')}` },
    { value: '3p' as Tab, label: `3P service centres ${count('3p')}` },
  ];

  return (
    <>
      <PageHeader
        title="Partner organisations"
        desc="Retailers, distributors and 3P service centres. Scope is set once per organisation and every one of its staff logins inherits it."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawer((d) => ({ open: true, seq: d.seq + 1 }))}>New organisation</Button>}
      />
      <Card
        title={<Segmented<Tab> options={tabOptions} value={tab} onChange={setTab} />}
        extra={
          <Flex gap={8} wrap>
            <Input prefix={<SearchOutlined />} placeholder="Search name or country" allowClear value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240 }} />
            <FilterDrawer activeCount={activeFilters} onReset={() => setFilters(NO_FILTERS)}>
              <div>
                <FieldLabel hint="Active, suspended or deactivated.">Status</FieldLabel>
                <Select<OrgStatus[]> mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any status" value={filters.status}
                  onChange={(v) => setFilters({ ...filters, status: v })}
                  options={(['active', 'suspended', 'deactivated'] as OrgStatus[]).map((s) => ({ value: s, label: String(ORG_STATUS[s].label) }))} />
              </div>
              <div>
                <FieldLabel hint="Partners that carry any of these brands.">Brand</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any brand" value={filters.brands}
                  onChange={(v) => setFilters({ ...filters, brands: v })} options={BRANDS.map((b) => ({ value: b, label: b }))} />
              </div>
              <div>
                <FieldLabel hint="Partners that sell in any of these markets.">Territory</FieldLabel>
                <Select<Territory[]> mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any territory" value={filters.territories}
                  onChange={(v) => setFilters({ ...filters, territories: v })} options={TERRITORIES.map((t) => ({ value: t, label: t }))} />
              </div>
              <div>
                <FieldLabel hint="Whether the partner may return units to inMusic.">Return rights</FieldLabel>
                <Segmented<Filters['returns']> block value={filters.returns} onChange={(v) => setFilters({ ...filters, returns: v })}
                  options={[{ value: 'any', label: 'Any' }, { value: 'yes', label: 'Can return' }, { value: 'no', label: 'Cannot return' }]} />
              </div>
            </FilterDrawer>
          </Flex>
        }
      >
        <PhoneTable<Organisation> keep={['name', 'type', 'status']}
          rowKey="id"
          columns={columns}
          dataSource={rows}
          rowClassName={() => 'is-clickable'}
          onRow={(o) => ({ onClick: () => nav(`/admin/orgs/${o.id}`) })}
          pagination={rows.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <EmptyState text="No organisations match this view."
                action={<Button onClick={() => { setTab('all'); setQ(''); setFilters(NO_FILTERS); }}>Show all organisations</Button>} />
            ),
          }}
        />
      </Card>
      <NewOrgDrawer key={drawer.seq} open={drawer.open} onClose={() => setDrawer((d) => ({ ...d, open: false }))} />
    </>
  );
}

function NewOrgDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, createOrg } = useStore();
  const { message } = App.useApp();
  const nav = useNavigate();
  const [f, setF] = useState<OrgForm>(EMPTY_FORM);
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));

  const name = f.name.trim();
  const dup = name ? db.orgs.find((o) => o.name.trim().toLowerCase() === name.toLowerCase()) : undefined;
  const errors: Record<string, string | null> = {
    name: !name ? 'Enter the organisation\'s name.' : dup ? `${dup.name} already exists.` : null,
    type: !f.type ? 'Pick the partner type.' : null,
    country: !f.country ? 'Pick the country it is based in.' : null,
    brands: !f.brands.length ? 'Pick at least one brand its staff may see.' : null,
    // Distributors cannot return units, so they need no service centre.
    centres: f.type !== 'distributor' && !f.centreIds.length ? 'Pick at least one service centre.' : null,
    territories: !f.territories.length ? 'Pick at least one territory.' : null,
    email: !f.email.trim() ? 'Enter a contact email for the organisation.' : !EMAIL_RE.test(f.email.trim()) ? 'This is not a valid email address, for example returns@partner.example.' : null,
  };
  const show = (k: string) => (tried || touched[k]) && !!errors[k];
  const valid = Object.values(errors).every((e) => !e);

  const setType = (type: OrgType) => setF({
    ...f, type,
    // Good defaults per type: distributors cannot return units to inMusic; retailers can and get the paid label.
    returnRights: type === 'retailer', labelEligible: type === 'retailer', repairRights: false,
  });
  const setCountry = (country: string) => setF({
    ...f, country,
    territories: f.territories.length ? f.territories : [territoryOf(country)],
    centreIds: f.centreIds.length || f.type === 'distributor' ? f.centreIds : [centreForCountry(country)].filter((id) => db.centres.some((c) => c.id === id)),
  });

  const submit = () => {
    setTried(true);
    if (!valid || !f.type) return;
    const id = createOrg({ ...f, type: f.type, name, email: f.email.trim(), phone: f.phone.trim(), billing: f.billing.trim() });
    message.success(`${name} created - add its staff logins next`);
    onClose();
    if (id) nav(`/admin/orgs/${id}`);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="New organisation"
      size={500}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={submit}>Create organisation</Button>
        </Flex>
      }
    >
      <Flex vertical gap={18}>
        <div>
          <FieldLabel hint="The company name, as staff and partners see it." required>Name</FieldLabel>
          <Input value={f.name} status={show('name') ? 'error' : undefined} onBlur={() => touch('name')} placeholder="Sound Supply Co."
            onChange={(e) => setF({ ...f, name: e.target.value })} />
          <FieldError show={show('name')} text={errors.name} />
          {show('name') && dup ? <Button type="link" size="small" style={{ padding: 0 }} onClick={() => { onClose(); nav(`/admin/orgs/${dup.id}`); }}>Open {dup.name}</Button> : null}
        </div>
        <div>
          <FieldLabel hint="Sets its default return and repair rights." required>Type</FieldLabel>
          <Select<OrgType> style={{ width: '100%' }} value={f.type} placeholder="Pick a type" status={show('type') ? 'error' : undefined}
            onChange={(v) => { setType(v); touch('type'); }}
            options={(Object.keys(ORG_TYPE) as OrgType[]).map((t) => ({ value: t, label: ORG_TYPE[t] }))} />
          <FieldError show={show('type')} text={errors.type} />
        </div>
        <div>
          <FieldLabel required hint="Sets a starting territory and service centre you can change.">Country</FieldLabel>
          <Select style={{ width: '100%' }} showSearch={{ optionFilterProp: 'label' }} value={f.country || null} placeholder="Pick a country" status={show('country') ? 'error' : undefined}
            onChange={(v) => { setCountry(v); touch('country'); }}
            options={Object.entries(COUNTRY).map(([code, label]) => ({ value: code, label }))} />
          <FieldError show={show('country')} text={errors.country} />
        </div>
        <div>
          <FieldLabel hint="Its staff see RMAs and products of these brands only." required>Brands</FieldLabel>
          <Select mode="multiple" style={{ width: '100%' }} value={f.brands} placeholder="Brands its staff may see" status={show('brands') ? 'error' : undefined}
            onChange={(v) => { setF({ ...f, brands: v }); touch('brands'); }} options={BRANDS.map((b) => ({ value: b, label: b }))} />
          <FieldError show={show('brands')} text={errors.brands} />
        </div>
        <div>
          <FieldLabel required={f.type !== 'distributor'} optional={f.type === 'distributor'}
            hint={f.type === '3p' ? 'The centre this partner runs.' : f.type === 'distributor' ? 'Distributors do not return units to inMusic.' : 'Where its returns go.'}>Service centres</FieldLabel>
          <Select mode="multiple" style={{ width: '100%' }} value={f.centreIds} placeholder="Pick centres" status={show('centres') ? 'error' : undefined}
            onChange={(v) => { setF({ ...f, centreIds: v }); touch('centres'); }} options={db.centres.map((c) => ({ value: c.id, label: c.name }))} />
          <FieldError show={show('centres')} text={errors.centres} />
        </div>
        <div>
          <FieldLabel hint="The markets it sells in." required>Territories</FieldLabel>
          <Select mode="multiple" style={{ width: '100%' }} value={f.territories} placeholder="Pick territories" status={show('territories') ? 'error' : undefined}
            onChange={(v) => { setF({ ...f, territories: v }); touch('territories'); }} options={TERRITORIES.map((t) => ({ value: t, label: t }))} />
          <FieldError show={show('territories')} text={errors.territories} />
        </div>
        <Flex vertical gap={12}>
          <Flex justify="space-between" align="center" gap={12}>
            <FieldLabel hint="Its staff can raise RMAs.">Return rights</FieldLabel>
            <Switch checked={f.returnRights} onChange={(v) => setF({ ...f, returnRights: v })} aria-label="Return rights" />
          </Flex>
          <Flex justify="space-between" align="center" gap={12}>
            <FieldLabel hint="Requests that pass the checks are approved automatically.">Repair rights</FieldLabel>
            <Switch checked={f.repairRights} onChange={(v) => setF({ ...f, repairRights: v })} aria-label="Repair rights" />
          </Flex>
          <Flex justify="space-between" align="center" gap={12}>
            <FieldLabel hint="inMusic pays the courier collection for approved RMAs.">Courier label</FieldLabel>
            <Switch checked={f.labelEligible} onChange={(v) => setF({ ...f, labelEligible: v })} aria-label="Courier label eligibility" />
          </Flex>
        </Flex>
        <div>
          <FieldLabel hint="RMA paperwork and account notices go here." required>Contact email</FieldLabel>
          <Input value={f.email} status={show('email') ? 'error' : undefined} onBlur={() => touch('email')} placeholder="returns@partner.example"
            onChange={(e) => setF({ ...f, email: e.target.value })} />
          <FieldError show={show('email')} text={errors.email} />
        </div>
        <div>
          <FieldLabel hint="For the CX team to call about a return." optional>Phone</FieldLabel>
          <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+1 555 010 2030" />
        </div>
        <div>
          <FieldLabel hint="Used on estimates and credits." optional>Billing address</FieldLabel>
          <Input.TextArea value={f.billing} onChange={(e) => setF({ ...f, billing: e.target.value })} autoSize={{ minRows: 2, maxRows: 4 }} />
        </div>
      </Flex>
    </Drawer>
  );
}
