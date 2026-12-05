// Internal users: inMusic staff only (no organisation). The Super Admin creates accounts, assigns the fixed roles,
// scopes technicians and goods-in to service centres, and activates or deactivates accounts.
import { useMemo, useState } from 'react';
import { App, Button, Card, Drawer, Flex, Input, Segmented, Select, Switch, Tag, Tooltip, type TableColumnsType } from 'antd';
import { InfoCircleOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useUndo } from '../../components/useUndo';
import { EmptyState, FieldError, FieldLabel, PageHeader, PhoneTable } from '../../components/common';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { DEPARTMENTS, ROLES } from '../../data/constants';
import type { Department, RoleKey, User } from '../../data/types';
import { fmtAgo, fmtDateTime, initials } from '../../lib/format';

const INTERNAL_ROLES: RoleKey[] = ['superadmin', 'deptadmin', 'cx', 'goodsin', 'tech'];
/** Roles scoped to service centres (internal users are scoped individually). */
const SCOPED: RoleKey[] = ['tech', 'goodsin'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Tab = 'all' | RoleKey;
interface Filters { status: 'any' | 'active' | 'inactive'; depts: Department[]; centres: string[] }
const NO_FILTERS: Filters = { status: 'any', depts: [], centres: [] };

interface UserForm { name: string; email: string; title: string; role: RoleKey | null; dept: Department | null; centreIds: string[] }
const EMPTY_FORM: UserForm = { name: '', email: '', title: '', role: null, dept: null, centreIds: [] };

interface DrawerState { mode: 'create' | 'edit'; user: User | null; open: boolean; seq: number }

export default function Users() {
  const { db, me, createUser, setUserActive, updateUser, centreById } = useStore();
  const undo = useUndo();
  const { message } = App.useApp();

  const [tab, setTab] = useViewState<Tab>('admin-users-tab', 'all');
  const [q, setQ] = useViewState('admin-users-q', '');
  const [filters, setFilters] = useViewState<Filters>('admin-users-filters', NO_FILTERS);
  const [drawer, setDrawer] = useState<DrawerState>({ mode: 'create', user: null, open: false, seq: 0 });

  const staff = useMemo(() => db.users.filter((u) => !u.orgId), [db.users]);
  const lastSignIn = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of db.logins) {
      if (!l.ok || !l.userId) continue;
      const prev = m.get(l.userId);
      if (!prev || l.at > prev) m.set(l.userId, l.at);
    }
    return m;
  }, [db.logins]);

  const centreNames = (ids?: string[]) => (ids && ids.length ? ids.map((id) => centreById(id)?.name || id).join(', ') : 'All centres');

  const needle = q.trim().toLowerCase();
  const rows = staff.filter((u) => {
    if (tab !== 'all' && u.role !== tab) return false;
    if (needle && ![u.name, u.email, u.title].some((v) => v?.toLowerCase().includes(needle))) return false;
    if (filters.status === 'active' && !u.active) return false;
    if (filters.status === 'inactive' && u.active) return false;
    if (filters.depts.length && (!u.dept || !filters.depts.includes(u.dept))) return false;
    if (filters.centres.length && !(u.centreIds || []).some((c) => filters.centres.includes(c))) return false;
    return true;
  });
  const activeFilters = (filters.status !== 'any' ? 1 : 0) + (filters.depts.length ? 1 : 0) + (filters.centres.length ? 1 : 0);

  const openCreate = () => setDrawer((d) => ({ mode: 'create', user: null, open: true, seq: d.seq + 1 }));
  const openEdit = (u: User) => setDrawer((d) => ({ mode: 'edit', user: u, open: true, seq: d.seq + 1 }));
  const closeDrawer = () => setDrawer((d) => ({ ...d, open: false }));

  const toggleActive = (u: User, on: boolean) => {
    if (on) undo(`${u.name} reactivated - can sign in again with their company account`, () => setUserActive(u.id, true));
    else undo(`${u.name} deactivated - can no longer sign in to the portal`, () => setUserActive(u.id, false));
  };

  const save = (f: UserForm) => {
    const role = f.role as RoleKey;
    const dept = role === 'deptadmin' ? f.dept || undefined : undefined;
    const centreIds = SCOPED.includes(role) ? f.centreIds : [];
    if (drawer.mode === 'create') {
      const name = f.name.trim();
      undo(`${name} added as ${ROLES[role].label} - can sign in with their company account now`, () =>
        createUser({ name, email: f.email.trim().toLowerCase(), role, title: f.title.trim() || ROLES[role].label, dept, centreIds, auth: 'sso' }));
      setTab(role);
      setQ('');
      closeDrawer();
      return;
    }
    const u = drawer.user;
    if (!u) return;
    const changes: string[] = [];
    if (role !== u.role) changes.push(`now ${ROLES[role].label}`);
    if ((dept || null) !== (u.dept || null)) changes.push(dept ? `${dept} department` : 'no department');
    if (centreIds.join() !== (u.centreIds || []).join()) changes.push(`centres: ${centreNames(centreIds)}`);
    closeDrawer();
    if (!changes.length) { message.info(`No changes to ${u.name}`); return; }
    undo(`${u.name} updated - ${changes.join(', ')}`, () => updateUser(u.id, { role, dept, centreIds }, changes.join('; ')));
  };

  const columns: TableColumnsType<User> = [
    {
      title: 'Person', key: 'person', width: 240,
      sorter: (a, b) => a.name.localeCompare(b.name), defaultSortOrder: 'ascend',
      render: (_, u) => (
        <Flex gap={10} align="center" style={{ minWidth: 0 }}>
          <span className="avatar-initials" aria-hidden="true">{initials(u.name)}</span>
          <div style={{ minWidth: 0, lineHeight: 1.3 }}>
            <div className="ellipsis" style={{ fontWeight: 600, maxWidth: 160 }}>{u.name}{me?.id === u.id ? <span className="muted small"> (you)</span> : null}</div>
            <div className="muted small ellipsis" style={{ maxWidth: 160 }}>{u.email}</div>
          </div>
        </Flex>
      ),
    },
    {
      title: 'Role', key: 'role', width: 175,
      render: (_, u) => (
        <div style={{ lineHeight: 1.3 }}>
          <div className="nowrap">{ROLES[u.role].label}</div>
          <div className="muted small ellipsis" style={{ maxWidth: 143 }}>{u.dept ? `${u.dept} department` : u.title}</div>
        </div>
      ),
    },
    {
      title: 'Service centres', key: 'centres', width: 180,
      render: (_, u) => {
        const text = centreNames(u.centreIds);
        return <Tooltip title={text}><div className={`ellipsis${u.centreIds?.length ? '' : ' muted'}`} style={{ maxWidth: 148 }}>{text}</div></Tooltip>;
      },
    },
    {
      title: 'Sign-in', key: 'auth', width: 120, responsive: ['xxl'],
      render: () => <span className="small nowrap">Company SSO</span>,
    },
    {
      title: 'Last sign-in', key: 'last', width: 130,
      sorter: (a, b) => (lastSignIn.get(a.id) || '').localeCompare(lastSignIn.get(b.id) || ''),
      render: (_, u) => {
        const at = lastSignIn.get(u.id);
        return at ? <Tooltip title={fmtDateTime(at)}><span className="small nowrap">{fmtAgo(at)}</span></Tooltip> : <span className="muted small">Never</span>;
      },
    },
    {
      title: 'Status', key: 'active', width: 140,
      render: (_, u) => {
        const self = me?.id === u.id;
        const sw = (
          <Switch size="small" checked={u.active} disabled={self} aria-label={u.active ? `Deactivate ${u.name}` : `Reactivate ${u.name}`}
            onChange={(on) => toggleActive(u, on)} />
        );
        return (
          <Flex gap={8} align="center">
            {self ? <Tooltip title="You cannot deactivate your own account"><span>{sw}</span></Tooltip> : sw}
            <span className={`small nowrap${u.active ? '' : ' muted'}`}>{u.active ? 'Active' : 'Deactivated'}</span>
          </Flex>
        );
      },
    },
    {
      title: '', key: 'actions', width: 110, align: 'right',
      render: (_, u) => <Button size="small" onClick={() => openEdit(u)}>Edit scope</Button>,
    },
  ];

  const tabOptions = [
    { value: 'all' as Tab, label: `All ${staff.length}` },
    ...INTERNAL_ROLES.map((r) => ({ value: r as Tab, label: `${ROLES[r].short} ${staff.filter((u) => u.role === r).length}` })),
  ];

  return (
    <>
      <PageHeader
        title="Internal users"
        desc="inMusic staff and their roles. Technicians and goods-in see only the service centres you assign them. Partner staff are managed under their organisation."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Create user</Button>}
      />
      <Card
        title={<Segmented<Tab> options={tabOptions} value={tab} onChange={setTab} />}
        extra={
          <Flex gap={8} wrap>
            <Input prefix={<SearchOutlined />} placeholder="Search name or email" allowClear value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240 }} />
            <FilterDrawer activeCount={activeFilters} onReset={() => setFilters(NO_FILTERS)}>
              <div>
                <FieldLabel hint="Active or deactivated logins.">Status</FieldLabel>
                <Segmented<Filters['status']> block value={filters.status} onChange={(v) => setFilters({ ...filters, status: v })}
                  options={[{ value: 'any', label: 'Any' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Deactivated' }]} />
              </div>
              <div>
                <FieldLabel hint="People in any of these departments.">Department</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any department" value={filters.depts}
                  onChange={(v) => setFilters({ ...filters, depts: v })} options={DEPARTMENTS.map((d) => ({ value: d, label: d }))} />
              </div>
              <div>
                <FieldLabel hint="People assigned to any of these centres.">Service centre</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any centre" value={filters.centres}
                  onChange={(v) => setFilters({ ...filters, centres: v })} options={db.centres.map((c) => ({ value: c.id, label: c.name }))} />
              </div>
            </FilterDrawer>
          </Flex>
        }
      >
        <PhoneTable<User> keep={['person', 'active', 'actions']}
          rowKey="id"
          columns={columns}
          dataSource={rows}
          pagination={rows.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <EmptyState text="No staff match this view."
                action={<Button onClick={() => { setTab('all'); setQ(''); setFilters(NO_FILTERS); }}>Show all staff</Button>} />
            ),
          }}
        />
      </Card>

      <UserDrawer key={drawer.seq} open={drawer.open} mode={drawer.mode} user={drawer.user} onClose={closeDrawer} onSave={save} />
    </>
  );
}

