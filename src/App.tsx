import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router';
import { Button, Result } from 'antd';
import type { Phase, RoleKey } from './data/types';
import { useStore } from './store/StoreContext';
import { useUi } from './store/UiContext';
import AppShell from './shell/AppShell';
import Login from './pages/Login';
import Coverage from './pages/demo/Coverage';
import { PhasePill } from './components/common';

import RetailerDashboard from './pages/dashboards/RetailerDashboard';
import DistributorDashboard from './pages/dashboards/DistributorDashboard';
import CxDashboard from './pages/dashboards/CxDashboard';
import GoodsInDashboard from './pages/dashboards/GoodsInDashboard';
import DeptDashboard from './pages/dashboards/DeptDashboard';
import AdminDashboard from './pages/dashboards/AdminDashboard';
import NewRma from './pages/rma/NewRma';
import BulkRma from './pages/rma/BulkRma';
import Proforma from './pages/rma/Proforma';
import RmaLookup from './pages/rma/RmaLookup';
import RmaDetail from './pages/rma/RmaDetail';
import ApprovalQueue from './pages/rma/ApprovalQueue';
import Handoffs from './pages/rma/Handoffs';
import GoodsIn from './pages/goodsin/GoodsIn';
import Jobs from './pages/tech/Jobs';
import JobWorkspace from './pages/tech/JobWorkspace';
import Knowledge from './pages/tech/Knowledge';
import ProductList from './pages/products/ProductList';
import ProductDetail from './pages/products/ProductDetail';
import OpsDashboard from './pages/reports/OpsDashboard';
import Margin from './pages/reports/Margin';
import ReportExport from './pages/reports/ReportExport';
import PartnerReports from './pages/reports/PartnerReports';
import Users from './pages/admin/Users';
import Orgs from './pages/admin/Orgs';
import OrgDetail from './pages/admin/OrgDetail';
import Roles from './pages/admin/Roles';
import Centres from './pages/admin/Centres';
import Fields from './pages/admin/Fields';
import SignIns from './pages/admin/SignIns';
import Activity from './pages/admin/Activity';
import Sap from './pages/admin/Sap';

const NOT_GOODSIN: RoleKey[] = ['superadmin', 'deptadmin', 'cx', 'tech', 'retailer', 'distributor'];

/** Role and phase gate. A screen outside the person's role or scope says why and offers the way on (B1, B10). */
function Guard({ roles, phase = 'MVP', when, children }: { roles: RoleKey[]; phase?: Phase; when?: boolean; children: ReactNode }) {
  const { me } = useStore();
  const { inScope, setScope } = useUi();
  const nav = useNavigate();
  if (!me) return <Navigate to="/login" replace />;
  if (!roles.includes(me.role) || when === false) {
    return (
      <Result status="403" title="Not available to your role"
        subTitle="This screen belongs to another role. Your menu on the left lists everything you can open."
        extra={<Button type="primary" onClick={() => nav('/dashboard')}>Back to your dashboard</Button>} />
    );
  }
  if (!inScope(phase)) {
    return (
      <Result status="info" title={<span>This screen is part of Phase 2 <PhasePill phase="Phase 2" /></span>}
        subTitle="The header shows the MVP only. Switch to MVP + Phase 2 to see it."
        extra={<Button type="primary" onClick={() => setScope('p2')}>Show MVP + Phase 2</Button>} />
    );
  }
  return <>{children}</>;
}

function RoleHome() {
  const { me } = useStore();
  switch (me?.role) {
    case 'retailer': return <RetailerDashboard />;
    case 'distributor': return <DistributorDashboard />;
    case 'cx': return <CxDashboard />;
    case 'goodsin': return <GoodsInDashboard />;
    case 'tech': return <Navigate to="/jobs" replace />;
    case 'deptadmin': return <DeptDashboard />;
    case 'superadmin': return <AdminDashboard />;
    default: return <Navigate to="/login" replace />;
  }
}

