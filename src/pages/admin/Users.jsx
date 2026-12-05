import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Table, Button, Input, Select, Switch, Modal, Form, Row, Col, Tag, Alert, Flex, App as AntdApp, Space } from 'antd';
import { UserAddOutlined, LoginOutlined, SearchOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useViewState } from '../../store/useViewState.js';
import { PageHeader } from '../../components/common.jsx';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { ROLES } from '../../data/constants.js';
import { fmtAgo, initials } from '../../lib/format.js';
import { G } from '../../theme.js';

const ROLE_COLORS = {
  admin: { bg: 'var(--ant-color-text-heading)', fg: 'var(--ant-color-bg-container)' }, cx: { bg: 'var(--ant-color-primary-bg)', fg: 'var(--ant-color-link)' }, goodsin: { bg: 'var(--ant-color-fill-secondary)', fg: 'var(--ant-color-text-heading)' },
  tech: { bg: 'var(--ant-color-primary)', fg: 'var(--ds-on-primary, #fff)' }, retailer: { bg: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', fg: 'var(--ant-color-text-heading)' }, distributor: { bg: 'var(--ant-color-warning-bg)', fg: 'var(--ant-color-text-heading)' },
  manager: { bg: 'var(--ant-color-fill-tertiary)', fg: 'var(--ant-color-text-secondary)' },
};

export function RoleTag({ role, thirdParty }) {
  const c = ROLE_COLORS[role] || ROLE_COLORS.manager;
  return <Tag style={{ border: 'none', background: c.bg, color: c.fg }}>{ROLES[role]?.short}{thirdParty ? ' (3P)' : ''}</Tag>;
}

export default function Users() {
  const { state, me, createUser, setUserActive, loginAs } = useStore();
  const { message } = AntdApp.useApp();
  const nav = useNavigate();
  const [q, setQ] = useViewState('users.q', '');
  const [role, setRole] = useViewState('users.role', 'all');
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const newRole = Form.useWatch('role', form);

  const lastLogin = useMemo(() => {
    const m = {};
    state.audit.forEach((a) => { if (a.ok && a.userId && (!m[a.userId] || a.at > m[a.userId])) m[a.userId] = a.at; });
    return m;
  }, [state.audit]);

  const rows = state.users
    .filter((u) => role === 'all' || u.role === role)
    .filter((u) => !q || `${u.name} ${u.email} ${u.title || ''}`.toLowerCase().includes(q.toLowerCase()));

  const scopeOf = (u) => {
    if (u.accountId) return state.accounts.find((a) => a.id === u.accountId)?.name;
    if (u.centreId) return state.centres.find((c) => c.id === u.centreId)?.name;
    if (u.dept) return `${u.dept} department`;
    return 'All data';
  };

  const save = async () => {
    const v = await form.validateFields();
    if (state.users.some((u) => u.email.toLowerCase() === v.email.toLowerCase())) {
      form.setFields([{ name: 'email', errors: ['A user with this email already exists'] }]);
      return;
    }
    const centre = state.centres.find((c) => c.id === v.centreId);
    createUser({ ...v, thirdParty: v.role === 'tech' && centre?.type === '3P', title: v.title || ROLES[v.role].label });
    setOpen(false);
    form.resetFields();
    message.success(`${v.name} created as ${ROLES[v.role].label} - an invitation email would be sent`);
  };

  return (
    <div>
      <PageHeader
        title="Users"
        desc="Create accounts for staff, partners and 3P service centres and assign each one a role. Deactivated accounts cannot sign in."
        wbs={['superAdmin', 'access']}
        extra={<Button type="primary" icon={<UserAddOutlined />} onClick={() => setOpen(true)}>Create user</Button>}
      />
      <Flex vertical gap={24}>
        <Card styles={{ body: { padding: 0 } }}>
          <Flex style={{ padding: 14 }} gap={10} align="center" wrap>
            <Input prefix={<SearchOutlined />} placeholder="Search name, email or title" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 220px', maxWidth: 320 }} allowClear />
            <FilterDrawer activeCount={role !== 'all' ? 1 : 0} onReset={() => setRole('all')}>
              <div>
                <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Role</div>
                <Select value={role} onChange={setRole} style={{ width: '100%' }}
                  options={[{ value: 'all', label: 'All roles' }, ...Object.values(ROLES).map((r) => ({ value: r.key, label: r.label }))]} />
              </div>
            </FilterDrawer>
            <span className="muted small">{rows.length} user(s)</span>
          </Flex>
          <Table
            rowKey="id"
            dataSource={rows}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 980 }}
            columns={[
              {
                title: 'User', key: 'u',
                render: (_, u) => (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', opacity: u.active ? 1 : 0.55 }}>
                    <span className="avatar-initials">{initials(u.name)}</span>
                    <div><div style={{ fontWeight: 700 }}>{u.name}{u.id === me.id ? <span className="muted small"> (you)</span> : null}</div><div className="muted small">{u.email}</div></div>
                  </div>
                ),
              },
              { title: 'Role', key: 'r', render: (_, u) => <RoleTag role={u.role} thirdParty={u.thirdParty} />, sorter: (a, b) => a.role.localeCompare(b.role) },
              { title: 'Scope', key: 's', render: (_, u) => <span className="small">{scopeOf(u)}</span> },
              { title: 'Last sign-in', key: 'l', render: (_, u) => <span className="small">{lastLogin[u.id] ? fmtAgo(lastLogin[u.id]) : '-'}</span> },
              {
                title: 'Active', key: 'a',
                render: (_, u) => (
                  <Switch checked={u.active} disabled={u.id === me.id}
                    onChange={(v) => { setUserActive(u.id, v); message.success(`${u.name} ${v ? 'reactivated' : 'deactivated - can no longer sign in'}`); }} />
                ),
              },
              {
                title: '', key: 'x', width: 120,
                render: (_, u) => (u.active && u.id !== me.id ? (
                  <Button size="small" icon={<LoginOutlined />} onClick={() => { loginAs(u.id); nav('/dashboard'); message.success(`Signed in as ${u.name}`); }}>Sign in as</Button>
                ) : null),
              },
            ]}
          />
        </Card>
        <Alert type="info" showIcon
          title="Try it: sign out and sign in as old.contact@es-service.example (password demo1234). The account is deactivated, so sign-in is refused and the failed attempt appears in the login audit log." />
      </Flex>

      <Modal open={open} onCancel={() => setOpen(false)} onOk={save} okText="Create user" title="Create user" width={640}>
        <Form form={form} layout="vertical" initialValues={{ role: 'cx' }}>
          <Row gutter={12}>
            <Col xs={24} md={12}><Form.Item name="name" label="Full name" rules={[{ required: true, message: 'Enter a name' }]}><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}><Input /></Form.Item></Col>
            <Col xs={24} md={12}>
              <Form.Item name="role" label="Role" rules={[{ required: true }]}>
                <Select options={Object.values(ROLES).map((r) => ({ value: r.key, label: `${r.label}${r.phase === 'Phase 2' ? ' (Phase 2)' : ''}` }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              {(newRole === 'retailer' || newRole === 'distributor') && (
                <Form.Item name="accountId" label="Partner account" rules={[{ required: true, message: 'Choose the account' }]}>
                  <Select options={state.accounts.filter((a) => a.type === newRole).map((a) => ({ value: a.id, label: a.name }))} />
                </Form.Item>
              )}
              {(newRole === 'tech' || newRole === 'goodsin') && (
                <Form.Item name="centreId" label="Service centre" rules={[{ required: true, message: 'Choose the centre' }]}>
                  <Select options={state.centres.map((c) => ({ value: c.id, label: `${c.name} (${c.type})` }))} />
                </Form.Item>
              )}
              {newRole === 'manager' && (
                <Form.Item name="dept" label="Department" rules={[{ required: true, message: 'Choose the department' }]}>
                  <Select options={['CX', 'Service', 'Product', 'Compliance', 'Warehouse'].map((d) => ({ value: d, label: d }))} />
                </Form.Item>
              )}
            </Col>
            <Col xs={24}><Form.Item name="title" label="Job title (optional)"><Input /></Form.Item></Col>
          </Row>
          <Space className="small muted" style={{ color: G.ink2 }}>Partners and 3P users only ever see their own account or centre.</Space>
        </Form>
      </Modal>
    </div>
  );
}