function UserDrawer({ open, mode, user, onClose, onSave }: {
  open: boolean; mode: 'create' | 'edit'; user: User | null; onClose: () => void; onSave: (f: UserForm) => void;
}) {
  const { db, me } = useStore();
  const self = mode === 'edit' && !!user && me?.id === user.id;
  const [form, setForm] = useState<UserForm>(() =>
    user ? { name: user.name, email: user.email, title: user.title, role: user.role, dept: user.dept || null, centreIds: user.centreIds || [] } : EMPTY_FORM);
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const email = form.email.trim().toLowerCase();
  const dup = mode === 'create' && email ? db.users.find((u) => u.email.toLowerCase() === email) : undefined;
  const errors: Record<string, string | null> = {
    name: mode === 'create' && !form.name.trim() ? 'Enter the person\'s full name.' : null,
    email: mode !== 'create' ? null
      : !email ? 'Enter their company email - they sign in with it.'
      : !EMAIL_RE.test(email) ? 'This is not a valid email address, for example alex.morgan@inmusic.example.'
      : dup ? `${dup.name} already uses this email. Search for them in the list instead.` : null,
    role: !form.role ? 'Pick one of the roles.' : null,
    dept: form.role === 'deptadmin' && !form.dept ? 'A Department Admin needs a department.' : null,
    centres: form.role && SCOPED.includes(form.role) && !form.centreIds.length ? 'Pick at least one service centre - they see only its RMAs and jobs.' : null,
  };
  const show = (k: string) => (tried || touched[k]) && !!errors[k];
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const valid = Object.values(errors).every((e) => !e);

  const roleOptions = INTERNAL_ROLES.map((r) => ({ value: r, label: ROLES[r].label }));
  const centreOptions = db.centres.map((c) => ({ value: c.id, label: `${c.name}${c.type === '3P' ? ' (partner-run)' : ''}` }));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'Create user' : `Edit scope - ${user?.name || ''}`}
      size={460}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => { setTried(true); if (valid) onSave(form); }}>
            {mode === 'create' ? 'Create user' : 'Save scope'}
          </Button>
        </Flex>
      }
    >
      <Flex vertical gap={18}>
        <p className="muted small" style={{ margin: 0 }}>
          <InfoCircleOutlined /> Staff sign in with their company account (single sign-on). The portal manages only their role and
          service centres; passwords stay with the company directory.
        </p>
        {mode === 'create' ? (
          <>
            <div>
              <FieldLabel hint="Shown on RMAs and in the activity log." required>Full name</FieldLabel>
              <Input value={form.name} status={show('name') ? 'error' : undefined} onBlur={() => touch('name')}
                onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Alex Morgan" />
              <FieldError show={show('name')} text={errors.name} />
            </div>
            <div>
              <FieldLabel hint="Their SSO sign-in through Microsoft Entra ID." required>Company email</FieldLabel>
              <Input value={form.email} status={show('email') ? 'error' : undefined} onBlur={() => touch('email')}
                onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="alex.morgan@inmusic.example" />
              <FieldError show={show('email')} text={errors.email} />
            </div>
          </>
        ) : (
          <div>
            <div style={{ fontWeight: 600 }}>{user?.name}</div>
            <div className="muted small">{user?.email} · Company SSO</div>
          </div>
        )}
        <div>
          <FieldLabel hint="Sets what they can see and do." required>Role</FieldLabel>
          <Select style={{ width: '100%' }} value={form.role} placeholder="Pick a role" options={roleOptions} status={show('role') ? 'error' : undefined}
            disabled={self} onChange={(v) => { setForm({ ...form, role: v }); touch('role'); }} />
          {self ? <div className="muted small" style={{ marginTop: 6 }}>You cannot change your own role - ask another Super Admin.</div>
            : form.role ? <div className="muted small" style={{ marginTop: 6 }}>{ROLES[form.role].blurb}</div> : null}
          <FieldError show={show('role')} text={errors.role} />
        </div>
        {form.role === 'deptadmin' ? (
          <div>
            <FieldLabel required hint="They manage this department's files and fields.">Department</FieldLabel>
            <Select style={{ width: '100%' }} value={form.dept} placeholder="Pick a department" status={show('dept') ? 'error' : undefined}
              options={DEPARTMENTS.map((d) => ({ value: d, label: d }))} onChange={(v) => { setForm({ ...form, dept: v }); touch('dept'); }} />
            <FieldError show={show('dept')} text={errors.dept} />
          </div>
        ) : null}
        {form.role && SCOPED.includes(form.role) ? (
          <div>
            <FieldLabel required hint="They see only the RMAs and jobs of these centres.">Service centres</FieldLabel>
            <Select mode="multiple" style={{ width: '100%' }} value={form.centreIds} placeholder="Pick one or more centres" status={show('centres') ? 'error' : undefined}
              options={centreOptions} onChange={(v) => { setForm({ ...form, centreIds: v }); touch('centres'); }} />
            <FieldError show={show('centres')} text={errors.centres} />
          </div>
        ) : form.role ? (
          <div>
            <FieldLabel hint="This role works across every service centre.">Service centres</FieldLabel>
            <Tag>All centres</Tag>
          </div>
        ) : null}
        {mode === 'create' ? (
          <div>
            <FieldLabel hint="Shown next to their name." optional>Job title</FieldLabel>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={form.role ? ROLES[form.role].label : 'For example Senior Technician'} />
          </div>
        ) : null}
      </Flex>
    </Drawer>
  );
}
