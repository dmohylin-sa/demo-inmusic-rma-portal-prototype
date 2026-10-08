import { Drawer, Tabs, Button, Table, Tag, Space } from 'antd';
import { LoginOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/StoreContext.jsx';
import { WBS, PHASE_CLASS, PHASE_LABEL } from '../data/constants.js';
import { G } from '../theme.js';

const STEPS = [
  { user: 'u-ret', to: '/rma/new', title: 'Retailer raises an RMA', text: 'Fill the form. Try the example serial from the scope, (21)B52509267000066 (an MPC Live II built September 2025), use "Scan barcode", or tick "Serial unknown". Upload a proof of purchase. Submit and watch the rules engine auto-approve or queue it.' },
  { user: 'u-cx', to: '/queue', title: 'CX agent works the approval queue', text: 'Open a pending request, check the proof of purchase and the failed checks, hover the serial for the build date, correct data, then approve (RMA number + PDF + email) or decline with a mandatory reason.' },
  { user: 'u-gi', to: '/goods-in', title: 'Goods-in receives the parcel', text: 'Scan (or click) an Awaiting Delivery RMA. It turns Received and Freshdesk is updated. Check serial, condition and accessories - a mismatch alerts CX. Book a location and assign a technician.' },
  { user: 'u-tech', to: '/dashboard', title: 'Technician repairs', text: 'Open the job: DNR and recall banners, start the repair clock, log parts, labour and fault categories, use the manuals tab, then Complete - or switch the work order to Replace / Credit.' },
  { user: 'u-cx', to: '/alerts', title: 'CX handles mismatches and hand-offs', text: 'Goods-in discrepancies and replace / credit hand-offs land here. In the MVP the ERP step is manual; SAP B1 automation is Phase 2.' },
  { user: 'u-ret', to: '/rmas', title: 'Retailer sees the outcome', text: 'My RMAs shows the B2B view only: status, engineer photos, days in the system. Internal notes are never visible here.' },
  { user: 'u-dist', to: '/rma/new', title: 'Distributor tries to raise an RMA', text: 'Blocked by rule: distributors have no RMA rights. Their portal is the product library with compliance and sales documents; embargoed products stay hidden.' },
  { user: 'u-admin', to: '/admin/users', title: 'Super Admin sets everything up', text: 'Users and roles, product database with cost and DNR per territory, embargo dates, service centres and locations, the login audit log.' },
  { user: 'u-mgr', to: '/dashboard', title: 'Phase 2: department admin / manager', text: 'Operations dashboard per service centre, custom exports for 3P invoice checks and the repair-vs-credit margin view - all Phase 2 in the WBS.' },
];

// Cheat sheet from the role-workflow diagram (page 10), MVP view.
const MATRIX = [
  ['Raise an RMA with the form', 'Own account', 'Yes', '-', '-', 'Yes', 'Blocked'],
  ['Upload RMAs in bulk (CSV)', 'Own account', 'Yes', '-', '-', 'Yes', 'Blocked'],
  ['Raise one for an end user (PROFORMA)', '-', 'Yes', '-', '-', 'Yes', '-'],
  ['Approve or decline a pending RMA', '-', 'Yes', '-', '-', 'Yes', '-'],
  ['See RMAs', 'Own account', 'All', 'Own centre', 'Own centre', 'All', '-'],
  ['Correct serial, product, brand', 'At request', 'Yes', 'On receipt', 'If unit differs', 'Yes', '-'],
  ['Re-assign the service centre', '-', 'Yes', '-', '-', 'Yes', '-'],
  ['Set warranty status', '-', 'Yes', '-', 'With evidence', 'Yes', '-'],
  ['Mark Received by scanning', '-', '-', 'Yes', '-', 'Yes', '-'],
  ['Book a location, assign a technician', '-', '-', 'Yes', '-', 'Yes', '-'],
  ['Set repair statuses / Complete', '-', '-', '-', 'Yes', 'Yes', '-'],
  ['Record parts, labour, fault categories', '-', '-', '-', 'Yes', 'Yes', '-'],
  ['Write internal notes (staff only)', '-', 'Yes', 'Yes', 'Yes', 'Yes', '-'],
  ['Message support / public notes', 'Contact Support', 'Yes', '-', '-', 'Yes', '-'],
  ['Product DB: cost and vendor data', '-', 'Limited', '-', '-', 'Yes', '-'],
  ['Compliance documents', '-', 'Yes', '-', 'Yes', 'Yes', 'Yes'],
  ['Marketing / sales material', 'Yes', 'Yes', '-', '-', 'Yes', 'Yes'],
  ['Embargoed products', 'Hidden', 'Yes', '-', 'Tech docs only', 'Yes', 'Hidden'],
  ['Reports and exports', 'Phase 2', '-', '-', '-', 'Phase 2', 'Phase 2'],
];

const SCREEN = {
  access: 'Sign-in screen, role dashboards', superAdmin: 'Users, Roles, Fields', deptAdmin: 'Dept Admin login (Phase 2)', techAccess: 'Technician + 3P technician logins',
  partnerAccess: 'Retailer / distributor views, embargo', cxAccess: 'CX dashboard, queue', goodsInAccess: 'Goods-in station only',
  singleRma: 'New RMA request', bulkRma: 'Bulk upload (CSV)', rules: 'Rules result after submit', proforma: 'PROFORMA contacts',
  docs: 'RMA PDF + label modal', review: 'Approval queue', correction: 'Agent RMA view - edit', history: 'RMA lookup, serial history',
  comms: 'Notes panel on every RMA', receipt: 'Scan & receive', verify: 'Verification step', assign: 'Location & tech step',
  diagnosis: 'Jobs waiting, workspace', serviceData: 'Workspace - service record', outcome: 'Complete / replace / credit',
  productDb: 'Product database', engKb: 'Knowledge tabs + KB page', compliance: 'Compliance tab, embargo, recall', wiki: 'KB page - Wiki (preview)',
  opsDash: 'Operations dashboard', margin: 'Margin analysis', partnerPortal: 'My reports (preview)', export: 'Custom report export',
  sapMaster: 'Integration status cards', sapFinance: 'Hand-off note on Alerts', sapParts: 'Parts tab note', sapEquip: 'Integration status cards',
  refurb: 'Jobs - internal refurb job', estimateLoop: 'Retailer estimate view', b2bLookup: 'My RMAs (retailer)', rulesAdmin: 'Automation rules (read-only)',
  centresSetup: 'Service centres', courier: 'Return label modal',
};

export default function DemoGuide({ open, onClose }) {
  const { state, loginAs } = useStore();
  const nav = useNavigate();
  const go = (userId, to) => { loginAs(userId); nav(to); onClose(); };
  const userName = (id) => state.users.find((u) => u.id === id)?.name;
  const wbsRows = Object.entries(WBS).map(([k, w]) => ({ key: k, ...w, screen: SCREEN[k] }));

  return (
    <Drawer open={open} onClose={onClose} width={Math.min(860, typeof window !== 'undefined' ? window.innerWidth : 860)} title="Demo guide">
      <Tabs
        items={[
          {
            key: 'walk', label: 'Walkthrough',
            children: (
              <div>
                <p style={{ color: G.ink2, marginTop: 0 }}>Follow one RMA across the roles. Each button signs you in as that person and opens the right screen.</p>
                {STEPS.map((s, i) => (
                  <div key={i} className="file-row" style={{ alignItems: 'flex-start' }}>
                    <span style={{ width: 30, height: 30, borderRadius: 9, background: G.gradient, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, flex: 'none' }}>{i + 1}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 800 }}>{s.title}</div>
                      <div className="small" style={{ color: G.ink2, marginTop: 2 }}>{s.text}</div>
                    </div>
                    <Button size="small" type="primary" ghost icon={<LoginOutlined />} onClick={() => go(s.user, s.to)}>{userName(s.user)}</Button>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'matrix', label: 'Who can do what',
            children: (
              <Table size="small" pagination={false} rowKey={(r) => r[0]} scroll={{ x: 760 }}
                dataSource={MATRIX}
                columns={['Action on an RMA', 'Retailer', 'CX agent', 'Goods-in', 'Technician', 'Super Admin', 'Distributor'].map((t, i) => ({
                  title: t, key: t, render: (_, r) => (i === 0 ? <b>{r[0]}</b> : <span style={{ color: r[i] === '-' ? G.muted : r[i] === 'Blocked' || r[i] === 'Hidden' ? G.negPressed : r[i].startsWith('Phase') ? G.ink3 : G.ink, fontWeight: r[i] === 'Yes' ? 700 : 500 }}>{r[i]}</span>),
                }))}
              />
            ),
          },
          {
            key: 'wbs', label: 'WBS coverage',
            children: (
              <div>
                <p style={{ color: G.ink2, marginTop: 0 }}>Every user story on the &quot;WBS &amp; Development Efforts&quot; sheet, and where it appears in this prototype. Scope items with no WBS story are listed at the end.</p>
                <Table size="small" pagination={false} rowKey="key" dataSource={wbsRows} scroll={{ x: 700 }}
                  columns={[
                    { title: 'Epic', dataIndex: 'epic', key: 'e', render: (v) => <span className="small muted" style={{ fontWeight: 700 }}>{v}</span> },
                    { title: 'User story', dataIndex: 'story', key: 's', render: (v) => <b>{v}</b> },
                    { title: 'Phase', dataIndex: 'phase', key: 'p', render: (v) => <span className={`ph ${PHASE_CLASS[v]}`} style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 999 }}>{PHASE_LABEL[v]}</span> },
                    { title: 'Where in the prototype', dataIndex: 'screen', key: 'w', render: (v) => <span className="small">{v}</span> },
                  ]}
                />
                <Space wrap style={{ marginTop: 12 }}>
                  {Object.entries(PHASE_LABEL).map(([k, v]) => <Tag key={k} className={PHASE_CLASS[k]} style={{ border: 'none' }}>{v}</Tag>)}
                </Space>
              </div>
            ),
          },
        ]}
      />
    </Drawer>
  );
}
