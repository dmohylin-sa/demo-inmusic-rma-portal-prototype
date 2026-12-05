// The sidebar per role. Routes live here only (UX7). Phase 2 items appear with the header switch on.
import type { ReactNode } from 'react';
import {
  DashboardOutlined, PlusCircleOutlined, CloudUploadOutlined, UnorderedListOutlined, AppstoreOutlined, BarChartOutlined,
  AuditOutlined, AlertOutlined, ContactsOutlined, ScanOutlined, ToolOutlined, ReadOutlined, DollarOutlined, ExportOutlined,
  TeamOutlined, ApartmentOutlined, SafetyOutlined, EnvironmentOutlined, FormOutlined, LoginOutlined, HistoryOutlined, DatabaseOutlined,
} from '@ant-design/icons';
import type { Phase, User } from '../data/types';

export interface NavItem { key: string; label: string; icon: ReactNode; phase?: Phase; badge?: 'queue' | 'alerts' | 'jobs' | 'expected' }
export interface NavGroup { group: string; items: NavItem[] }

const I = {
  dash: <DashboardOutlined />, newRma: <PlusCircleOutlined />, bulk: <CloudUploadOutlined />, list: <UnorderedListOutlined />,
  products: <AppstoreOutlined />, reports: <BarChartOutlined />, queue: <AuditOutlined />, alerts: <AlertOutlined />, proforma: <ContactsOutlined />,
  scan: <ScanOutlined />, jobs: <ToolOutlined />, kb: <ReadOutlined />, margin: <DollarOutlined />, export: <ExportOutlined />,
  users: <TeamOutlined />, orgs: <ApartmentOutlined />, roles: <SafetyOutlined />, centres: <EnvironmentOutlined />, fields: <FormOutlined />,
  signins: <LoginOutlined />, activity: <HistoryOutlined />, sap: <DatabaseOutlined />,
};

