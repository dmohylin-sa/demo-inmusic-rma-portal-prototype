// RMA lookup (rows 44, 27, 30): "My RMAs" for a retail partner, the full lookup for CX, Department Admins (read only)
// and the Super Admin. Tabs, one search over every identifier, the rest in the Filter drawer; a serial search shows
// that unit's history. Tab, search and filters survive opening an RMA and going Back.
import { useNavigate, useSearchParams } from 'react-router';
import { Alert, Button, Card, DatePicker, Flex, Input, Segmented, Select, Tooltip } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { orgOf } from '../../store/scope';
import { FieldLabel, PageHeader, RmaStatus } from '../../components/common';
import { RmaTable } from '../../components/rma';
import { BRANDS, STATUS } from '../../data/constants';
import type { Rma, StatusKey } from '../../data/types';
import { dayjs, fmtDate, plural } from '../../lib/format';
import { decodeSerial, normSerial, prettySerial } from '../../lib/serial';

type Tab = 'open' | 'all' | 'closed' | 'follow';
interface Filters { statuses: StatusKey[]; brands: string[]; centres: string[]; range: [string, string] | null }
const NO_FILTERS: Filters = { statuses: [], brands: [], centres: [], range: null };
const CLOSED: StatusKey[] = ['COMPLETE', 'DECLINED'];
const refOf = (r: Rma) => r.rmaNo || r.reqNo;
const faultOf = (r: Rma) => (r.service.faultCategories.length ? r.service.faultCategories.join(', ') : r.status === 'COMPLETE' ? 'not recorded' : 'not diagnosed yet');

