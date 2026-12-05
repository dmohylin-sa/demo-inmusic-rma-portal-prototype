import { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { Layout, Menu, Badge, Button, Dropdown, Popover, Switch, Empty, App as AntdApp, Tag } from 'antd';
import {
  BellOutlined, SwapOutlined, LogoutOutlined, ReloadOutlined, CompassOutlined, UserOutlined, DownOutlined,
  TagsOutlined, MoonOutlined, MenuOutlined,
} from '@ant-design/icons';
import { useStore } from './store/StoreContext.jsx';
import { useUi } from './components/UiContext.jsx';
import { NAV } from './nav.jsx';
import { ROLES, S } from './data/constants.js';
import { fmtAgo, initials } from './lib/format.js';
import { G } from './theme.js';
import { useDesign } from './design/base/components/DesignProvider';
import Login from './pages/Login.jsx';
import Forbidden from './pages/Forbidden.jsx';
import DemoGuide from './pages/DemoGuide.jsx';

import RetailerDashboard from './pages/dashboards/RetailerDashboard.jsx';
import DistributorDashboard from './pages/dashboards/DistributorDashboard.jsx';
import CxDashboard from './pages/dashboards/CxDashboard.jsx';
import GoodsInDashboard from './pages/dashboards/GoodsInDashboard.jsx';
import AdminDashboard from './pages/dashboards/AdminDashboard.jsx';
import NewRma from './pages/rma/NewRma.jsx';
import BulkRma from './pages/rma/BulkRma.jsx';
import RmaLookup from './pages/rma/RmaLookup.jsx';
import RmaDetail from './pages/rma/RmaDetail.jsx';
import ApprovalQueue from './pages/rma/ApprovalQueue.jsx';
import Proforma from './pages/rma/Proforma.jsx';
import Alerts from './pages/rma/Alerts.jsx';
import GoodsInStation from './pages/goodsin/GoodsInStation.jsx';
import Jobs from './pages/tech/Jobs.jsx';
import TechWorkspace from './pages/tech/TechWorkspace.jsx';
import Knowledge from './pages/tech/Knowledge.jsx';
import ProductList from './pages/products/ProductList.jsx';
import ProductDetail from './pages/products/ProductDetail.jsx';
import Users from './pages/admin/Users.jsx';
import Roles from './pages/admin/Roles.jsx';
import Centres from './pages/admin/Centres.jsx';
import Rules from './pages/admin/Rules.jsx';
import Fields from './pages/admin/Fields.jsx';
import Audit from './pages/admin/Audit.jsx';
import OpsDashboard from './pages/reports/OpsDashboard.jsx';
import ReportExport from './pages/reports/ReportExport.jsx';
import Margin from './pages/reports/Margin.jsx';
import PartnerReports from './pages/reports/PartnerReports.jsx';

const { Header, Sider, Content } = Layout;

function Guard({ roles, children }) {
  const { me } = useStore();
  const loc = useLocation();
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (roles && !roles.includes(me.role)) return <Forbidden path={loc.pathname} />;
  return children;
}

function Dashboard() {
  const { me } = useStore();
  switch (me?.role) {
    case 'retailer': return <RetailerDashboard />;
    case 'distributor': return <DistributorDashboard />;
    case 'cx': return <CxDashboard />;
    case 'goodsin': return <GoodsInDashboard />;
    case 'tech': return <Jobs />;
    case 'admin': return <AdminDashboard />;
    case 'manager': return <OpsDashboard />;
    default: return <Navigate to="/login" replace />;
  }
}

function NotificationsBell() {
  const { me, myNotifications, markRead, markAllRead } = useStore();
  const nav = useNavigate();
  const list = myNotifications();
  const unread = list.filter((n) => !n.readBy.includes(me.id)).length;
  const content = (
    <div className="notif-list">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <b>Notifications</b>
        {unread ? <Button size="small" type="link" onClick={markAllRead}>Mark all read</Button> : null}
      </div>
      {list.length ? list.slice(0, 12).map((n) => {
        const isUnread = !n.readBy.includes(me.id);
        return (
          <div key={n.id} onClick={() => { markRead(n.id); if (n.rmaId) nav(`/rmas/${n.rmaId}`); }}
            className={`notif-item${isUnread ? ' is-unread' : ''}${n.rmaId ? ' is-link' : ''}`}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{isUnread ? <Badge status="processing" style={{ marginRight: 6 }} /> : null}{n.title}</div>
            <div className="small" style={{ color: G.ink2 }}>{n.text}</div>
            <div className="muted small">{fmtAgo(n.at)}</div>
          </div>
        );
      }) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing new" />}
    </div>
  );
  return (
    <Popover content={content} trigger="click" placement="bottomRight">
      <Badge count={unread} size="small" offset={[-4, 4]}>
        <Button type="text" shape="circle" icon={<BellOutlined />} aria-label="Notifications" />
      </Badge>
    </Popover>
  );
}

function Shell() {
  const { me, state, loginAs, logout, resetDemo, visibleRmas, rmaById } = useStore();
  const { showWbs, setShowWbs } = useUi();
  const { modal, message } = AntdApp.useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const { brand, mode, toggleMode } = useDesign();
  const [guide, setGuide] = useState(false);
  const [below, setBelow] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // The two role menus (Demo menu, ribbon) are controlled, so they close when the person changes.
  const [demoOpen, setDemoOpen] = useState(false);
  const [ribbonOpen, setRibbonOpen] = useState(false);

  // New screen or new person: start at the top of the page.
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname, me.id]);

  const badges = useMemo(() => {
    const rmas = state.rmas;
    return {
      queue: rmas.filter((r) => r.status === S.PENDING).length,
      alerts: state.notifications.filter((n) => (n.kind === 'mismatch' || n.kind === 'handoff') && !n.readBy.includes(me.id)).length
,
      jobs: visibleRmas().filter((r) => r.techId === me.id && [S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO].includes(r.status)).length,
      expected: visibleRmas().filter((r) => r.status === S.APPROVED).length,
    };
  }, [state, me, visibleRmas]);

  const groups = NAV[me.role] || [];
  const items = groups.map((g) => ({
    type: 'group',
    label: g.group,
    key: g.group,
    children: g.items.map((it) => ({
      key: it.key,
      icon: it.icon,
      label: (
        <span className="nav-item">
          <span className={`nav-label${it.locked ? ' is-locked' : ''}`}>{it.label}</span>
          {it.badge && badges[it.badge] ? <Badge className="nav-count" count={badges[it.badge]} size="small" /> : null}
          {it.phase ? <span className="ph ph-p2 nav-phase">P2</span> : null}
        </span>
      ),
    })),
  }));
  const selected = (() => {
    const all = groups.flatMap((g) => g.items.map((i) => i.key));
    const exact = all.find((k) => k === loc.pathname);
    if (exact) return exact;
    if (loc.pathname.startsWith('/rmas/')) return me.role === 'retailer' || me.role === 'cx' || me.role === 'admin' || me.role === 'manager' ? '/rmas' : '/dashboard';
    if (loc.pathname.startsWith('/jobs/')) return me.role === 'tech' ? '/dashboard' : '/jobs';
    if (loc.pathname.startsWith('/products/')) return '/products';
    return all.find((k) => k !== '/dashboard' && loc.pathname.startsWith(k)) || '/dashboard';
  })();

  // The tab title names the page, as the menu and the page heading do (ux-behaviour B2).
  const pageLabel = groups.flatMap((g) => g.items).find((i) => i.key === selected)?.label;
  const detailId = loc.pathname.match(/^\/(?:rmas|jobs)\/([^/]+)$/)?.[1];
  const detail = detailId ? rmaById(detailId) : null;
  const docTitle = [detail ? detail.rmaNo || detail.reqNo : pageLabel, brand.name].filter((x) => typeof x === 'string' && x).join(' · ');
  useEffect(() => { document.title = docTitle; }, [docTitle]);

  // "/" jumps to the page's search field, as in most web apps (ux-behaviour B8). The field stays visible and clickable.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const icon = document.querySelector('.content-wrap .ant-input-prefix .anticon-search, .content-wrap .ant-input-search');
      const input = icon?.closest('.ant-input-affix-wrapper, .ant-input-search')?.querySelector('input');
      if (!input) return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const demoUsers = state.users.filter((u) => u.demo);
  const switchItems = demoUsers.map((u) => ({
    key: u.id,
    label: (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 280, padding: '2px 0' }}>
        <span className="avatar-initials avatar-sm">{initials(u.name)}</span>
        <div style={{ lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700 }}>{ROLES[u.role].label}{u.thirdParty ? ' (3P)' : ''}{ROLES[u.role].phase === 'Phase 2' ? ' - Phase 2' : ''}</div>
          <div className="muted small">{u.name}</div>
        </div>
      </div>
    ),
  }));

  const switchRole = (id) => {
    setDemoOpen(false);
    setRibbonOpen(false);
    loginAs(id);
    nav('/dashboard');
    message.success(`Signed in as ${state.users.find((u) => u.id === id)?.name}`);
  };
  const resetData = () => modal.confirm({
    title: 'Reset demo data?',
    content: 'All RMAs, notes and changes made in this browser go back to the sample data.',
    okText: 'Reset',
    onOk: () => { resetDemo(); message.success('Demo data reset'); },
  });
  // A switch shown inside a menu row: the row's click toggles it, so the switch itself takes no clicks.
  const menuSwitch = (label, on) => (
    <span className="menu-switch">{label}<Switch size="small" checked={on} tabIndex={-1} style={{ pointerEvents: 'none' }} /></span>
  );

  // Header budget (references/ux-layout.md UX9): 3 controls - the Demo menu, notifications and the account menu.
  const demoMenu = {
    items: [
      { key: 'guide', icon: <CompassOutlined />, label: 'Demo guide' },
      { key: 'role', icon: <SwapOutlined />, label: 'Switch role', children: switchItems },
      { key: 'wbs', icon: <TagsOutlined />, label: menuSwitch('WBS notes on screens', showWbs) },
      { type: 'divider' },
      { key: 'reset', icon: <ReloadOutlined />, label: 'Reset demo data' },
    ],
    onClick: ({ key, keyPath }) => {
      if (keyPath[keyPath.length - 1] === 'role') switchRole(key);
      else if (key === 'guide') setGuide(true);
      else if (key === 'wbs') setShowWbs(!showWbs);
      else if (key === 'reset') resetData();
    },
  };

  const menu = (
    <Menu mode="inline" items={items} selectedKeys={[selected]} onClick={({ key }) => { nav(key); if (below) setCollapsed(true); }} />
  );

  const account = me.accountId ? state.accounts.find((a) => a.id === me.accountId) : null;
  const centre = me.centreId ? state.centres.find((c) => c.id === me.centreId) : null;

  // The logo: the top row of the full-height sider; on a phone it moves into the header (references/ux-layout.md UX8).
  const logo = (
    <a className="brand" href="#/dashboard">
      <span className="brand-mark">{brand.mark}</span>
      <span className="brand-text">
        <span className="brand-name">{brand.name}</span>
        <span className="brand-sub">RMA &amp; Support · Prototype</span>
      </span>
    </a>
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        theme="light"
        width={288}
        className="app-sider"
        breakpoint="lg"
        collapsedWidth={0}
        trigger={null}
        collapsed={collapsed}
        onCollapse={setCollapsed}
        onBreakpoint={(broken) => { setBelow(broken); setCollapsed(broken); }}
      >
        {below ? null : <div className="sider-brand">{logo}</div>}
        {menu}
      </Sider>
      <Layout>
        <Header className="app-header">
          {/* Phone: the sider opens from this button; antd's own tab is off (trigger={null}), it floats over the page. */}
          {below ? (
            <>
              <Button type="text" icon={<MenuOutlined />} aria-label="Menu" aria-expanded={!collapsed} onClick={() => setCollapsed((c) => !c)} />
              {logo}
            </>
          ) : null}
          <span className="spacer" />
          <div className="header-tools">
            <Dropdown menu={demoMenu} trigger={['click']} open={demoOpen} onOpenChange={setDemoOpen}>
              <Button icon={<CompassOutlined />} aria-label="Demo tools">
                <span className="hide-sm">Demo</span> <DownOutlined className="hide-sm" style={{ fontSize: 10 }} />
              </Button>
            </Dropdown>
            <NotificationsBell />
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  { key: 'who', disabled: true, label: <div style={{ lineHeight: 1.3, color: G.ink }}><b>{me.name}</b><div className="small muted">{me.email}</div><div className="small">{ROLES[me.role].label}</div></div>, icon: <UserOutlined /> },
                  { type: 'divider' },
                  { key: 'theme', icon: <MoonOutlined />, label: menuSwitch('Dark mode', mode === 'dark') },
                  { type: 'divider' },
                  { key: 'out', icon: <LogoutOutlined />, label: 'Sign out', danger: true },
                ],
                onClick: ({ key }) => {
                  if (key === 'out') { logout(); nav('/login'); }
                  if (key === 'theme') toggleMode();
                },
              }}
            >
              <button type="button" className="avatar-initials avatar-button" aria-label={`Account menu for ${me.name}`}>{initials(me.name)}</button>
            </Dropdown>
          </div>
        </Header>
        <Content>
          <div className="content-wrap">
            <div className="demo-ribbon">
              <Tag className="demo-pill">Demo</Tag>
              <span><b>Signed in as {ROLES[me.role].label}{me.thirdParty ? ' (3P service centre)' : ''}</b> · {me.name}{account ? ` · ${account.name}` : ''}{centre ? ` · ${centre.name}` : ''}</span>
              <Dropdown menu={{ items: switchItems, onClick: ({ key }) => switchRole(key) }} trigger={['click']} open={ribbonOpen} onOpenChange={setRibbonOpen}>
                <Button type="link" size="small" icon={<SwapOutlined />} className="demo-ribbon-switch">Switch role</Button>
              </Dropdown>
              <span className="demo-ribbon-note">Concept prototype by Geniusee · all data is fictional sample data</span>
            </div>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/rma/new" element={<Guard roles={['retailer', 'cx', 'admin']}><NewRma /></Guard>} />
              <Route path="/rma/bulk" element={<Guard roles={['retailer', 'cx', 'admin']}><BulkRma /></Guard>} />
              <Route path="/rmas" element={<Guard roles={['retailer', 'cx', 'admin', 'manager']}><RmaLookup /></Guard>} />
              <Route path="/rmas/:id" element={<Guard roles={['retailer', 'cx', 'admin', 'manager', 'tech', 'goodsin']}><RmaDetailRoute /></Guard>} />
              <Route path="/queue" element={<Guard roles={['cx', 'admin']}><ApprovalQueue /></Guard>} />
              <Route path="/proforma" element={<Guard roles={['cx', 'admin']}><Proforma /></Guard>} />
              <Route path="/alerts" element={<Guard roles={['cx', 'admin']}><Alerts /></Guard>} />
              <Route path="/goods-in" element={<Guard roles={['goodsin', 'admin']}><GoodsInStation /></Guard>} />
              <Route path="/jobs" element={<Guard roles={['tech', 'admin']}><Jobs /></Guard>} />
              <Route path="/jobs/:id" element={<Guard roles={['tech', 'admin']}><TechWorkspace /></Guard>} />
              <Route path="/knowledge" element={<Guard roles={['tech', 'admin']}><Knowledge /></Guard>} />
              <Route path="/products" element={<Guard roles={['retailer', 'distributor', 'cx', 'tech', 'admin', 'manager']}><ProductList /></Guard>} />
              <Route path="/products/:id" element={<Guard roles={['retailer', 'distributor', 'cx', 'tech', 'admin', 'manager']}><ProductDetail /></Guard>} />
              <Route path="/admin/users" element={<Guard roles={['admin']}><Users /></Guard>} />
              <Route path="/admin/roles" element={<Guard roles={['admin', 'manager']}><Roles /></Guard>} />
              <Route path="/admin/centres" element={<Guard roles={['admin']}><Centres /></Guard>} />
              <Route path="/admin/rules" element={<Guard roles={['admin']}><Rules /></Guard>} />
              <Route path="/admin/fields" element={<Guard roles={['admin']}><Fields /></Guard>} />
              <Route path="/admin/audit" element={<Guard roles={['admin']}><Audit /></Guard>} />
              <Route path="/reports" element={<Guard roles={['manager', 'admin']}><OpsDashboard /></Guard>} />
              <Route path="/reports/export" element={<Guard roles={['manager', 'admin']}><ReportExport /></Guard>} />
              <Route path="/reports/margin" element={<Guard roles={['manager', 'admin']}><Margin /></Guard>} />
              <Route path="/partner-reports" element={<Guard roles={['retailer', 'distributor']}><PartnerReports /></Guard>} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </div>
        </Content>
      </Layout>
      <DemoGuide open={guide} onClose={() => setGuide(false)} />
    </Layout>
  );
}

/** /rmas/:id - technicians and goods-in are sent to their own working screens. */
function RmaDetailRoute() {
  const { me } = useStore();
  const { id } = useParams();
  if (me.role === 'tech') return <Navigate to={`/jobs/${id}`} replace />;
  if (me.role === 'goodsin') return <Navigate to={`/goods-in?rma=${id}`} replace />;
  return <RmaDetail />;
}

export default function App() {
  const { me } = useStore();
  return (
    <Routes>
      <Route path="/login" element={me ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/*" element={me ? <Shell /> : <Navigate to="/login" replace />} />
    </Routes>
  );
}

