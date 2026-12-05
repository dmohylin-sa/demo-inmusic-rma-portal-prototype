import { useNavigate } from 'react-router';
import { Row, Col, Card, Button, Space, Table, Tag, Flex } from 'antd';
import {
  TeamOutlined, InboxOutlined, AuditOutlined, ToolOutlined, FieldTimeOutlined, ApiOutlined, CarOutlined,
  CloudServerOutlined, RobotOutlined, BulbOutlined, AppstoreOutlined, EnvironmentOutlined, BranchesOutlined,
  CheckCircleFilled, ArrowRightOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import MetricCard from '../../components/MetricCard.jsx';
import { WbsChips, PhaseTag } from '../../components/common.jsx';
import { S, STATUS, OPEN_STATUSES, ROLES } from '../../data/constants.js';
import { daysSince, fmtAgo, fmtDateTime } from '../../lib/format.js';
import { G, SERIES } from '../../theme.js';
import { useDesign } from '../../design/base/components/DesignProvider';

function Bars({ rows, max, colorFor }) {
  const top = max || Math.max(1, ...rows.map((r) => r.value));
  return (
    <div>
      {rows.map((r, i) => (
        <div className="bar-row" key={r.label}>
          <span style={{ fontWeight: 600, color: G.ink2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.label}>{r.label}</span>
          <span className="bar-track"><span className="bar-fill" style={{ display: 'block', width: `${(r.value / top) * 100}%`, background: colorFor ? colorFor(r, i) : SERIES[0], minWidth: r.value ? 4 : 0 }} /></span>
          <span style={{ fontWeight: 800, textAlign: 'right' }}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

const INTEGRATIONS = [
  { name: 'Freshdesk', icon: <ApiOutlined />, phase: 'MVP', state: 'Connected', detail: 'Tickets created and updated, public and internal notes, approval emails.' },
  { name: 'Courier labels', icon: <CarOutlined />, phase: 'Not estimated', state: 'Simulated', detail: 'Nice-to-have in the scope. Labels in this prototype are mock-ups.' },
  { name: 'SAP Business One', icon: <CloudServerOutlined />, phase: 'Phase 2', state: 'Not connected', detail: 'Product master, credits and replacements, spare-parts stock, equipment cards.' },
  { name: 'Chatbot status API', icon: <RobotOutlined />, phase: 'Not estimated', state: 'Not built', detail: 'Read-only RMA status for the inMusic chatbot. Only mentioned in a story comment.' },
  { name: 'AI integration', icon: <BulbOutlined />, phase: 'Not estimated', state: 'Future', detail: 'Client requirement for the future: parts forecasting, insights, prompts for techs.' },
];

export default function AdminDashboard() {
  const { state } = useStore();
  const nav = useNavigate();
  const { gap } = useDesign();
  const rmas = state.rmas;
  const open = rmas.filter((r) => OPEN_STATUSES.includes(r.status));
  const inService = rmas.filter((r) => [S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO, S.ESTIMATE, S.AWAIT_CUST].includes(r.status));
  const avgDays = open.length ? (open.reduce((s, r) => s + daysSince(r.dateReceived || r.createdAt), 0) / open.length).toFixed(1) : '0';
  const activeUsers = state.users.filter((u) => u.active).length;

  const byStatus = Object.keys(STATUS).map((k) => ({ label: STATUS[k].label, key: k, value: rmas.filter((r) => r.status === k).length })).filter((r) => r.value);
  const byCentre = state.centres.map((c) => ({ label: c.name.replace('inMusic ', '').replace(' Service Centre', ''), value: open.filter((r) => r.serviceCentreId === c.id).length, type: c.type }));
  const logins = state.audit.slice(0, 6);

  return (
    <div>
      <div className="hero">
        <span className="eyebrow">Super Admin</span>
        <h1>System overview</h1>
        <div className="sub">
          Full control: users and roles, the product database with cost and vendor data, service centres, automation rules and RMA fields.
          The Super Admin can open and override any RMA at any stage.
        </div>
        <Space wrap style={{ marginTop: 16 }}>
          <Button type="primary" icon={<TeamOutlined />} onClick={() => nav('/admin/users')}>Manage users</Button>
          <Button ghost icon={<AppstoreOutlined />} onClick={() => nav('/products')}>Product database</Button>
          <Button ghost icon={<AuditOutlined />} onClick={() => nav('/queue')}>Approval queue</Button>
        </Space>
      </div>
      <WbsChips keys={['superAdmin', 'access', 'productDb', 'compliance']} style={{ marginTop: 12 }} />

      <Flex vertical gap={24} style={{ marginTop: 24 }}>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={8}><MetricCard label="Active users" value={activeUsers} sub={`${state.users.length - activeUsers} deactivated`} tone="primary" icon={<TeamOutlined />} onClick={() => nav('/admin/users')} /></Col>
          <Col xs={24} sm={12} lg={8}><MetricCard label="Open RMAs" value={open.length} sub="All centres" icon={<InboxOutlined />} onClick={() => nav('/rmas')} /></Col>
          <Col xs={24} sm={12} lg={8}><MetricCard label="Pending approval" value={rmas.filter((r) => r.status === S.PENDING).length} sub="In the CX queue" tone="warn" icon={<AuditOutlined />} onClick={() => nav('/queue')} /></Col>
          <Col xs={24} sm={12} lg={8}><MetricCard label="Units in service" value={inService.length} sub="Received to awaiting customer" icon={<ToolOutlined />} onClick={() => nav('/jobs')} /></Col>
          <Col xs={24} sm={12} lg={8}><MetricCard label="Avg days open" value={avgDays} sub="Heat map max is 30" tone={Number(avgDays) > 20 ? 'neg' : 'pos'} icon={<FieldTimeOutlined />} /></Col>
        </Row>

        <Card title="RMAs by status" extra={<span className="muted small">all RMAs</span>}>
          <Bars rows={byStatus} colorFor={(r) => (r.key === S.DECLINED ? G.neg : r.key === S.COMPLETE ? G.pos : r.key === S.PENDING ? G.warn : SERIES[0])} />
        </Card>

        <Card title="Open RMAs per service centre" extra={<span className="muted small">internal and 3P</span>}>
          <Bars rows={byCentre} colorFor={(r) => (r.type === 'Internal' ? SERIES[0] : SERIES[1])} />
          <Space size={16} style={{ marginTop: 12 }} className="small">
            <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: SERIES[0], marginRight: 6 }} />Internal</span>
            <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: SERIES[1], marginRight: 6 }} />3P service centre</span>
          </Space>
        </Card>

        <div>
          <h3 className="section-title" style={{ fontSize: 17, margin: '0 0 10px' }}>Integrations</h3>
          <Row gutter={[gap, gap]}>
            {INTEGRATIONS.map((i) => (
              <Col xs={24} md={12} xl={8} key={i.name}>
                <Card style={{ height: '100%' }} styles={{ body: { padding: 16 } }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                    <span className="icon-chip" style={{ width: 38, height: 38, fontSize: 18, borderRadius: 11, background: i.state === 'Connected' ? 'var(--ant-color-success-bg)' : 'var(--ant-color-fill-tertiary)', color: i.state === 'Connected' ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : G.accentPressed }}>{i.icon}</span>
                    <PhaseTag phase={i.phase} />
                  </div>
                  <div style={{ fontWeight: 800, marginTop: 10 }}>{i.name}</div>
                  <div className="small" style={{ fontWeight: 700, color: i.state === 'Connected' ? G.posText : G.ink3 }}>
                    {i.state === 'Connected' ? <CheckCircleFilled /> : null} {i.state}{i.state === 'Connected' ? ` · last sync ${fmtAgo(rmas[0]?.lastUpdated)}` : ''}
                  </div>
                  <div className="small" style={{ color: G.ink2, marginTop: 6 }}>{i.detail}</div>
                </Card>
              </Col>
            ))}
          </Row>
        </div>

        <Card title="Recent sign-ins" extra={<Button type="link" onClick={() => nav('/admin/audit')}>Login audit log <ArrowRightOutlined /></Button>}>
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={logins}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: 'When', key: 'at', render: (_, a) => <span className="small">{fmtDateTime(a.at)}</span> },
              { title: 'User', dataIndex: 'who', key: 'who', render: (v) => <b>{v}</b> },
              { title: 'IP', dataIndex: 'ip', key: 'ip', render: (v) => <span className="mono">{v}</span> },
              { title: 'Result', key: 'ok', render: (_, a) => <Tag style={{ border: 'none', background: a.ok ? 'var(--ant-color-success-bg)' : 'var(--ant-color-error-bg)', color: a.ok ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : 'var(--ant-color-error-text)' }}>{a.ok ? 'Success' : 'Fail'}</Tag> },
            ]}
          />
        </Card>

        <Card title="Set-up checklist">
          <Row gutter={[gap, gap]}>
            {[
              { icon: <TeamOutlined />, t: 'Users and roles', s: `${activeUsers} active users across ${Object.keys(ROLES).length} roles`, to: '/admin/users' },
              { icon: <AppstoreOutlined />, t: 'Product database', s: `${state.products.length} parent SKUs, regional SAP SKUs, DNR per territory`, to: '/products' },
              { icon: <EnvironmentOutlined />, t: 'Service centres and locations', s: `${state.centres.length} centres, ${state.centres.reduce((n, c) => n + c.locations.length, 0)} locations`, to: '/admin/centres' },
              { icon: <BranchesOutlined />, t: 'Automation rules', s: 'Auto-approve, routing, distributor block', to: '/admin/rules' },
              { icon: <SafetyCertificateOutlined />, t: 'Roles and permissions', s: 'Who can see and change what', to: '/admin/roles' },
            ].map((c) => (
              <Col xs={24} md={12} xl={8} key={c.to}>
                <div onClick={() => nav(c.to)} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '9px 6px', borderRadius: 12, cursor: 'pointer' }}>
                  <span className="icon-chip" style={{ width: 36, height: 36, fontSize: 16, borderRadius: 10, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed }}>{c.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{c.t}</div>
                    <div className="muted small">{c.s}</div>
                  </div>
                  <ArrowRightOutlined style={{ color: G.ink3 }} />
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      </Flex>
    </div>
  );
}
