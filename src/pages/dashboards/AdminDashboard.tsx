// Super Admin dashboard: what needs attention now (status counts), parked work, every admin area one click away
// with its key number, and the latest sign-ins.
import type { KeyboardEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Col, Flex, Row, Tooltip, type TableColumnsType } from 'antd';
import {
  ApartmentOutlined, ArrowRightOutlined, CheckCircleFilled, CloseCircleFilled, DatabaseOutlined, EnvironmentOutlined, FormOutlined,
  HistoryOutlined, LoginOutlined, SafetyOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUi } from '../../store/UiContext';
import { PageHeader, PhasePill, PhoneTable } from '../../components/common';
import ParkedWork from '../../components/ParkedWork';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import ClampText from '../../design/base/components/ClampText';
import type { LoginEvent, Phase } from '../../data/types';
import { dayjs, fmtAgo, fmtDateTime, plural } from '../../lib/format';

interface Area { key: string; to: string; title: string; icon: ReactNode; value: number | string; unit: string; sub: string; phase?: Phase }

const METHOD: Record<LoginEvent['method'], string> = { 'SSO (Entra ID)': 'Company SSO', 'Password + 2FA': 'Password + 2FA', Password: 'Password' };

function AreaCard({ a }: { a: Area }) {
  const nav = useNavigate();
  const open = () => nav(a.to);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  return (
    <Card hoverable onClick={open} onKeyDown={onKey} role="link" tabIndex={0} aria-label={`${a.title}: ${a.value} ${a.unit}`} style={{ height: '100%' }}>
      <Flex gap={14} align="flex-start">
        <span className="avatar-initials" aria-hidden="true" style={{ fontSize: 17 }}>{a.icon}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <Flex gap={8} align="center" wrap>
            <span style={{ fontWeight: 600, color: 'var(--ant-color-text-heading)' }}>{a.title}</span>
            {a.phase ? <PhasePill phase={a.phase} /> : null}
          </Flex>
          <Flex gap={6} align="baseline" style={{ marginTop: 4 }}>
            <span style={{ fontSize: 26, lineHeight: 1.2, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--ant-color-text-heading)' }}>{a.value}</span>
            <span className="muted small">{a.unit}</span>
          </Flex>
          <ClampText className="muted small">{a.sub}</ClampText>
        </div>
      </Flex>
    </Card>
  );
}

export default function AdminDashboard() {
  const { db, me, userById } = useStore();
  const { inScope } = useUi();
  const { gap } = useDesign();
  const nav = useNavigate();

  const since = dayjs().subtract(24, 'hour').toISOString();
  const logins24 = db.logins.filter((l) => l.at >= since);
  const pending = db.rmas.filter((r) => r.status === 'PENDING').length;
  const handoffs = db.rmas.filter((r) => r.handoff && !r.handoff.processed).length;
  const failed24 = logins24.filter((l) => !l.ok).length;
  const suspended = db.orgs.filter((o) => o.status === 'suspended').length;

  const staff = db.users.filter((u) => !u.orgId);
  const partnerStaff = db.users.filter((u) => !!u.orgId && u.active).length;
  const activeOrgs = db.orgs.filter((o) => o.status === 'active').length;
  const internalCentres = db.centres.filter((c) => c.type === 'Internal').length;
  const customFields = db.fields.filter((f) => f.custom).length;
  const lastSap = db.products.reduce((m, p) => (p.sap.lastSync > m ? p.sap.lastSync : m), '');
  const audit30 = db.audit.filter((a) => a.at >= dayjs().subtract(30, 'day').toISOString()).length;

  const areas: Area[] = [
    { key: 'users', to: '/admin/users', title: 'Internal users', icon: <TeamOutlined />, value: staff.filter((u) => u.active).length, unit: 'active staff', sub: `${plural(staff.filter((u) => !u.active).length, 'deactivated account')} · company SSO` },
    { key: 'orgs', to: '/admin/orgs', title: 'Partner organisations', icon: <ApartmentOutlined />, value: activeOrgs, unit: 'active', sub: `${plural(partnerStaff, 'partner login')}${suspended ? ` · ${suspended} suspended` : ''}` },
    { key: 'roles', to: '/admin/roles', title: 'Roles & access', icon: <SafetyOutlined />, value: 8, unit: 'fixed roles', sub: 'Scoped by organisation or service centre' },
    { key: 'centres', to: '/admin/centres', title: 'Service centres', icon: <EnvironmentOutlined />, value: db.centres.length, unit: 'centres', sub: `${internalCentres} internal · ${db.centres.length - internalCentres} partner-run` },
    { key: 'fields', to: '/admin/fields', title: 'RMA fields', icon: <FormOutlined />, value: db.fields.length, unit: 'fields', sub: `${customFields} custom · ${db.fields.filter((f) => f.partnerVisible).length} shown to partners` },
    { key: 'sap', to: '/admin/sap', title: 'SAP data', icon: <DatabaseOutlined />, value: db.products.length, unit: 'products', sub: lastSap ? `Last refresh ${fmtAgo(lastSap)}` : 'Not refreshed yet' },
    { key: 'signins', to: '/admin/sign-ins', title: 'Sign-in log', icon: <LoginOutlined />, value: logins24.filter((l) => l.ok).length, unit: 'sign-ins in 24 h', sub: `${failed24} failed in 24 h` },
    ...(inScope('Phase 2')
      ? [{ key: 'activity', to: '/admin/activity', title: 'Activity log', icon: <HistoryOutlined />, value: audit30, unit: 'entries in 30 days', sub: 'Read only for everyone', phase: 'Phase 2' as Phase }]
      : []),
  ];

  const recent = [...db.logins].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const columns: TableColumnsType<LoginEvent> = [
    {
      title: 'Person', key: 'person', width: 280,
      render: (_, l) => {
        const name = userById(l.userId)?.name;
        return (
          <div style={{ lineHeight: 1.3, minWidth: 0 }}>
            <div className={`ellipsis${name ? '' : ' muted'}`} style={{ fontWeight: name ? 600 : 400, maxWidth: 260 }}>{name || 'No account with this email'}</div>
            <div className="muted small ellipsis" style={{ maxWidth: 260 }}>{l.email}</div>
          </div>
        );
      },
    },
    { title: 'Method', key: 'method', width: 160, render: (_, l) => <span className="nowrap">{METHOD[l.method]}</span> },
    {
      title: 'Result', key: 'result', width: 260,
      render: (_, l) => (l.ok
        ? <span className="nowrap"><CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} /> Signed in</span>
        : <span className="nowrap"><CloseCircleFilled style={{ color: 'var(--ant-color-error)' }} /> Failed{l.reason ? <span className="muted small"> - {l.reason}</span> : null}</span>),
    },
    { title: 'When', key: 'at', width: 140, render: (_, l) => <Tooltip title={fmtDateTime(l.at)}><span className="small nowrap">{fmtAgo(l.at)}</span></Tooltip> },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        desc={`Welcome back${me ? `, ${me.name.split(' ')[0]}` : ''}. What needs you now across RMAs, partners and access, with every admin area one click away.`}
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Pending approval" value={pending} tone="warning" hint="RMA requests waiting for an agent's decision" onClick={() => nav('/queue')} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Hand-offs to process" value={handoffs} tone="processing" hint="Replacements and credits to process in the ERP" onClick={() => nav('/handoffs')} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Failed sign-ins (24 h)" value={failed24} tone="error" hint="Failed sign-in attempts in the last 24 hours" onClick={() => nav('/admin/sign-ins?view=failed')} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Suspended organisations" value={suspended} tone="default" hint="Partner organisations whose staff cannot sign in" onClick={() => nav('/admin/orgs?status=suspended')} />
          </Col>
        </Row>

        <ParkedWork />

        <div>
          <h3 className="section-title" style={{ marginBottom: 12 }}>Administration</h3>
          <Row gutter={[gap, gap]}>
            {areas.map((a) => (
              <Col xs={24} md={12} xl={8} key={a.key}>
                <AreaCard a={a} />
              </Col>
            ))}
          </Row>
        </div>

        <Card title="Recent sign-ins" extra={<Button type="link" onClick={() => nav('/admin/sign-ins')}>Open the sign-in log <ArrowRightOutlined /></Button>}>
          <PhoneTable<LoginEvent> keep={['person', 'result', 'at']} rowKey="id" size="small" columns={columns} dataSource={recent} pagination={false} scroll={{ x: 'max-content' }} />
        </Card>
      </Flex>
    </>
  );
}
