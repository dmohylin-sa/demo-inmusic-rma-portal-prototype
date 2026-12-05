// One partner organisation: its scope (set once, inherited by every staff login), its staff logins, its RMAs,
// suspend / reactivate / deactivate, and a preview of per-user exceptions (a later phase).
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Alert, App, Button, Card, Drawer, Flex, Input, Select, Switch, Tooltip, type TableColumnsType } from 'antd';
import { InfoCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUndo } from '../../components/useUndo';
import { EmptyState, FieldError, FieldLabel, FuturePreview, Kv, PageHeader, PhoneTable } from '../../components/common';
import StatusTag, { type StatusMap } from '../../design/base/components/StatusTag';
import { useDesign } from '../../design/base/components/DesignProvider';
import { BRANDS, OPEN_STATUSES, ROLES, TERRITORIES } from '../../data/constants';
import type { Organisation, OrgType, RoleKey, User } from '../../data/types';
import { fmtAgo, fmtDate, fmtDateTime, initials, plural } from '../../lib/format';

const ORG_TYPE: Record<OrgType, string> = { retailer: 'Retailer', distributor: 'Distributor', '3p': '3P service centre' };
const ROLE_FOR: Record<OrgType, RoleKey> = { retailer: 'retailer', distributor: 'distributor', '3p': 'tech' };
const ORG_STATUS: StatusMap = {
  active: { label: 'Active', color: 'success' },
  suspended: { label: 'Suspended', color: 'warning' },
  deactivated: { label: 'Deactivated', color: 'default' },
};
const LOGIN_STATUS: StatusMap = {
  on: { label: 'Active', color: 'success' },
  off: { label: 'Deactivated', color: 'default' },
};
const COUNTRY: Record<string, string> = {
  US: 'United States', CA: 'Canada', UK: 'United Kingdom', IE: 'Ireland', DE: 'Germany', AT: 'Austria', CH: 'Switzerland',
  NL: 'Netherlands', BE: 'Belgium', LU: 'Luxembourg', ES: 'Spain', PT: 'Portugal', SE: 'Sweden', JP: 'Japan', AU: 'Australia',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

type ScopeForm = Pick<Organisation, 'brands' | 'centreIds' | 'territories' | 'returnRights' | 'repairRights' | 'labelEligible'>;

export default function OrgDetail() {
  const { id } = useParams();
  const { db, orgById, centreById, updateOrg, setUserActive, createUser } = useStore();
  const { gap } = useDesign();
  const { message, modal } = App.useApp();
  const undo = useUndo();
  const nav = useNavigate();
  const [scopeDrawer, setScopeDrawer] = useState({ open: false, seq: 0 });
  const [staffDrawer, setStaffDrawer] = useState({ open: false, seq: 0 });

  const org = orgById(id);
  const staff = useMemo(() => db.users.filter((u) => u.orgId === id), [db.users, id]);
  const lastSignIn = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of db.logins) {
      if (!l.ok || !l.userId) continue;
      const prev = m.get(l.userId);
      if (!prev || l.at > prev) m.set(l.userId, l.at);
    }
    return m;
  }, [db.logins]);

  if (!org) {
    return (
      <>
        <PageHeader title="Organisation not found" back={{ label: 'Partner organisations', to: '/admin/orgs' }} />
        <Card>
          <EmptyState text="This organisation does not exist, or it was removed." action={<Button type="primary" onClick={() => nav('/admin/orgs')}>Back to partner organisations</Button>} />
        </Card>
      </>
    );
  }

  const n = staff.length;
  const nStaff = plural(n, 'staff login');
  const rmas = db.rmas.filter((r) => r.orgId === org.id);
  const openRmas = rmas.filter((r) => OPEN_STATUSES.includes(r.status)).length;
  const centreNames = (ids: string[]) => ids.map((c) => centreById(c)?.name || c).join(', ');

  const suspend = () => undo(`${org.name} suspended - its ${nStaff} cannot sign in until you reactivate it`,
    () => updateOrg(org.id, { status: 'suspended' }, 'Suspended'));
  const reactivate = () => undo(`${org.name} reactivated - its ${nStaff} can sign in again`,
    () => updateOrg(org.id, { status: 'active' }, 'Reactivated'));
  const deactivate = () => modal.confirm({
    title: `Deactivate ${org.name}?`,
    content: `${n === 1 ? 'Its 1 staff login loses' : `All ${nStaff} lose`} access at once and no one can raise RMAs for it. Its RMAs and history stay in the portal.`,
    okText: 'Deactivate organisation',
    okButtonProps: { danger: true },
    onOk: () => {
      updateOrg(org.id, { status: 'deactivated' }, `Deactivated - ${nStaff} lost access`);
      message.success(`${org.name} deactivated - ${nStaff} lost access`);
    },
  });

  const toggleLogin = (u: User) => {
    const others = staff.filter((s) => s.id !== u.id && s.active).length;
    if (u.active) {
      undo(`${u.name} deactivated - only this person loses access; ${plural(others, 'other login')} at ${org.name} keep theirs`,
        () => setUserActive(u.id, false));
    } else {
      undo(`${u.name} reactivated - can sign in to ${org.name} again`, () => setUserActive(u.id, true));
    }
  };

  const saveScope = (f: ScopeForm) => {
    const changes: string[] = [];
    const diff = (label: string, before: string[], after: string[], name: (x: string) => string = (x) => x) => {
      const add = after.filter((x) => !before.includes(x)).map(name);
      const rem = before.filter((x) => !after.includes(x)).map(name);
      if (add.length || rem.length) changes.push(`${label}: ${[...add.map((x) => `+${x}`), ...rem.map((x) => `-${x}`)].join(', ')}`);
    };
    diff('brands', org.brands, f.brands);
    diff('centres', org.centreIds, f.centreIds, (c) => centreById(c)?.name || c);
    diff('territories', org.territories, f.territories);
    if (f.returnRights !== org.returnRights) changes.push(`return rights ${f.returnRights ? 'on' : 'off'}`);
    if (f.repairRights !== org.repairRights) changes.push(`repair rights ${f.repairRights ? 'on' : 'off'}`);
    if (f.labelEligible !== org.labelEligible) changes.push(`courier label ${f.labelEligible ? 'on' : 'off'}`);
    setScopeDrawer((d) => ({ ...d, open: false }));
    if (!changes.length) { message.info(`No changes to ${org.name}'s scope`); return; }
    undo(`${org.name} scope updated for all ${nStaff} - ${changes.join('; ')}`, () => updateOrg(org.id, f, changes.join('; ')));
  };

  const columns: TableColumnsType<User> = [
    {
      title: 'Name', key: 'name', width: 260,
      sorter: (a, b) => a.name.localeCompare(b.name), defaultSortOrder: 'ascend',
      render: (_, u) => (
        <Flex gap={10} align="center" style={{ minWidth: 0 }}>
          <span className="avatar-initials" aria-hidden="true">{initials(u.name)}</span>
          <div style={{ minWidth: 0, lineHeight: 1.3 }}>
            <div className="ellipsis" style={{ fontWeight: 600, maxWidth: 190 }}>{u.name}</div>
            <div className="muted small ellipsis" style={{ maxWidth: 190 }}>{u.title}</div>
          </div>
        </Flex>
      ),
    },
    { title: 'Email', key: 'email', width: 250, render: (_, u) => <div className="ellipsis" style={{ maxWidth: 230 }}>{u.email}</div> },
    { title: 'Sign-in', key: 'auth', width: 150, render: () => <span className="small nowrap">Password + 2FA</span> },
    { title: 'Status', key: 'status', width: 130, render: (_, u) => <span className="status-pill"><StatusTag status={u.active ? 'on' : 'off'} map={LOGIN_STATUS} /></span> },
    {
      title: 'Last sign-in', key: 'last', width: 140,
      render: (_, u) => {
        const at = lastSignIn.get(u.id);
        return at ? <Tooltip title={fmtDateTime(at)}><span className="small nowrap">{fmtAgo(at)}</span></Tooltip> : <span className="muted small">Never</span>;
      },
    },
    {
      title: '', key: 'actions', width: 120, align: 'right',
      render: (_, u) => (
        <Button size="small" danger={u.active} onClick={() => toggleLogin(u)}>{u.active ? 'Deactivate' : 'Reactivate'}</Button>
      ),
    },
  ];

  const exceptions = staff.filter((u) => u.exceptions && (u.exceptions.brandsAdd?.length || u.exceptions.brandsRemove?.length || u.exceptions.note));
  const deactivated = org.status === 'deactivated';

  return (
    <>
      <PageHeader
        back={{ label: 'Partner organisations', to: '/admin/orgs' }}
        title={<Flex gap={10} align="center" wrap>{org.name}<span className="status-pill"><StatusTag status={org.status} map={ORG_STATUS} /></span></Flex>}
        desc={`${ORG_TYPE[org.type]} · ${COUNTRY[org.country] || org.country} · partner since ${fmtDate(org.createdAt)}`}
        extra={
          <>
            {org.status === 'active' ? <Button onClick={suspend}>Suspend</Button> : <Button onClick={reactivate}>Reactivate</Button>}
            {!deactivated ? <Button danger onClick={deactivate}>Deactivate</Button> : null}
          </>
        }
      />
      <Flex vertical gap={gap}>
        {org.status === 'suspended' ? (
          <Alert type="warning" showIcon title={`Suspended: its ${nStaff} cannot sign in until you reactivate it.`} />
        ) : deactivated ? (
          <Alert type="error" showIcon title={`Deactivated: no one at ${org.name} can sign in. Its RMAs and history stay in the portal.`} />
        ) : null}

        <Card title="Scope" extra={<Button onClick={() => setScopeDrawer((d) => ({ open: true, seq: d.seq + 1 }))}>Edit scope</Button>}>
          <Flex vertical gap={16}>
            <Kv rows={[
              ['Brands', org.brands.length >= BRANDS.length ? 'All brands' : org.brands.join(', ')],
              ['Service centres', org.centreIds.length ? centreNames(org.centreIds) : 'None - does not return units'],
              ['Territories', org.territories.join(', ')],
              ['Return rights', org.returnRights ? 'Yes - its staff can raise RMAs' : 'No - its staff cannot raise RMAs'],
              ['Repair rights', org.repairRights ? 'Yes - requests that pass the checks are approved automatically' : 'No - every request goes to an agent'],
              ['Courier label', org.labelEligible ? 'Yes - inMusic pays the collection' : 'No - the partner ships at its own cost'],
            ]} />
            <span className="muted small"><InfoCircleOutlined /> Every staff login below inherits this scope.</span>
          </Flex>
        </Card>

        <Card title="Contact and RMAs">
          <Kv rows={[
            ['Contact email', org.email],
            ['Phone', org.phone],
            ['Billing address', org.billing],
            ['Stores', org.stores.length ? org.stores.map((s) => s.name).join(', ') : null],
            ['RMAs', rmas.length
              ? <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => nav(`/rmas?q=${encodeURIComponent(org.name)}`)}>
                  {plural(rmas.length, 'RMA')}, {openRmas} open - open in RMA lookup
                </Button>
              : 'None yet'],
          ]} />
        </Card>

        <Card
          title={`Staff logins (${n})`}
          extra={
            deactivated
              ? <Tooltip title="Reactivate the organisation first"><span><Button type="primary" icon={<PlusOutlined />} disabled>Add staff login</Button></span></Tooltip>
              : <Button type="primary" icon={<PlusOutlined />} onClick={() => setStaffDrawer((d) => ({ open: true, seq: d.seq + 1 }))}>Add staff login</Button>
          }
        >
          <PhoneTable<User> keep={['name', 'status', 'actions']}
            rowKey="id"
            columns={columns}
            dataSource={staff}
            pagination={staff.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <EmptyState text="No staff logins yet. Add the first one - it inherits this organisation's scope." /> }}
          />
        </Card>

        <FuturePreview title="Per-user exceptions" row={33}>
          <Flex vertical gap={10}>
            <span className="muted small">
              Grant or restrict one person's access on top of the organisation's scope. The person's own setting wins; removing it returns them to the organisation's scope.
            </span>
            {exceptions.length ? exceptions.map((u) => (
              <Flex key={u.id} gap={12} align="baseline" wrap>
                <b>{u.name}</b>
                {u.exceptions?.brandsAdd?.length ? <span className="small">Also sees {u.exceptions.brandsAdd.join(', ')}</span> : null}
                {u.exceptions?.brandsRemove?.length ? <span className="small">Does not see {u.exceptions.brandsRemove.join(', ')}</span> : null}
                {u.exceptions?.note ? <span className="muted small">{u.exceptions.note.replace(/\s*\([^)]*preview\)/i, '')}</span> : null}
              </Flex>
            )) : <span className="small">No one at {org.name} differs from the organisation's scope.</span>}
          </Flex>
        </FuturePreview>
      </Flex>

      <ScopeDrawer key={`scope-${scopeDrawer.seq}`} open={scopeDrawer.open} org={org} staffCount={n}
        onClose={() => setScopeDrawer((d) => ({ ...d, open: false }))} onSave={saveScope} />
      <StaffDrawer key={`staff-${staffDrawer.seq}`} open={staffDrawer.open} org={org}
        onClose={() => setStaffDrawer((d) => ({ ...d, open: false }))}
        onSave={(name, email, title) => {
          const role = ROLE_FOR[org.type];
          createUser({ name, email, title: title || ROLES[role].label, role, orgId: org.id, auth: 'native' });
          setStaffDrawer((d) => ({ ...d, open: false }));
          message.success(`${name} added to ${org.name} - an invitation to set a password went to ${email}`);
        }} />
    </>
  );
}

