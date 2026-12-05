import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Card, Input, Select, Segmented, DatePicker, Flex, Form, Button, Space, Alert } from 'antd';
import { SearchOutlined, PlusCircleOutlined, CloudUploadOutlined, HistoryOutlined, StarFilled } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useViewState } from '../../store/useViewState.js';
import { PageHeader, SerialText } from '../../components/common.jsx';
import { RmaTable } from '../../components/rma.jsx';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { STATUS, OPEN_STATUSES, S } from '../../data/constants.js';
import { decodeSerial } from '../../lib/serial.js';
import { dayjs } from '../../lib/format.js';
import { G } from '../../theme.js';

const norm = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();

export default function RmaLookup() {
  const { state, me, visibleRmas, accountById } = useStore();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const isB2B = me.role === 'retailer';
  // Tab, search and filters survive a visit to an RMA and Back; a ?q= link wins (ux-behaviour B5).
  const [q, setQ] = useViewState('rmas.q', '', params.get('q'));
  const [scope, setScope] = useViewState('rmas.scope', 'Open', params.get('view') === 'follow' ? 'Follow' : params.get('q') ? 'All' : null);
  const [status, setStatus] = useViewState('rmas.status', []);
  const [brand, setBrand] = useViewState('rmas.brand', []);
  const [centre, setCentre] = useViewState('rmas.centre', null);
  const [range, setRange] = useState(null);

  const all = visibleRmas();
  const brands = [...new Set(all.map((r) => r.brand))].sort();

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const needleSerial = norm(q);
    return all.filter((r) => {
      if (scope === 'Open' && !OPEN_STATUSES.includes(r.status)) return false;
      if (scope === 'Closed' && OPEN_STATUSES.includes(r.status)) return false;
      if (scope === 'Follow' && !(r.followBy || []).includes(me.id)) return false;
      if (status.length && !status.includes(r.status)) return false;
      if (brand.length && !brand.includes(r.brand)) return false;
      if (centre && r.serviceCentreId !== centre) return false;
      if (range && range[0] && range[1]) {
        const c = dayjs(r.createdAt);
        if (c.isBefore(range[0].startOf('day')) || c.isAfter(range[1].endOf('day'))) return false;
      }
      if (!needle) return true;
      const base = [r.rmaNo, r.reqNo, r.productName, r.brand, r.customerRef].join(' ').toLowerCase();
      if (base.includes(needle) || norm(r.serial).includes(needleSerial)) return true;
      if (isB2B) return false;
      // Agents can also look up by B2B contact data: company name, ZIP / address, ticket number.
      const acc = accountById(r.accountId);
      const extra = [r.accountName, r.customerName, r.customerAddress, r.returnAddress, r.ticketNo, r.email, ...(acc?.stores || []).map((s) => s.zip)].join(' ').toLowerCase();
      return extra.includes(needle);
    });
  }, [all, q, scope, status, brand, centre, range, isB2B, accountById, me.id]);

  // Secondary filters live in the Filter drawer (UX10); they apply at once, as before.
  const activeFilters = (status.length ? 1 : 0) + (brand.length ? 1 : 0) + (centre ? 1 : 0) + (range && range[0] && range[1] ? 1 : 0);
  const resetFilters = () => { setStatus([]); setBrand([]); setCentre(null); setRange(null); };

  // Serial history: when the search is a valid serial, show every RMA for that unit.
  const dec = decodeSerial(q.trim());
  const history = dec?.valid ? all.filter((r) => norm(r.serial) === norm(q)) : [];

  return (
    <div>
      <PageHeader
        title={isB2B ? 'My RMAs' : 'RMA lookup'}
        desc={isB2B
          ? 'Every RMA raised for your account. Open RMAs are shown by default; click a row for status, engineer photos and to message support.'
          : 'Search every RMA across service centres by RMA number, serial, product, brand, or B2B contact data such as company name, ZIP and ticket number.'}
        wbs={isB2B ? ['b2bLookup', 'partnerAccess', 'history'] : ['history', 'correction']}
        extra={isB2B ? [
          <Button key="b" icon={<CloudUploadOutlined />} onClick={() => nav('/rma/bulk')}>Bulk upload</Button>,
          <Button key="n" type="primary" icon={<PlusCircleOutlined />} onClick={() => nav('/rma/new')}>New RMA</Button>,
        ] : me.role !== 'manager' ? [<Button key="n" icon={<PlusCircleOutlined />} onClick={() => nav('/rma/new')}>Raise RMA</Button>] : null}
      />

      <Flex vertical gap={24}>
        {/* List toolbar (UX10): the main tabs left, one search and the Filter drawer right. */}
        <Card>
          <Flex justify="space-between" align="center" gap={12} wrap>
            <Segmented value={scope} onChange={setScope} options={[{ value: 'Open', label: `Open (${all.filter((r) => OPEN_STATUSES.includes(r.status)).length})` }, { value: 'All', label: `All (${all.length})` }, { value: 'Closed', label: 'Closed' }, { value: 'Follow', label: <span><StarFilled style={{ color: 'var(--ant-color-warning)' }} /> Follow-up ({all.filter((r) => (r.followBy || []).includes(me.id)).length})</span> }]} />
            <Flex gap={8} align="center" style={{ flex: '1 1 320px', maxWidth: 480 }}>
              <Input allowClear prefix={<SearchOutlined />} value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 0 }}
                placeholder={isB2B ? 'RMA no, product, serial or your reference' : 'RMA no, serial, product, company, ZIP, ticket #'} />
              <FilterDrawer activeCount={activeFilters} onReset={resetFilters}>
                <Form layout="vertical">
                  <Form.Item label="Status">
                    <Select mode="multiple" allowClear maxTagCount={1} style={{ width: '100%' }} placeholder="Status" value={status} onChange={setStatus}
                      options={Object.entries(STATUS).map(([k, v]) => ({ value: k, label: isB2B && v.b2b ? v.b2b : v.label }))} />
                  </Form.Item>
                  <Form.Item label="Brand">
                    <Select mode="multiple" allowClear maxTagCount={1} style={{ width: '100%' }} placeholder="Brand" value={brand} onChange={setBrand} options={brands.map((b) => ({ value: b, label: b }))} />
                  </Form.Item>
                  {!isB2B && (
                    <Form.Item label="Service centre">
                      <Select allowClear style={{ width: '100%' }} placeholder="Service centre" value={centre} onChange={setCentre}
                        options={state.centres.map((c) => ({ value: c.id, label: c.name.replace('inMusic ', '') }))} />
                    </Form.Item>
                  )}
                  <Form.Item label="Raised">
                    <DatePicker.RangePicker style={{ width: '100%' }} value={range} onChange={setRange} format="DD MMM" placeholder={['Raised from', 'to']} />
                  </Form.Item>
                </Form>
              </FilterDrawer>
            </Flex>
          </Flex>
          <div className="muted small" style={{ marginTop: 12 }}>{rows.length} result(s) · Days = time in the system, 30 days max on the heat scale</div>
        </Card>

        {history.length ? (
          <Alert
            type={history.length > 1 ? 'warning' : 'info'}
            showIcon icon={<HistoryOutlined />}
            title={<span>Serial <SerialText serial={q.trim()} hover={!isB2B} />: {history.length} RMA(s) for this unit{history.length > 1 ? ' - recurring fault?' : ''}</span>}
            description={<Space wrap>{history.map((r) => <Button key={r.id} size="small" onClick={() => nav(`/rmas/${r.id}`)}>{r.rmaNo || r.reqNo} · {r.workOrder} · {STATUS[r.status].label}</Button>)}</Space>}
          />
        ) : null}

        <div>
          <Card styles={{ body: { padding: 0 } }}>
            <RmaTable rows={rows} audience={isB2B ? 'b2b' : 'agent'} onOpen={(r) => nav(`/rmas/${r.id}`)} pageSize={10} />
          </Card>
          {isB2B ? (
            <div className="muted small" style={{ marginTop: 10 }}>
              You only see RMAs raised for {accountById(me.accountId)?.name}. Internal inMusic notes are never shown here.
              {all.some((r) => r.status === S.ESTIMATE) ? <span style={{ color: G.warnPressed, fontWeight: 700 }}> You have an estimate waiting for a reply.</span> : null}
            </div>
          ) : null}
        </div>
      </Flex>
    </div>
  );
}
