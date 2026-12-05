import { Card, Table, Row, Col, Alert, Tag, Space, Tooltip, Flex } from 'antd';
import {
  CrownOutlined, ApartmentOutlined, CustomerServiceOutlined, InboxOutlined, ToolOutlined, GlobalOutlined, ShopOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, PhaseTag, WbsOnly } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { G } from '../../theme.js';

// From the "Roles and access" diagram page: client's initial role list, access read from the scope and the WBS.
const MODULES = ['RMA request', 'Approval queue', 'RMA lookup', 'Goods-in', 'Service records', 'Product DB', 'Cost and vendor', 'Service docs', 'Compliance docs', 'Marketing assets', 'Embargoed items', 'Reports'];
const MATRIX = [
  { role: 'Super Admin', short: 'Super Admin', key: 'admin', icon: <CrownOutlined />, phase: 'MVP', desc: 'Full control, creates fields and users, sees costs', cells: Array(12).fill('Full') },
  { role: 'Department admins', short: 'Dept admins', key: 'manager', icon: <ApartmentOutlined />, phase: 'Phase 2', desc: 'CX, Service, Product, Compliance, Warehouse - edit their own area only', cells: Array(12).fill('Own area') },
  { role: 'CX agent', short: 'CX agent', key: 'cx', icon: <CustomerServiceOutlined />, phase: 'MVP', desc: 'Creates and amends RMAs, approves the queue, Freshdesk notes', cells: ['Full', 'Full', 'Full', '-', 'Limited', 'Limited', '?', '?', '?', '?', '?', '?'] },
  { role: 'Goods-in', short: 'Goods-in', key: 'goodsin', icon: <InboxOutlined />, phase: 'MVP', desc: 'Scans and books units in; no financial, repair or product data', cells: ['-', '-', 'Limited', 'Full', '-', '-', '-', '-', '-', '-', '-', '?'] },
  { role: 'Service technician', short: 'Technician', key: 'tech', icon: <ToolOutlined />, phase: 'MVP', desc: 'Internal and 3P. Amends service records; no cost or vendor data', cells: ['Limited', '-', 'Full', '-', 'Full', 'Limited', '-', 'Full', '?', '-', 'Limited', '?'] },
  { role: 'Distribution partner', short: 'Distributor', key: 'distributor', icon: <GlobalOutlined />, phase: 'MVP', desc: 'No RMA rights. Downloads service, compliance and sales material', cells: ['-', '-', '?', '-', '?', 'Limited', '-', 'Full', 'Full', 'Full', '-', 'Limited'] },
  { role: 'Retail partner', short: 'Retailer', key: 'retailer', icon: <ShopOutlined />, phase: 'MVP', desc: 'Raises RMAs for own account; marketing material only', cells: ['Full', '-', 'Limited', '-', '-', 'Limited', '-', '-', '-', 'Full', '-', 'Limited'] },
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

        {/* Roles x permissions is a true comparison table (UX13). Modules are the rows and the 7 roles the columns,
            so it fits its card at 1440 px (UX4) instead of 12 module columns scrolling sideways. */}
        <Flex vertical gap={10}>
          <Card styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="module"
              dataSource={MODULES.map((m, i) => ({ module: m, i }))}
              pagination={false}
              scroll={{ x: 'max-content' }}
              columns={[
                { title: 'Module', key: 'module', dataIndex: 'module', fixed: 'left', width: 180, render: (v) => <b>{v}</b> },
                ...MATRIX.map((r) => ({
                  title: (
                    <Tooltip title={r.desc}>
                      <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                        <span><span style={{ color: G.accentPressed, marginRight: 6 }}>{r.icon}</span>{r.short}</span>
                        {r.phase === 'Phase 2' ? <PhaseTag phase="Phase 2" /> : null}
                      </span>
                    </Tooltip>
                  ),
                  key: r.key, width: 120, align: 'center',
                  render: (_, row) => <Cell v={r.cells[row.i]} />,
                })),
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
                  <span className="icon-chip icon-chip-sm is-quiet">{r.icon}</span>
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
          {!readOnly ? <WbsOnly><div className="muted small" style={{ marginTop: 12 }}>A role editor screen is not in the WBS: the Super Admin story covers creating fields and users. Fine-grained permission editing is a point to confirm.</div></WbsOnly> : null}
        </Card>
      </Flex>
    </div>
  );
}
