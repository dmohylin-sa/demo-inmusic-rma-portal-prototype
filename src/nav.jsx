// Sidebar menu per role. Badges are computed in App.jsx.
import {
  DashboardOutlined, PlusCircleOutlined, CloudUploadOutlined, UnorderedListOutlined, AppstoreOutlined,
  BarChartOutlined, AuditOutlined, InboxOutlined, ScanOutlined, ToolOutlined, ReadOutlined, TeamOutlined,
  SafetyCertificateOutlined, EnvironmentOutlined, BranchesOutlined, FormOutlined, HistoryOutlined,
  ExportOutlined, FundOutlined, UserAddOutlined, AlertOutlined, LockOutlined, SearchOutlined,
} from '@ant-design/icons';

// item: { key: route, label, icon, phase?, badge? ('queue' | 'alerts' | 'jobs' | 'expected'), locked? }
export const NAV = {
  retailer: [
    { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: <DashboardOutlined /> }] },
    { group: 'Returns', items: [
      { key: '/rma/new', label: 'New RMA request', icon: <PlusCircleOutlined /> },
      { key: '/rma/bulk', label: 'Bulk upload (CSV)', icon: <CloudUploadOutlined /> },
      { key: '/rmas', label: 'My RMAs', icon: <UnorderedListOutlined /> },
    ] },
    { group: 'Library', items: [{ key: '/products', label: 'Product library', icon: <AppstoreOutlined /> }] },
    { group: 'Reports', items: [{ key: '/partner-reports', label: 'My reports', icon: <BarChartOutlined />, phase: 'Phase 2' }] },
  ],
  distributor: [
    { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: <DashboardOutlined /> }] },
    { group: 'Library', items: [{ key: '/products', label: 'Product library', icon: <AppstoreOutlined /> }] },
    { group: 'Returns', items: [{ key: '/rma/new', label: 'Request an RMA', icon: <LockOutlined />, locked: true }] },
    { group: 'Reports', items: [{ key: '/partner-reports', label: 'My reports', icon: <BarChartOutlined />, phase: 'Phase 2' }] },
  ],
  cx: [
    { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: <DashboardOutlined /> }] },
    { group: 'RMAs', items: [
      { key: '/queue', label: 'Approval queue', icon: <AuditOutlined />, badge: 'queue' },
      { key: '/rmas', label: 'RMA lookup', icon: <SearchOutlined /> },
      { key: '/rma/new', label: 'Raise RMA for customer', icon: <PlusCircleOutlined /> },
      { key: '/rma/bulk', label: 'Bulk upload (CSV)', icon: <CloudUploadOutlined /> },
      { key: '/proforma', label: 'PROFORMA contacts', icon: <UserAddOutlined /> },
      { key: '/alerts', label: 'Alerts & hand-offs', icon: <AlertOutlined />, badge: 'alerts' },
    ] },
    { group: 'Library', items: [{ key: '/products', label: 'Product database', icon: <AppstoreOutlined /> }] },
  ],
  goodsin: [
    { group: 'Warehouse', items: [
      { key: '/dashboard', label: 'Goods-in overview', icon: <InboxOutlined />, badge: 'expected' },
      { key: '/goods-in', label: 'Scan & receive', icon: <ScanOutlined /> },
    ] },
    { group: 'Not available to this role', items: [{ key: '/products', label: 'Product database', icon: <LockOutlined />, locked: true }] },
  ],
  tech: [
    { group: 'Service', items: [
      { key: '/dashboard', label: 'Jobs waiting', icon: <ToolOutlined />, badge: 'jobs' },
      { key: '/knowledge', label: 'Knowledge base', icon: <ReadOutlined /> },
      { key: '/products', label: 'Product database', icon: <AppstoreOutlined /> },
    ] },
    { group: 'Not available to this role', items: [{ key: '/queue', label: 'Approval queue', icon: <LockOutlined />, locked: true }] },
  ],
  admin: [
    { group: 'Overview', items: [{ key: '/dashboard', label: 'System overview', icon: <DashboardOutlined /> }] },
    { group: 'RMAs', items: [
      { key: '/queue', label: 'Approval queue', icon: <AuditOutlined />, badge: 'queue' },
      { key: '/rmas', label: 'RMA lookup', icon: <SearchOutlined /> },
      { key: '/rma/new', label: 'Raise RMA', icon: <PlusCircleOutlined /> },
      { key: '/alerts', label: 'Alerts & hand-offs', icon: <AlertOutlined />, badge: 'alerts' },
      { key: '/goods-in', label: 'Goods-in station', icon: <ScanOutlined /> },
      { key: '/jobs', label: 'All service jobs', icon: <ToolOutlined /> },
    ] },
    { group: 'Library', items: [
      { key: '/products', label: 'Product database', icon: <AppstoreOutlined /> },
      { key: '/knowledge', label: 'Knowledge base', icon: <ReadOutlined /> },
    ] },
    { group: 'Administration', items: [
      { key: '/admin/users', label: 'Users', icon: <TeamOutlined /> },
      { key: '/admin/roles', label: 'Roles & permissions', icon: <SafetyCertificateOutlined /> },
      { key: '/admin/centres', label: 'Service centres', icon: <EnvironmentOutlined /> },
      { key: '/admin/rules', label: 'Automation rules', icon: <BranchesOutlined /> },
      { key: '/admin/fields', label: 'RMA fields', icon: <FormOutlined /> },
      { key: '/admin/audit', label: 'Login audit log', icon: <HistoryOutlined /> },
    ] },
    { group: 'Reports', items: [{ key: '/reports', label: 'Ops dashboard', icon: <FundOutlined />, phase: 'Phase 2' }] },
  ],
  manager: [
    { group: 'Reports (Phase 2)', items: [
      { key: '/dashboard', label: 'Ops dashboard', icon: <FundOutlined />, phase: 'Phase 2' },
      { key: '/reports/export', label: 'Custom export', icon: <ExportOutlined />, phase: 'Phase 2' },
      { key: '/reports/margin', label: 'Margin analysis', icon: <BarChartOutlined />, phase: 'Phase 2' },
    ] },
    { group: 'Read access', items: [
      { key: '/rmas', label: 'RMA lookup', icon: <SearchOutlined /> },
      { key: '/products', label: 'Product database', icon: <AppstoreOutlined /> },
      { key: '/admin/roles', label: 'Roles & permissions', icon: <SafetyCertificateOutlined /> },
    ] },
  ],
};
