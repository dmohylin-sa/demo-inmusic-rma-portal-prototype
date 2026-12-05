// Roles & access: the fixed, predefined roles as a module-by-role matrix, and how scope narrows what each person
// sees (partners inherit their organisation's scope; internal staff are scoped to service centres).
import { useNavigate } from 'react-router';
import { Button, Card, Col, Flex, Row, Table, Tooltip, type TableColumnsType } from 'antd';
import { ApartmentOutlined, ArrowRightOutlined, TeamOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { PageHeader } from '../../components/common';
import { useDesign } from '../../design/base/components/DesignProvider';
import type { User } from '../../data/types';

type Level = 'full' | 'edit' | 'view' | 'own' | 'none';
const LEVEL: Record<Level, { label: string; desc: string }> = {
  full: { label: 'Full', desc: 'sees and changes everything, including settings' },
  edit: { label: 'Edit', desc: 'creates and changes records' },
  view: { label: 'View', desc: 'reads only' },
  own: { label: 'Own org', desc: 'only its own organisation\'s records' },
  none: { label: 'None', desc: 'not shown at all' },
};

type RoleCol = 'superadmin' | 'deptadmin' | 'cx' | 'goodsin' | 'techInt' | 'tech3p' | 'retailer' | 'distributor';
const ROLE_COLS: { key: RoleCol; short: string; full: string; is: (u: User) => boolean }[] = [
  { key: 'superadmin', short: 'Super admin', full: 'Super Admin', is: (u) => u.role === 'superadmin' },
  { key: 'deptadmin', short: 'Dept admin', full: 'Department Admin', is: (u) => u.role === 'deptadmin' },
  { key: 'cx', short: 'CX agent', full: 'CX Agent', is: (u) => u.role === 'cx' },
  { key: 'goodsin', short: 'Goods-in', full: 'Warehouse Goods-In', is: (u) => u.role === 'goodsin' },
  { key: 'techInt', short: 'Technician', full: 'Service Technician (internal)', is: (u) => u.role === 'tech' && !u.orgId },
  { key: 'tech3p', short: '3P tech', full: 'Service Technician (3P service centre)', is: (u) => u.role === 'tech' && !!u.orgId },
  { key: 'retailer', short: 'Retailer', full: 'Retail Partner', is: (u) => u.role === 'retailer' },
  { key: 'distributor', short: 'Distributor', full: 'Distribution Partner', is: (u) => u.role === 'distributor' },
];

type Cell = Level | [Level, string];
interface ModuleRow { key: string; module: string; cells: Record<RoleCol, Cell> }

const BRANDS_NOTE = 'Its brands only; nothing under embargo';
const MATRIX: ModuleRow[] = [
  { key: 'rmas', module: 'RMAs', cells: {
    superadmin: 'full', deptadmin: ['view', 'Lookup and department reports'], cx: 'edit', goodsin: ['edit', 'Receives and books units in at their centres'],
    techInt: ['edit', 'Jobs at their service centres'], tech3p: ['own', 'Jobs at the centre it runs'], retailer: ['own', 'Raises and tracks its own RMAs'],
    distributor: ['none', 'Distributors cannot return units to inMusic'] } },
  { key: 'queue', module: 'Approval queue', cells: {
    superadmin: 'full', deptadmin: 'none', cx: 'edit', goodsin: 'none', techInt: 'none', tech3p: 'none', retailer: 'none', distributor: 'none' } },
  { key: 'goodsin', module: 'Goods-in', cells: {
    superadmin: 'full', deptadmin: 'view', cx: ['view', 'Reviews differences found at goods-in'], goodsin: 'edit', techInt: 'none', tech3p: 'none', retailer: 'none', distributor: 'none' } },
  { key: 'jobs', module: 'Service jobs', cells: {
    superadmin: 'full', deptadmin: 'view', cx: 'view', goodsin: ['none', 'Assigns a technician, but does not see the repair'], techInt: 'edit', tech3p: 'own', retailer: 'none', distributor: 'none' } },
  { key: 'products', module: 'Product database', cells: {
    superadmin: 'full', deptadmin: ['edit', 'Their own department\'s area only'], cx: 'view', goodsin: 'none',
    techInt: ['view', 'Basic product data, images and service documents'], tech3p: ['view', 'Basic product data, images and service documents'],
    retailer: ['view', BRANDS_NOTE], distributor: ['view', BRANDS_NOTE] } },
  { key: 'costs', module: 'Costs and vendor data', cells: {
    superadmin: 'full', deptadmin: 'view', cx: ['view', 'For repair-or-credit decisions'], goodsin: 'none', techInt: 'none', tech3p: 'none', retailer: 'none', distributor: 'none' } },
  { key: 'marketing', module: 'Marketing files', cells: {
    superadmin: 'full', deptadmin: ['edit', 'Their own department\'s files'], cx: 'view', goodsin: 'none', techInt: 'none', tech3p: 'none',
    retailer: ['view', BRANDS_NOTE], distributor: ['view', BRANDS_NOTE] } },
  { key: 'service-docs', module: 'Service documents', cells: {
    superadmin: 'full', deptadmin: ['edit', 'Their own department\'s files'], cx: 'view', goodsin: 'none',
    techInt: ['view', 'Including documents under embargo'], tech3p: ['view', 'Including documents under embargo'], retailer: 'none', distributor: 'none' } },
  { key: 'reports', module: 'Reports', cells: {
    superadmin: 'full', deptadmin: ['view', 'Department dashboards and exports'], cx: ['view', 'Repair or credit'], goodsin: 'none', techInt: 'none', tech3p: 'none',
    retailer: ['own', 'Its own partner reports'], distributor: 'none' } },
  { key: 'admin', module: 'Users and organisations', cells: {
    superadmin: 'full', deptadmin: ['edit', 'Partner organisations and their staff logins; internal users are Super Admin only'], cx: 'none', goodsin: 'none',
    techInt: 'none', tech3p: 'none', retailer: 'none', distributor: 'none' } },
  { key: 'logs', module: 'Logs', cells: {
    superadmin: 'full', deptadmin: ['view', 'Compliance admins: the activity log'], cx: 'none', goodsin: 'none', techInt: 'none', tech3p: 'none', retailer: 'none', distributor: 'none' } },
];

function LevelCell({ cell }: { cell: Cell }) {
  const [level, note] = Array.isArray(cell) ? cell : [cell, null];
  const style = { fontWeight: level === 'full' ? 600 : 400 };
  const text = <span className={level === 'none' ? 'muted' : undefined} style={style}>{LEVEL[level].label}</span>;
  if (!note) return text;
  return (
    <Tooltip title={note}>
      <span style={{ borderBottom: '1px dotted var(--ant-color-text-tertiary)', cursor: 'help' }}>{text}</span>
    </Tooltip>
  );
}

export default function Roles() {
  const { db } = useStore();
  const { gap } = useDesign();
  const nav = useNavigate();

  type Row = ModuleRow | { key: 'people'; module: string; counts: Record<RoleCol, number> };
  const counts = Object.fromEntries(ROLE_COLS.map((c) => [c.key, db.users.filter((u) => u.active && c.is(u)).length])) as Record<RoleCol, number>;
  const rows: Row[] = [...MATRIX, { key: 'people', module: 'People with this role', counts }];

  const columns: TableColumnsType<Row> = [
    {
      title: 'Module', key: 'module', width: 190,
      render: (_, r) => <span className={r.key === 'people' ? 'muted' : undefined} style={{ fontWeight: 600 }}>{r.module}</span>,
    },
    ...ROLE_COLS.map((c) => ({
      title: <Tooltip title={c.full}><span className="nowrap">{c.short}</span></Tooltip>,
      key: c.key,
      width: 108,
      render: (_: unknown, r: Row) => ('counts' in r
        ? <span style={{ fontVariantNumeric: 'tabular-nums' }}>{r.counts[c.key]}</span>
        : <LevelCell cell={r.cells[c.key]} />),
    })),
  ];

  return (
    <>
      <PageHeader
        title="Roles & access"
        desc="Every person has one of these eight fixed roles. Custom roles are not part of the first release. A role decides which parts of the portal a person can use; scope decides which records they see there."
      />
      <Flex vertical gap={24}>
        <Card title="What each role can do">
          <Flex vertical gap={16}>
            <Table<Row> rowKey="key" size="small" columns={columns} dataSource={rows} pagination={false} scroll={{ x: 'max-content' }} />
            <Flex gap="8px 24px" wrap className="small" aria-label="Legend">
              {(Object.keys(LEVEL) as Level[]).map((l) => (
                <span key={l}><b>{LEVEL[l].label}</b> <span className="muted">- {LEVEL[l].desc}</span></span>
              ))}
              <span className="muted">Underlined entries carry a note: point at them to read it.</span>
            </Flex>
          </Flex>
        </Card>

        <div>
          <h3 className="section-title" style={{ marginBottom: 12 }}>How scope works</h3>
          <Row gutter={[gap, gap]}>
            <Col xs={24} lg={12}>
              <Card title={<Flex gap={10} align="center"><ApartmentOutlined aria-hidden="true" />Partners inherit their organisation's scope</Flex>}
                style={{ height: '100%' }}>
                <Flex vertical gap={12}>
                  <p className="copy" style={{ margin: 0 }}>
                    Retailers, distributors and 3P service centres are set up as organisations. Each organisation holds its brands, service centres,
                    territories, return rights and repair rights once, and every staff login under it inherits them.
                  </p>
                  <p className="copy muted" style={{ margin: 0 }}>Change the organisation and all of its staff follow at once. No partner login carries its own scope.</p>
                  <div><Button onClick={() => nav('/admin/orgs')}>Partner organisations <ArrowRightOutlined /></Button></div>
                </Flex>
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card title={<Flex gap={10} align="center"><TeamOutlined aria-hidden="true" />Internal staff are scoped to service centres</Flex>}
                style={{ height: '100%' }}>
                <Flex vertical gap={12}>
                  <p className="copy" style={{ margin: 0 }}>
                    Technicians and goods-in are assigned to one or more service centres and see only those centres' RMAs and jobs. Super Admins,
                    Department Admins and CX agents work across every centre.
                  </p>
                  <p className="copy muted" style={{ margin: 0 }}>Costs, prices and vendor data are shown only to Super Admins, Department Admins and CX agents.</p>
                  <div><Button onClick={() => nav('/admin/users')}>Internal users <ArrowRightOutlined /></Button></div>
                </Flex>
              </Card>
            </Col>
          </Row>
        </div>
      </Flex>
    </>
  );
}
