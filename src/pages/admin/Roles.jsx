import { Card, Table, Row, Col, Alert, Tag, Space, Tooltip, Flex } from 'antd';
import {
  CrownOutlined, ApartmentOutlined, CustomerServiceOutlined, InboxOutlined, ToolOutlined, GlobalOutlined, ShopOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, PhaseTag } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { G } from '../../theme.js';

// From the "Roles and access" diagram page: client's initial role list, access read from the scope and the WBS.
const MODULES = ['RMA request', 'Approval queue', 'RMA lookup', 'Goods-in', 'Service records', 'Product DB', 'Cost and vendor', 'Service docs', 'Compliance docs', 'Marketing assets', 'Embargoed items', 'Reports'];
const MATRIX = [
  { role: 'Super Admin', key: 'admin', icon: <CrownOutlined />, phase: 'MVP', desc: 'Full control, creates fields and users, sees costs', cells: Array(12).fill('Full') },
  { role: 'Department admins', key: 'manager', icon: <ApartmentOutlined />, phase: 'Phase 2', desc: 'CX, Service, Product, Compliance, Warehouse - edit their own area only', cells: Array(12).fill('Own area') },
  { role: 'CX agent', key: 'cx', icon: <CustomerServiceOutlined />, phase: 'MVP', desc: 'Creates and amends RMAs, approves the queue, Freshdesk notes', cells: ['Full', 'Full', 'Full', '-', 'Limited', 'Limited', '?', '?', '?', '?', '?', '?'] },
  { role: 'Goods-in', key: 'goodsin', icon: <InboxOutlined />, phase: 'MVP', desc: 'Scans and books units in; no financial, repair or product data', cells: ['-', '-', 'Limited', 'Full', '-', '-', '-', '-', '-', '-', '-', '?'] },
  { role: 'Service technician', key: 'tech', icon: <ToolOutlined />, phase: 'MVP', desc: 'Internal and 3P. Amends service records; no cost or vendor data', cells: ['Limited', '-', 'Full', '-', 'Full', 'Limited', '-', 'Full', '?', '-', 'Limited', '?'] },
  { role: 'Distribution partner', key: 'distributor', icon: <GlobalOutlined />, phase: 'MVP', desc: 'No RMA rights. Downloads service, compliance and sales material', cells: ['-', '-', '?', '-', '?', 'Limited', '-', 'Full', 'Full', 'Full', '-', 'Limited'] },
  { role: 'Retail partner', key: 'retailer', icon: <ShopOutlined />, phase: 'MVP', desc: 'Raises RMAs for own account; marketing material only', cells: ['Full', '-', 'Limited', '-', '-', 'Limited', '-', '-', '-', 'Full', '-', 'Limited'] },
];

const CELL = {
  Full: { bg: 'var(--ant-color-primary)', fg: 'var(--ds-on-primary, #fff)', tip: 'Full access' },
  Limited: { bg: 'var(--ant-color-primary-bg)', fg: 'var(--ant-color-link)', tip: 'Limited - own account, own centre or a subset of fields' },
  'Own area': { bg: 'var(--ant-color-fill-secondary)', fg: 'var(--ant-color-text-heading)', tip: 'Own department area only (Phase 2)' },
  '-': { bg: 'transparent', fg: 'var(--ant-color-text-quaternary)', tip: 'No access' },
  '?': { bg: 'var(--ant-color-warning-bg)', fg: 'var(--ant-color-text-heading)', tip: 'Not specified in the scope document or the WBS - to confirm' },
};

function Cell({ v }) {
  const c = CELL[v];
  return (
    <Tooltip title={c.tip}>
      <span style={{ display: 'inline-block', minWidth: 62, textAlign: 'center', padding: '3px 8px', borderRadius: 999, fontWeight: 700, fontSize: 12, background: c.bg, color: c.fg, border: v === '-' ? '1px dashed var(--ant-color-border-secondary)' : 'none' }}>{v}</span>
    </Tooltip>
  );
}