function ScopeDrawer({ open, org, staffCount, onClose, onSave }: {
  open: boolean; org: Organisation; staffCount: number; onClose: () => void; onSave: (f: ScopeForm) => void;
}) {
  const { db } = useStore();
  const [f, setF] = useState<ScopeForm>(() => ({
    brands: org.brands, centreIds: org.centreIds, territories: org.territories,
    returnRights: org.returnRights, repairRights: org.repairRights, labelEligible: org.labelEligible,
  }));
  const errors: Record<string, string | null> = {
    brands: !f.brands.length ? 'Pick at least one brand its staff may see.' : null,
    // Distributors cannot return units, so they need no service centre.
    centres: org.type !== 'distributor' && !f.centreIds.length ? 'Pick at least one service centre.' : null,
    territories: !f.territories.length ? 'Pick at least one territory.' : null,
  };
  // The form starts valid, so an error shows the moment a list is emptied.
  const show = (k: string) => !!errors[k];
  const valid = Object.values(errors).every((e) => !e);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Edit scope - ${org.name}`}
      size={480}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => { if (valid) onSave(f); }}>Save scope</Button>
        </Flex>
      }
    >
      <Flex vertical gap={18}>
        <Alert type="info" showIcon title={`Changes apply to all ${plural(staffCount, 'staff login')} at once.`} />
        <div>
          <FieldLabel hint="Its staff see RMAs and products of these brands only." required>Brands</FieldLabel>
          <Select mode="multiple" style={{ width: '100%' }} value={f.brands} status={show('brands') ? 'error' : undefined}
            onChange={(v) => setF({ ...f, brands: v })} options={BRANDS.map((b) => ({ value: b, label: b }))} />
          <FieldError show={show('brands')} text={errors.brands} />
        </div>
        <div>
          <FieldLabel hint="Where its returns are repaired." required={org.type !== 'distributor'} optional={org.type === 'distributor'}>Service centres</FieldLabel>
          <Select mode="multiple" style={{ width: '100%' }} value={f.centreIds} status={show('centres') ? 'error' : undefined}
            onChange={(v) => setF({ ...f, centreIds: v })} options={db.centres.map((c) => ({ value: c.id, label: c.name }))} />
          <FieldError show={show('centres')} text={errors.centres} />
        </div>
        <div>
          <FieldLabel hint="The markets it sells in." required>Territories</FieldLabel>
          <Select mode="multiple" style={{ width: '100%' }} value={f.territories} status={show('territories') ? 'error' : undefined}
            onChange={(v) => setF({ ...f, territories: v })} options={TERRITORIES.map((t) => ({ value: t, label: t }))} />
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
        <span className="muted small">Now: return rights {yesNo(org.returnRights)}, repair rights {yesNo(org.repairRights)}, courier label {yesNo(org.labelEligible)}.</span>
      </Flex>
    </Drawer>
  );
}

function StaffDrawer({ open, org, onClose, onSave }: {
  open: boolean; org: Organisation; onClose: () => void; onSave: (name: string, email: string, title: string) => void;
}) {
  const { db } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));

  const e = email.trim().toLowerCase();
  const dup = e ? db.users.find((u) => u.email.toLowerCase() === e) : undefined;
  const errors: Record<string, string | null> = {
    name: !name.trim() ? 'Enter the person\'s full name.' : null,
    email: !e ? 'Enter their email - they sign in with it.'
      : !EMAIL_RE.test(e) ? 'This is not a valid email address, for example sam@partner.example.'
      : dup ? `${dup.name} already uses this email.` : null,
  };
  const show = (k: string) => (tried || touched[k]) && !!errors[k];
  const valid = Object.values(errors).every((x) => !x);
  const role = ROLE_FOR[org.type];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Add staff login - ${org.name}`}
      size={460}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => { setTried(true); if (valid) onSave(name.trim(), e, title.trim()); }}>Add staff login</Button>
        </Flex>
      }
    >
      <Flex vertical gap={18}>
        <p className="muted small" style={{ margin: 0 }}>
          <InfoCircleOutlined /> This login inherits {org.name}'s scope: its brands, service centres, territories and return rights. Nothing is set per person.
        </p>
        <div>
          <FieldLabel hint="Shown on the requests they raise." required>Full name</FieldLabel>
          <Input value={name} status={show('name') ? 'error' : undefined} onBlur={() => touch('name')} onChange={(ev) => setName(ev.target.value)} placeholder="Sam Rivera" />
          <FieldError show={show('name')} text={errors.name} />
        </div>
        <div>
          <FieldLabel hint="Their sign-in. The invite goes here." required>Email</FieldLabel>
          <Input value={email} status={show('email') ? 'error' : undefined} onBlur={() => touch('email')} onChange={(ev) => setEmail(ev.target.value)} placeholder="sam@partner.example" />
          <FieldError show={show('email')} text={errors.email} />
        </div>
        <div>
          <FieldLabel hint="Shown next to their name." optional>Job title</FieldLabel>
          <Input value={title} onChange={(ev) => setTitle(ev.target.value)} placeholder={ROLES[role].label} />
        </div>
        <Kv columns={1} rows={[
          ['Role', ROLES[role].label],
          ['Sign-in', 'Email, password and a 2FA code'],
        ]} />
        <span className="muted small">Adding the login emails them an invitation to set a password and 2FA.</span>
      </Flex>
    </Drawer>
  );
}