export function navFor(u: User): NavGroup[] {
  switch (u.role) {
    case 'retailer':
      return [
        { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: I.dash }] },
        { group: 'Returns', items: [
          { key: '/rma/new', label: 'New RMA request', icon: I.newRma },
          { key: '/rma/bulk', label: 'Bulk upload (CSV)', icon: I.bulk },
          { key: '/rmas', label: 'My RMAs', icon: I.list },
        ] },
        { group: 'Library', items: [{ key: '/products', label: 'Product library', icon: I.products }] },
        { group: 'Reports', items: [{ key: '/partner-reports', label: 'My reports', icon: I.reports }] },
      ];
    case 'distributor':
      return [
        { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: I.dash }] },
        { group: 'Library', items: [{ key: '/products', label: 'Product library', icon: I.products }] },
      ];
    case 'cx':
      return [
        { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: I.dash }] },
        { group: 'RMAs', items: [
          { key: '/queue', label: 'Approval queue', icon: I.queue, badge: 'queue' },
          { key: '/handoffs', label: 'Alerts & hand-offs', icon: I.alerts, badge: 'alerts' },
          { key: '/rmas', label: 'RMA lookup', icon: I.list },
          { key: '/rma/new', label: 'Raise an RMA', icon: I.newRma },
          { key: '/rma/bulk', label: 'Bulk upload (CSV)', icon: I.bulk },
          { key: '/proforma', label: 'PROFORMA contacts', icon: I.proforma },
        ] },
        { group: 'Library', items: [{ key: '/products', label: 'Product database', icon: I.products }] },
        { group: 'Reports', items: [{ key: '/reports/margin', label: 'Repair or credit', icon: I.margin }] },
      ];
    case 'goodsin':
      return [
        { group: 'Warehouse', items: [
          { key: '/goods-in', label: 'Scan & receive', icon: I.scan },
          { key: '/dashboard', label: 'Expected & received', icon: I.dash, badge: 'expected' },
        ] },
      ];
    case 'tech':
      return [
        { group: 'Service', items: [
          { key: '/jobs', label: 'Jobs waiting', icon: I.jobs, badge: 'jobs' },
          { key: '/knowledge', label: 'Engineering library', icon: I.kb },
          { key: '/products', label: 'Product database', icon: I.products },
        ] },
      ];
    case 'deptadmin':
      if (u.dept === 'Compliance' || u.dept === 'Product') {
        return [
          { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: I.dash }] },
          { group: 'Products', items: [{ key: '/products', label: 'Product database', icon: I.products }] },
          { group: 'Records', items: [
            { key: '/reports/export', label: 'Report export', icon: I.export },
            // The activity log is for the Compliance Admin and the Super Admin only (row 76).
            ...(u.dept === 'Compliance' ? [{ key: '/admin/activity', label: 'Activity log', icon: I.activity, phase: 'Phase 2' as const }] : []),
          ] },
          { group: 'Partners', items: [{ key: '/admin/orgs', label: 'Partner organisations', icon: I.orgs }] },
        ];
      }
      return [
        { group: 'Overview', items: [{ key: '/dashboard', label: 'Department dashboard', icon: I.dash }] },
        { group: 'Reports', items: [
          { key: '/reports', label: 'Operations', icon: I.reports },
          { key: '/reports/margin', label: 'Repair or credit', icon: I.margin },
          { key: '/reports/export', label: 'Report export', icon: I.export },
        ] },
        { group: 'Records', items: [
          { key: '/rmas', label: 'RMA lookup', icon: I.list },
          { key: '/products', label: 'Product database', icon: I.products },
        ] },
        { group: 'Partners', items: [{ key: '/admin/orgs', label: 'Partner organisations', icon: I.orgs }] },
      ];
    case 'superadmin':
    default:
      return [
        { group: 'Overview', items: [{ key: '/dashboard', label: 'Dashboard', icon: I.dash }] },
        { group: 'RMAs', items: [
          { key: '/queue', label: 'Approval queue', icon: I.queue, badge: 'queue' },
          { key: '/handoffs', label: 'Alerts & hand-offs', icon: I.alerts, badge: 'alerts' },
          { key: '/rmas', label: 'RMA lookup', icon: I.list },
        ] },
        { group: 'Products', items: [
          { key: '/products', label: 'Product database', icon: I.products },
          { key: '/knowledge', label: 'Engineering library', icon: I.kb },
        ] },
        { group: 'Reports', items: [
          { key: '/reports', label: 'Operations', icon: I.reports },
          { key: '/reports/margin', label: 'Repair or credit', icon: I.margin },
          { key: '/reports/export', label: 'Report export', icon: I.export },
        ] },
        { group: 'Administration', items: [
          { key: '/admin/users', label: 'Internal users', icon: I.users },
          { key: '/admin/orgs', label: 'Partner organisations', icon: I.orgs },
          { key: '/admin/roles', label: 'Roles & access', icon: I.roles },
          { key: '/admin/centres', label: 'Service centres', icon: I.centres },
          { key: '/admin/fields', label: 'RMA fields', icon: I.fields },
          { key: '/admin/sap', label: 'SAP data', icon: I.sap },
          { key: '/admin/sign-ins', label: 'Sign-in log', icon: I.signins },
          { key: '/admin/activity', label: 'Activity log', icon: I.activity, phase: 'Phase 2' },
        ] },
      ];
  }
}

/** Which nav key to highlight for a path (detail pages light up their list). */
export function selectedKey(groups: NavGroup[], path: string, u: User): string {
  const all = groups.flatMap((g) => g.items.map((i) => i.key));
  if (all.includes(path)) return path;
  if (path.startsWith('/rmas/')) return all.includes('/rmas') ? '/rmas' : all.includes('/queue') ? '/queue' : '/dashboard';
  if (path.startsWith('/jobs/')) return '/jobs';
  if (path.startsWith('/products/')) return '/products';
  if (path.startsWith('/admin/orgs/')) return '/admin/orgs';
  return all.filter((k) => k !== '/dashboard').find((k) => path.startsWith(k)) || (u.role === 'tech' ? '/jobs' : '/dashboard');
}