export default function RmaLookup() {
  const { me, db, rmas } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const partner = me?.role === 'retailer';
  const org = orgOf(db, me);

  // Links can open a view: ?view=follow (dashboards), ?q= (a search), ?status= (a status count).
  const qParam = params.get('q');
  // ?status= takes one status or a comma-separated list (the retailer's "In repair" count sends several).
  const linkStatuses = (params.get('status') || '').split(',').filter((s): s is StatusKey => s in STATUS);
  const linkStatus = linkStatuses.length ? linkStatuses : null;
  const [tab, setTab] = useViewState<Tab>('rmas.tab', 'open', params.get('view') === 'follow' ? 'follow' : qParam !== null || linkStatus ? 'all' : null);
  const [q, setQ] = useViewState<string>('rmas.q', '', qParam);
  const [filters, setFilters] = useViewState<Filters>('rmas.filters', NO_FILTERS, linkStatus ? { ...NO_FILTERS, statuses: linkStatus } : null);
  // Once the person changes the view, the link has done its job: drop it so Back returns to what they set.
  const clearLink = () => { if (params.size) setParams({}, { replace: true }); };
  const changeTab = (t: Tab) => { setTab(t); clearLink(); };
  const changeQ = (v: string) => { setQ(v); clearLink(); };
  const changeFilters = (f: Filters) => { setFilters(f); clearLink(); };

  const all = rmas();
  const followed = all.filter((r) => me && r.followBy.includes(me.id));
  const inTab = (r: Rma, t: Tab) => (t === 'open' ? !CLOSED.includes(r.status) : t === 'closed' ? CLOSED.includes(r.status) : t === 'follow' ? !!me && r.followBy.includes(me.id) : true);

  const needle = q.trim().replace(/^#/, '').toLowerCase();
  const needleSerial = normSerial(needle);
  const matches = (r: Rma) => {
    if (!needle) return true;
    const store = r.orgId ? db.orgs.find((o) => o.id === r.orgId)?.stores.find((s) => s.id === r.storeId) : null;
    const hay = [r.rmaNo, r.reqNo, r.productName, r.brand, r.orgName, r.customerName, r.customerRef, r.customerAddress, r.returnAddress, r.ticketNo, store?.zip, store?.name]
      .filter(Boolean).join(' | ').toLowerCase();
    return hay.includes(needle) || (needleSerial.length >= 4 && normSerial(r.serial).includes(needleSerial));
  };
  const passes = (r: Rma) => {
    if (filters.statuses.length && !filters.statuses.includes(r.status)) return false;
    if (filters.brands.length && !filters.brands.includes(r.brand)) return false;
    if (filters.centres.length && !filters.centres.includes(r.serviceCentreId)) return false;
    if (filters.range) {
      const d = dayjs(r.createdAt);
      if (d.isBefore(dayjs(filters.range[0]).startOf('day')) || d.isAfter(dayjs(filters.range[1]).endOf('day'))) return false;
    }
    return true;
  };
  const searched = all.filter((r) => matches(r) && passes(r));
  const rows = searched.filter((r) => inTab(r, tab));
  const count = (t: Tab) => searched.filter((r) => inTab(r, t)).length;
  const activeCount = (filters.statuses.length ? 1 : 0) + (filters.brands.length ? 1 : 0) + (filters.centres.length ? 1 : 0) + (filters.range ? 1 : 0);

  // Row 44: a full serial in the search shows the unit's history.
  const serial = decodeSerial(q.trim());
  const history = serial?.valid ? all.filter((r) => normSerial(r.serial) === normSerial(q)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];

  const brandOptions = (partner && org ? org.brands : BRANDS).map((b) => ({ value: b, label: b }));
  const statusOptions = (Object.keys(STATUS) as StatusKey[]).map((s) => ({ value: s, label: partner && STATUS[s].b2b ? STATUS[s].b2b : STATUS[s].label }));
  const tabLabel: Record<Tab, string> = { open: 'open', all: '', closed: 'closed', follow: 'followed-up' };
  const canRaise = partner ? !!org?.returnRights : me?.role === 'cx' || me?.role === 'superadmin';

  const action = partner ? (
    <Tooltip title={canRaise ? undefined : 'Your organisation has no return rights, so it cannot raise RMAs'}>
      <Button type="primary" icon={<PlusOutlined />} disabled={!canRaise} onClick={() => nav('/rma/new')}>New RMA request</Button>
    </Tooltip>
  ) : canRaise ? <Button type="primary" icon={<PlusOutlined />} onClick={() => nav('/rma/new')}>Raise an RMA</Button> : null;

  return (
    <div>
      <PageHeader
        title={partner ? 'My RMAs' : 'RMA lookup'}
        desc={partner
          ? `Every return ${org?.name || 'your organisation'} has raised. Search by RMA number, serial, product or your own reference.`
          : `Every RMA and request${me?.role === 'deptadmin' ? ', read only for your role' : ''}. Search by RMA number, serial, product, brand, organisation, customer, ZIP or ticket number.`}
        extra={action}
      />
      <Card>
        <Flex vertical gap={14}>
          <Flex justify="space-between" align="center" gap={8} wrap>
            <Segmented<Tab> value={tab} onChange={changeTab}
              options={[
                { value: 'open', label: `Open (${count('open')})` },
                { value: 'all', label: `All (${count('all')})` },
                { value: 'closed', label: `Closed (${count('closed')})` },
                { value: 'follow', label: `Follow-up (${count('follow')})` },
              ]} />
            <Flex gap={8} wrap style={{ flex: '1 1 320px', justifyContent: 'flex-end' }}>
              <Input allowClear value={q} onChange={(e) => changeQ(e.target.value)} prefix={<SearchOutlined />} style={{ flex: '1 1 240px', maxWidth: 380 }}
                placeholder={partner ? 'RMA, serial, product or your reference' : 'RMA, serial, product, customer, ZIP or ticket'} aria-label="Search RMAs" />
              <FilterDrawer activeCount={activeCount} onReset={() => changeFilters(NO_FILTERS)} title="Filter RMAs">
                <div>
                  <FieldLabel hint="RMAs in any of these statuses." optional>Status</FieldLabel>
                  <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any status" options={statusOptions}
                    value={filters.statuses} onChange={(v) => changeFilters({ ...filters, statuses: v })} />
                </div>
                <div>
                  <FieldLabel hint="RMAs for products of these brands." optional>Brand</FieldLabel>
                  <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any brand" options={brandOptions}
                    value={filters.brands} onChange={(v) => changeFilters({ ...filters, brands: v })} />
                </div>
                {!partner ? (
                  <div>
                    <FieldLabel hint="RMAs handled at these centres." optional>Service centre</FieldLabel>
                    <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any service centre"
                      options={db.centres.map((c) => ({ value: c.id, label: `${c.code} - ${c.name}` }))}
                      value={filters.centres} onChange={(v) => changeFilters({ ...filters, centres: v })} />
                  </div>
                ) : null}
                <div>
                  <FieldLabel hint="When the request was raised." optional>Date raised</FieldLabel>
                  <DatePicker.RangePicker style={{ width: '100%' }} format="DD MMM YYYY" disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                    value={filters.range ? [dayjs(filters.range[0]), dayjs(filters.range[1])] : null}
                    onChange={(v) => changeFilters({ ...filters, range: v && v[0] && v[1] ? [v[0].toISOString(), v[1].toISOString()] : null })} />
                </div>
                <span className="muted small">Filters apply at once and stay when you open an RMA and come back.</span>
              </FilterDrawer>
            </Flex>
          </Flex>

          {serial?.valid ? (
            <Alert type="info" showIcon
              title={`Unit history for ${prettySerial(q)} · ${serial.label}`}
              description={history.length ? (
                <Flex vertical gap={2} style={{ marginTop: 6 }}>
                  {history.map((r) => (
                    <Flex key={r.id} className="clickable-row" justify="space-between" align="center" gap={12} wrap role="link" tabIndex={0}
                      onClick={() => nav(`/rmas/${r.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') nav(`/rmas/${r.id}`); }}>
                      <span><b>{refOf(r)}</b> <span className="muted small">· {r.workOrder} · {faultOf(r)} · raised {fmtDate(r.createdAt)}</span></span>
                      <RmaStatus status={r.status} b2b={partner} />
                    </Flex>
                  ))}
                </Flex>
              ) : 'No RMAs for this serial yet.'} />
          ) : null}

          <Flex justify="space-between" align="center" gap={8} wrap>
            <span className="muted small">
              {plural(rows.length, `${tabLabel[tab] ? `${tabLabel[tab]} ` : ''}RMA`)}
              {needle ? ` matching "${q.trim()}"` : ''}
              {activeCount ? ` with ${plural(activeCount, 'filter')} on` : ''}
              {rows.length !== all.length ? ` · ${all.length} in total` : ''}
            </span>
            {needle || activeCount ? (
              <Button type="link" size="small" onClick={() => { changeQ(''); changeFilters(NO_FILTERS); }}>Clear search and filters</Button>
            ) : null}
          </Flex>

          <RmaTable rows={rows} audience={partner ? 'partner' : 'staff'} onOpen={(r) => nav(`/rmas/${r.id}`)}
            emptyText={tab === 'follow' && !followed.length
              ? 'No follow-ups yet. Star an RMA with "Follow up" to keep it here.'
              : needle || activeCount ? 'No RMAs match. Check the spelling, or clear the search and filters.' : 'No RMAs here yet.'} />
        </Flex>
      </Card>
    </div>
  );
}