/** Technicians and goods-in open an RMA on their own working screen. */
function RmaRoute() {
  const { me } = useStore();
  const { id } = useParams();
  if (me?.role === 'tech') return <Navigate to={`/jobs/${id}`} replace />;
  if (me?.role === 'goodsin') return <Navigate to={`/goods-in?rma=${id}`} replace />;
  return <Guard roles={['retailer', 'cx', 'deptadmin', 'superadmin']}><RmaDetail /></Guard>;
}

function Shell() {
  const { me, db } = useStore();
  const loc = useLocation();
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  const org = me.orgId ? db.orgs.find((o) => o.id === me.orgId) : null;
  const canRaise = me.role !== 'retailer' || !!org?.returnRights;
  const compliance = me.role === 'superadmin' || me.dept === 'Compliance';
  return (
    <AppShell>
      <Routes>
        <Route path="/dashboard" element={<RoleHome />} />
        <Route path="/rma/new" element={<Guard roles={['retailer', 'cx', 'superadmin']} when={canRaise}><NewRma /></Guard>} />
        <Route path="/rma/bulk" element={<Guard roles={['retailer', 'cx', 'superadmin']} when={canRaise}><BulkRma /></Guard>} />
        <Route path="/rmas" element={<Guard roles={['retailer', 'cx', 'deptadmin', 'superadmin']}><RmaLookup /></Guard>} />
        <Route path="/rmas/:id" element={<RmaRoute />} />
        <Route path="/queue" element={<Guard roles={['cx', 'superadmin']}><ApprovalQueue /></Guard>} />
        <Route path="/handoffs" element={<Guard roles={['cx', 'superadmin']}><Handoffs /></Guard>} />
        <Route path="/proforma" element={<Guard roles={['cx', 'superadmin']}><Proforma /></Guard>} />
        <Route path="/goods-in" element={<Guard roles={['goodsin', 'superadmin']}><GoodsIn /></Guard>} />
        <Route path="/jobs" element={<Guard roles={['tech', 'superadmin']}><Jobs /></Guard>} />
        <Route path="/jobs/:id" element={<Guard roles={['tech', 'superadmin']}><JobWorkspace /></Guard>} />
        <Route path="/knowledge" element={<Guard roles={['tech', 'superadmin']}><Knowledge /></Guard>} />
        <Route path="/products" element={<Guard roles={NOT_GOODSIN}><ProductList /></Guard>} />
        <Route path="/products/:id" element={<Guard roles={NOT_GOODSIN}><ProductDetail /></Guard>} />
        <Route path="/reports" element={<Guard roles={['deptadmin', 'superadmin']}><OpsDashboard /></Guard>} />
        <Route path="/reports/margin" element={<Guard roles={['cx', 'deptadmin', 'superadmin']}><Margin /></Guard>} />
        <Route path="/reports/export" element={<Guard roles={['deptadmin', 'superadmin']}><ReportExport /></Guard>} />
        <Route path="/partner-reports" element={<Guard roles={['retailer']}><PartnerReports /></Guard>} />
        <Route path="/admin/users" element={<Guard roles={['superadmin']}><Users /></Guard>} />
        <Route path="/admin/orgs" element={<Guard roles={['superadmin', 'deptadmin']}><Orgs /></Guard>} />
        <Route path="/admin/orgs/:id" element={<Guard roles={['superadmin', 'deptadmin']}><OrgDetail /></Guard>} />
        <Route path="/admin/roles" element={<Guard roles={['superadmin']}><Roles /></Guard>} />
        <Route path="/admin/centres" element={<Guard roles={['superadmin']}><Centres /></Guard>} />
        <Route path="/admin/fields" element={<Guard roles={['superadmin']}><Fields /></Guard>} />
        <Route path="/admin/sap" element={<Guard roles={['superadmin']}><Sap /></Guard>} />
        <Route path="/admin/sign-ins" element={<Guard roles={['superadmin']}><SignIns /></Guard>} />
        <Route path="/admin/activity" element={<Guard roles={['superadmin', 'deptadmin']} when={compliance} phase="Phase 2"><Activity /></Guard>} />
        <Route path="/demo/coverage" element={<Coverage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  const { me } = useStore();
  return (
    <Routes>
      <Route path="/login" element={me ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/*" element={<Shell />} />
    </Routes>
  );
}
