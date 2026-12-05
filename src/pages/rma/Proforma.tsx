// PROFORMA contacts: end users and artists that CX raise RMAs for directly, when no retailer can organise the return.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Col, Drawer, Flex, Input, Row, Segmented, Select } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined, SearchOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useUndo } from '../../components/useUndo';
import { EmptyState, FieldError, FieldLabel, PageHeader, PhoneTable } from '../../components/common';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import type { ProformaContact } from '../../data/types';
import { fmtDate } from '../../lib/format';

const COUNTRIES: Record<string, string> = {
  US: 'United States', CA: 'Canada', UK: 'United Kingdom', IE: 'Ireland', DE: 'Germany', AT: 'Austria', CH: 'Switzerland',
  NL: 'Netherlands', BE: 'Belgium', LU: 'Luxembourg', ES: 'Spain', PT: 'Portugal', SE: 'Sweden', JP: 'Japan', AU: 'Australia',
};
const countryName = (c: string) => COUNTRIES[c] || c;

type Kind = ProformaContact['kind'];
type Tab = 'All' | Kind;

interface ContactForm { name: string; kind: Kind; country: string; email: string; phone: string; address: string; note: string }
const EMPTY: ContactForm = { name: '', kind: 'End user', country: '', email: '', phone: '', address: '', note: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formErrors(f: ContactForm): Partial<Record<keyof ContactForm, string>> {
  const e: Partial<Record<keyof ContactForm, string>> = {};
  if (!f.name.trim()) e.name = 'Enter the full name of the artist or end user.';
  if (!f.country) e.country = 'Pick the country the unit ships from. It decides the warranty and the service centre.';
  if (!f.email.trim()) e.email = 'Enter an email address. The RMA paperwork and updates go there.';
  else if (!EMAIL_RE.test(f.email.trim())) e.email = 'This is not a complete email address, for example name@example.com.';
  if (!f.address.trim()) e.address = 'Enter the address the repaired unit goes back to.';
  return e;
}

export default function Proforma() {
  const { db, createProforma } = useStore();
  const nav = useNavigate();
  const undo = useUndo();
  const [tab, setTab] = useViewState<Tab>('proforma.tab', 'All');
  const [q, setQ] = useViewState<string>('proforma.q', '');
  const [countries, setCountries] = useViewState<string[]>('proforma.countries', []);
  const [creators, setCreators] = useViewState<string[]>('proforma.creators', []);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ContactForm>(EMPTY);
  const [tried, setTried] = useState(false);

  const rmaCount = useMemo(() => {
    const m = new Map<string, number>();
    db.rmas.forEach((r) => { if (r.proformaId) m.set(r.proformaId, (m.get(r.proformaId) || 0) + 1); });
    return m;
  }, [db.rmas]);

  const all = db.proforma;
  const countryOptions = [...new Set(all.map((c) => c.country))].sort().map((c) => ({ value: c, label: countryName(c) }));
  const creatorOptions = [...new Set(all.map((c) => c.createdBy))].sort().map((c) => ({ value: c, label: c }));
  const needle = q.trim().toLowerCase();
  const rows = all
    .filter((c) => tab === 'All' || c.kind === tab)
    .filter((c) => !countries.length || countries.includes(c.country))
    .filter((c) => !creators.length || creators.includes(c.createdBy))
    .filter((c) => !needle || [c.name, c.email, countryName(c.country), c.note, c.id].some((v) => (v || '').toLowerCase().includes(needle)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const activeFilters = (countries.length ? 1 : 0) + (creators.length ? 1 : 0);

  const errors = formErrors(form);
  const show = (k: keyof ContactForm) => tried && !!errors[k];
  const duplicate = form.email.trim() ? all.find((c) => c.email.toLowerCase() === form.email.trim().toLowerCase()) : undefined;
  const set = <K extends keyof ContactForm>(k: K, v: ContactForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const create = () => {
    setTried(true);
    const first = (Object.keys(errors) as (keyof ContactForm)[])[0];
    if (first) {
      document.getElementById(`pf-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const name = form.name.trim();
    undo(`PROFORMA contact ${name} created - use Raise RMA on its row`, () => createProforma({
      name, kind: form.kind, country: form.country, email: form.email.trim(), phone: form.phone.trim(), address: form.address.trim(), note: form.note.trim(),
    }));
    setForm(EMPTY);
    setTried(false);
    setOpen(false);
  };

  const columns: ColumnsType<ProformaContact> = [
    {
      title: 'Name', key: 'name', width: 230,
      render: (_, c) => (
        <div style={{ minWidth: 0 }}>
          <div className="ellipsis" style={{ fontWeight: 600, maxWidth: 220 }}>{c.name}</div>
          <div className="muted small ellipsis" style={{ maxWidth: 220 }}>{c.note || c.id}</div>
        </div>
      ),
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    { title: 'Artist or end user', key: 'kind', width: 150, render: (_, c) => <span className="nowrap">{c.kind}</span> },
    { title: 'Country', key: 'country', width: 150, render: (_, c) => <span className="nowrap">{countryName(c.country)}</span> },
    { title: 'Email', key: 'email', width: 230, render: (_, c) => <div className="ellipsis" style={{ maxWidth: 220 }}>{c.email}</div> },
    { title: 'RMAs', key: 'rmas', width: 80, responsive: ['xxl'], render: (_, c) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rmaCount.get(c.id) || 0}</span> },
    { title: 'Created by', key: 'by', width: 160, responsive: ['xxl'], render: (_, c) => <span className="nowrap">{c.createdBy}</span> },
    { title: 'Created', key: 'at', width: 120, render: (_, c) => <span className="nowrap small">{fmtDate(c.createdAt)}</span>, sorter: (a, b) => a.createdAt.localeCompare(b.createdAt) },
    {
      title: '', key: 'act', width: 130, align: 'right',
      render: (_, c) => (
        <Button type="link" onClick={() => nav(`/rma/new?proforma=${c.id}`)} aria-label={`Raise an RMA for ${c.name}`}>
          Raise RMA <ArrowRightOutlined />
        </Button>
      ),
    },
  ];

  const tabCount = (t: Tab) => (t === 'All' ? all.length : all.filter((c) => c.kind === t).length);
  const tabLabel = (t: Tab) => (t === 'All' ? 'All' : t === 'Artist' ? 'Artists' : 'End users');

  return (
    <div>
      <PageHeader
        title="PROFORMA contacts"
        desc="End users and artists who cannot return a unit through a retailer. You raise their RMAs directly. PROFORMA RMAs follow the normal repair or replacement process, without credit."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>New PROFORMA contact</Button>}
      />
      <Card
        title={
          <Segmented<Tab> value={tab} onChange={setTab}
            options={(['All', 'Artist', 'End user'] as Tab[]).map((t) => ({ value: t, label: `${tabLabel(t)} (${tabCount(t)})` }))} />
        }
        extra={
          <Flex gap={8} wrap>
            <Input allowClear prefix={<SearchOutlined />} placeholder="Search name, email or country" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 260 }} />
            <FilterDrawer activeCount={activeFilters} onReset={() => { setCountries([]); setCreators([]); }}>
              <div>
                <FieldLabel hint="Contacts in any of these countries.">Country</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any country" options={countryOptions} value={countries} onChange={setCountries} />
              </div>
              <div>
                <FieldLabel hint="Who added the contact.">Created by</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Anyone" options={creatorOptions} value={creators} onChange={setCreators} />
              </div>
            </FilterDrawer>
          </Flex>
        }
      >
        <PhoneTable<ProformaContact> keep={['name', 'kind', 'act']}
          rowKey="id"
          columns={columns}
          dataSource={rows}
          size="middle"
          pagination={rows.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <EmptyState
                text={all.length ? 'No contact matches this search or filter.' : 'No PROFORMA contacts yet. Add the first one to raise an RMA for an artist or end user.'}
                action={all.length
                  ? <Button onClick={() => { setQ(''); setTab('All'); setCountries([]); setCreators([]); }}>Clear search and filters</Button>
                  : <Button icon={<PlusOutlined />} onClick={() => setOpen(true)}>New PROFORMA contact</Button>}
              />
            ),
          }}
        />
      </Card>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="New PROFORMA contact"
        size={460}
        footer={
          <Flex justify="flex-end" gap={8}>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="primary" onClick={create}>Create contact</Button>
          </Flex>
        }
      >
        <Flex vertical gap={16}>
          <p className="muted small" style={{ margin: 0 }}>
            What you type stays here if you close the drawer. You can raise an RMA for the contact as soon as it is created.
          </p>
          <div id="pf-name">
            <FieldLabel hint="As it appears on the RMA paperwork." required>Full name</FieldLabel>
            <Input value={form.name} onChange={(e) => set('name', e.target.value)} status={show('name') ? 'error' : undefined} placeholder="For example Maya Okafor" />
            <FieldError show={show('name')} text={errors.name} />
          </div>
          <div id="pf-kind">
            <FieldLabel hint="Who the unit belongs to." required>Artist or end user</FieldLabel>
            <Segmented<Kind> block value={form.kind} onChange={(v) => set('kind', v)} options={['End user', 'Artist']} />
          </div>
          <Row gutter={[12, 16]}>
            <Col xs={24} sm={12} id="pf-country">
              <FieldLabel hint="Decides the suggested service centre." required>Country</FieldLabel>
              <Select showSearch={{ optionFilterProp: 'label' }} style={{ width: '100%' }} placeholder="Pick a country" value={form.country || undefined}
                onChange={(v: string) => set('country', v)} status={show('country') ? 'error' : undefined}
                options={Object.entries(COUNTRIES).map(([value, label]) => ({ value, label }))} />
              <FieldError show={show('country')} text={errors.country} />
            </Col>
            <Col xs={24} sm={12} id="pf-phone">
              <FieldLabel hint="For CX to arrange the return." optional>Phone</FieldLabel>
              <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 775 555 0142" />
            </Col>
          </Row>
          <div id="pf-email">
            <FieldLabel hint="RMA paperwork and updates go here." required>Email</FieldLabel>
            <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} status={show('email') ? 'error' : undefined} placeholder="name@example.com" />
            <FieldError show={show('email')} text={errors.email} />
            {duplicate ? (
              <div className="small" style={{ marginTop: 6, color: 'var(--ant-color-warning-text)' }}>
                {duplicate.name} already uses this email.{' '}
                <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => nav(`/rma/new?proforma=${duplicate.id}`)}>
                  Raise an RMA for {duplicate.name} instead
                </Button>
              </div>
            ) : null}
          </div>
          <div id="pf-address">
            <FieldLabel required hint="The repaired or replacement unit goes back here.">Return address</FieldLabel>
            <Input.TextArea rows={3} value={form.address} onChange={(e) => set('address', e.target.value)} status={show('address') ? 'error' : undefined} placeholder="Street, city, postcode" />
            <FieldError show={show('address')} text={errors.address} />
          </div>
          <div id="pf-note">
            <FieldLabel hint="Seen by the CX team only." optional>Note for CX</FieldLabel>
            <Input.TextArea rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="For example: touring artist, ship back before 20 Jan" />
          </div>
        </Flex>
      </Drawer>
    </div>
  );
}