const RULES_ENFORCED = [
  'Distributors cannot raise RMAs (Request Processing story)',
  'Partners cannot see embargoed products or files before the embargo date (Partner Access Control)',
  'Partners see only RMAs for their own account (Partner Access Control)',
  'Goods-in cannot see financial, repair or product database data (Goods-In Access Control)',
  'Technicians see no cost or vendor data and no marketing assets, but can see embargoed technical docs (Technician Control)',
  'Every login attempt is logged with timestamp, IP and user ID (Access the platform)',
];

export default function Roles() {
  const { me } = useStore();
  const { gap } = useDesign();
  const readOnly = me.role !== 'admin';
  return (
    <div>
      <PageHeader
        title="Roles & permissions"
        desc="What each role can see and change, module by module. Read from the scoping document's role list and the WBS acceptance criteria."
        wbs={['superAdmin', 'deptAdmin', 'cxAccess', 'goodsInAccess', 'techAccess', 'partnerAccess']}
        extra={readOnly ? <Tag style={{ border: 'none', background: 'var(--ant-color-fill-tertiary)' }}>Read-only for your role</Tag> : null}
      />
      <Flex vertical gap={24}>
        <Alert type="info" showIcon
          title="The client calls these roles 'initial thoughts' and welcomes best-practice recommendations. The highlighted '?' cells are open points to confirm in discovery." />

        {/* Roles x permissions is a true comparison table (UX13): kept as a table, with its legend under it. */}
        <Flex vertical gap={10}>
          <Card styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="key"
              dataSource={MATRIX}
              pagination={false}
              scroll={{ x: 1560 }}
              columns={[
                {
                  title: 'Role', key: 'role', fixed: 'left', width: 220,
                  render: (_, r) => (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span className="icon-chip" style={{ width: 32, height: 32, fontSize: 15, borderRadius: 9, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed }}>{r.icon}</span>
                      <div>
                        <div style={{ fontWeight: 800 }}>{r.role}</div>
                        {r.phase === 'Phase 2' ? <PhaseTag phase="Phase 2" /> : null}
                      </div>
                    </div>
                  ),
                },
                ...MODULES.map((m, i) => ({ title: <span style={{ letterSpacing: '0.02em', wordBreak: 'normal', display: 'inline-block', lineHeight: 1.3 }}>{m}</span>, key: m, width: 110, align: 'center', render: (_, r) => <Cell v={r.cells[i]} /> })),
              ]}
            />
          </Card>
          <Space wrap>
            {Object.keys(CELL).map((k) => <span key={k} className="small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Cell v={k} /> {CELL[k].tip}</span>)}
          </Space>
        </Flex>

        {/* Role summaries are one kind of card: up to 3 per row. The rules list is a different block, so it sits below. */}
        <Row gutter={[gap, gap]}>
          {MATRIX.map((r) => (
            <Col xs={24} md={12} xl={8} key={r.key}>
              <Card size="small" style={{ height: '100%' }}>
                <Space align="start">
                  <span className="icon-chip" style={{ width: 36, height: 36, fontSize: 16, borderRadius: 10, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed }}>{r.icon}</span>
                  <div>
                    <div style={{ fontWeight: 800 }}>{r.role} {r.phase === 'Phase 2' ? <PhaseTag phase="Phase 2" /> : null}</div>
                    <div className="small" style={{ color: G.ink2 }}>{r.desc}</div>
                  </div>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>

        <Card title="Rules the WBS already enforces">
          <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 8, color: G.ink2, maxWidth: '75ch' }}>
            {RULES_ENFORCED.map((r) => <li key={r}>{r}</li>)}
          </ul>
          {!readOnly ? <div className="muted small" style={{ marginTop: 12 }}>A role editor screen is not in the WBS: the Super Admin story covers creating fields and users. Fine-grained permission editing is a point to confirm.</div> : null}
        </Card>
      </Flex>
    </div>
  );
}
