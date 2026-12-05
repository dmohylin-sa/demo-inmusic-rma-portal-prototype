// The app frame: full-height sidebar with the logo (UX8), a header with 4 tools (the scope switch the demo needs,
// the Demo menu, notifications, the account menu; UX9 allows a fourth when there is no other room), the page.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { App, Badge, Button, Layout, Menu, Segmented, Switch, Flex } from 'antd';
import ResponsiveMenu from '../design/base/components/ResponsiveMenu';
import ResponsivePopover from '../design/base/components/ResponsivePopover';
import {
  BellOutlined, CompassOutlined, DownOutlined, LogoutOutlined, MenuOutlined, MoonOutlined, ReloadOutlined, SwapOutlined,
  UserOutlined, NotificationOutlined, TableOutlined, ProfileOutlined,
} from '@ant-design/icons';
import { useDesign } from '../design/base/components/DesignProvider';
import { useStore } from '../store/StoreContext';
import { useUi } from '../store/UiContext';
import { navFor, selectedKey } from './nav';
import { ROLES, TECH_OPEN } from '../data/constants';
import { fmtAgo, initials } from '../lib/format';
import { centresOf, orgOf } from '../store/scope';
import InMusicLogo from '../brand/InMusicLogo';
import PresenterPanel from './PresenterPanel';
import { EmptyState, PhasePill } from '../components/common';
import ErrorBoundary from '../components/ErrorBoundary';

const { Header, Sider, Content } = Layout;

function Logo() {
  return (
    <a className="brand-wordmark" href="#/dashboard" aria-label="inMusic Service Portal - home">
      <InMusicLogo height={20} />
      <span className="brand-sub">Service Portal</span>
    </a>
  );
}

function Notifications() {
  const { me, myNotifications, markRead, markAllRead } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  if (!me) return null;
  const list = myNotifications();
  const unread = list.filter((n) => !n.readBy.includes(me.id));
  const content = (
    <div className="notif-list">
      <Flex justify="space-between" align="center" style={{ marginBottom: 8 }}>
        <b>{unread.length ? `${unread.length} unread` : 'All read'}</b>
        {unread.length ? <Button size="small" type="link" onClick={() => markAllRead(unread.map((n) => n.id))}>Mark all read</Button> : null}
      </Flex>
      {list.length ? list.slice(0, 12).map((n) => (
        <div key={n.id} className={`notif-item${n.readBy.includes(me.id) ? '' : ' is-unread'}`}
          onClick={() => { markRead(n.id); setOpen(false); if (n.rmaId) nav(`/rmas/${n.rmaId}`); }}>
          <div>{n.readBy.includes(me.id) ? null : <Badge status="processing" style={{ marginRight: 6 }} />}{n.title}</div>
          <div className="small muted" style={{ fontWeight: 400 }}>{n.text}</div>
          <div className="small muted" style={{ fontWeight: 400 }}>{fmtAgo(n.at)}</div>
        </div>
      )) : <EmptyState text="Nothing new" />}
    </div>
  );
  return (
    // A popover on larger screens, a bottom sheet on a phone (UX16).
    <ResponsivePopover content={content} title="Notifications" open={open} onOpenChange={setOpen}>
      <Button type="text" shape="circle" aria-label={`Notifications, ${unread.length} unread`}
        icon={<Badge count={unread.length} size="small" offset={[4, -4]}><BellOutlined /></Badge>} />
    </ResponsivePopover>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { db, me, signIn, signOut, resetDemo, rmas } = useStore();
  const { scope, setScope, inScope, presenter, setPresenter } = useUi();
  const { mode, toggleMode } = useDesign();
  const { modal, message } = App.useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [phone, setPhone] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  // A new screen starts at the top, and the phone nav closes.
  useEffect(() => { window.scrollTo(0, 0); setNavOpen(false); }, [loc.pathname]);
  // The open phone nav closes on Esc (UX16).
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  // Key P opens the presenter panel; "/" jumps to the page's search field (B8). Never while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (e.key === 'p' || e.key === 'P') { setPresenter(!presenter); return; }
      if (e.key !== '/') return;
      const icon = document.querySelector('.content-wrap .ant-input-prefix .anticon-search, .content-wrap .ant-input-search');
      const input = icon?.closest('.ant-input-affix-wrapper, .ant-input-search')?.querySelector('input');
      if (!input) return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenter, setPresenter]);

  const groups = useMemo(() => (me ? navFor(me) : []), [me]);
  const selected = me ? selectedKey(groups, loc.pathname, me) : '';

  // The tab title names the page or the record, as the menu and the page heading do (B2).
  const pageLabel = groups.flatMap((g) => g.items).find((i) => i.key === selected)?.label;
  const detailId = loc.pathname.match(/^\/(?:rmas|jobs)\/([^/]+)$/)?.[1];
  const detail = detailId ? db.rmas.find((r) => r.id === detailId) : null;
  useEffect(() => {
    document.title = [detail ? detail.rmaNo || detail.reqNo : pageLabel, 'inMusic Service Portal'].filter(Boolean).join(' · ');
  }, [detail, pageLabel]);

  if (!me) return null;

  const visible = rmas();
  const myCentres = centresOf(db, me);
  const badges: Record<string, number> = {
    queue: db.rmas.filter((r) => r.status === 'PENDING').length,
    alerts: db.rmas.filter((r) => (r.received?.discrepancies.length && !r.received.reviewed) || (r.handoff && !r.handoff.processed)).length,
    jobs: visible.filter((r) => r.techId === me.id && TECH_OPEN.includes(r.status)).length,
    expected: db.rmas.filter((r) => r.status === 'APPROVED' && (myCentres.length === 0 || myCentres.includes(r.serviceCentreId))).length,
  };
  const items = groups.map((g) => ({
    type: 'group' as const,
    key: g.group,
    label: g.group,
    children: g.items.filter((it) => !it.phase || inScope(it.phase)).map((it) => ({
      key: it.key,
      icon: it.icon,
      label: (
        <span className="nav-item">
          <span className="nav-label">{it.label}</span>
          {it.badge && badges[it.badge] ? <Badge count={badges[it.badge]} size="small" /> : null}
          {it.phase ? <PhasePill phase={it.phase} /> : null}
        </span>
      ),
    })),
  })).filter((g) => g.children.length);

  const demoUsers = db.users.filter((u) => u.demo);
  const switchTo = (id: string) => {
    setDemoOpen(false);
    signIn(id);
    nav('/dashboard');
    message.success(`Signed in as ${db.users.find((u) => u.id === id)?.name}`);
  };
  const org = orgOf(db, me);
  const menuSwitch = (label: string, on: boolean) => (
    <span className="menu-switch">{label}<Switch size="small" checked={on} tabIndex={-1} style={{ pointerEvents: 'none' }} /></span>
  );

  // Header budget (UX9): scope switch, Demo, notifications, account. On a phone the scope switch moves into the Demo menu.
  const demoMenu = {
    items: [
      { key: 'role', icon: <SwapOutlined />, label: 'Switch role', children: demoUsers.map((u) => ({
        key: u.id,
        label: <div style={{ lineHeight: 1.25, padding: '2px 0' }}><b>{ROLES[u.role].label}{u.dept ? ` - ${u.dept}` : ''}{u.orgId && u.role === 'tech' ? ' (3P)' : ''}</b><div className="small muted">{u.name}</div></div>,
      })) },
      ...(phone ? [{ key: 'scope', icon: <ProfileOutlined />, label: menuSwitch('Show Phase 2', scope === 'p2') }] : []),
      { key: 'presenter', icon: <NotificationOutlined />, label: 'Presenter notes (P)' },
      { key: 'coverage', icon: <TableOutlined />, label: 'WBS coverage' },
      { type: 'divider' as const },
      { key: 'reset', icon: <ReloadOutlined />, label: 'Reset demo data' },
    ],
    onClick: ({ key, keyPath }: { key: string; keyPath: string[] }) => {
      if (keyPath[keyPath.length - 1] === 'role') { switchTo(key); return; }
      setDemoOpen(false);
      if (key === 'scope') setScope(scope === 'p2' ? 'mvp' : 'p2');
      if (key === 'presenter') setPresenter(true);
      if (key === 'coverage') nav('/demo/coverage');
      if (key === 'reset') {
        modal.confirm({
          title: 'Reset the demo data?',
          content: 'Every RMA, note and change made in this browser goes back to the sample data. This cannot be undone.',
          okText: 'Reset demo data',
          okButtonProps: { danger: true },
          onOk: () => { resetDemo(); message.success('Demo data reset to the sample data'); },
        });
      }
    },
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="light" width={264} className="app-sider" breakpoint="lg" collapsedWidth={0} trigger={null}
        collapsed={phone && !navOpen} onBreakpoint={(below) => { setPhone(below); setNavOpen(false); }}>
        {phone ? null : <div className="sider-brand"><Logo /></div>}
        <Menu mode="inline" selectedKeys={[selected]} items={items} onClick={({ key }) => { nav(key); setNavOpen(false); }} />
      </Sider>
      {phone && navOpen ? <div className="nav-scrim" aria-hidden="true" onClick={() => setNavOpen(false)} /> : null}
      <Layout>
        <Header className="app-header">
          {phone ? (
            <>
              <Button type="text" icon={<MenuOutlined />} aria-label="Menu" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)} />
              <Logo />
            </>
          ) : null}
          <span className="spacer" />
          <div className="header-tools">
            {!phone ? (
              <Segmented<'mvp' | 'p2'> value={scope} onChange={(v) => { setScope(v); message.info(v === 'p2' ? 'Showing the MVP plus Phase 2; Future items appear as marked previews' : 'Showing the MVP only'); }}
                options={[{ value: 'mvp', label: 'MVP' }, { value: 'p2', label: 'MVP + Phase 2' }]} aria-label="Delivery scope shown" />
            ) : null}
            <ResponsiveMenu menu={demoMenu} title="Demo tools" open={demoOpen} onOpenChange={setDemoOpen}>
              <Button icon={<CompassOutlined />} aria-label="Demo tools"><span className="hide-sm">Demo</span> <DownOutlined className="hide-sm" style={{ fontSize: 10 }} /></Button>
            </ResponsiveMenu>
            <Notifications />
            <ResponsiveMenu title="Account" menu={{
              items: [
                { key: 'who', disabled: true, icon: <UserOutlined />, label: <div style={{ lineHeight: 1.3, color: 'var(--ant-color-text)' }}><b>{me.name}</b><div className="small muted">{me.email}</div><div className="small">{ROLES[me.role].label}{me.dept ? ` - ${me.dept}` : ''}{org ? ` · ${org.name}` : ''}</div><div className="small muted">{me.auth === 'sso' ? 'Signed in with company SSO' : 'Signed in with password and 2FA'}</div></div> },
                { type: 'divider' },
                { key: 'theme', icon: <MoonOutlined />, label: menuSwitch('Dark mode', mode === 'dark') },
                { type: 'divider' },
                { key: 'out', icon: <LogoutOutlined />, label: 'Sign out', danger: true },
              ],
              onClick: ({ key }) => {
                if (key === 'theme') toggleMode();
                if (key === 'out') { signOut(); nav('/login'); }
              },
            }}>
              <button type="button" className="avatar-initials avatar-button" aria-label={`Account menu for ${me.name}`}>{initials(me.name)}</button>
            </ResponsiveMenu>
          </div>
        </Header>
        <Content>
          <div className="content-wrap"><ErrorBoundary resetKey={loc.pathname}>{children}</ErrorBoundary></div>
        </Content>
      </Layout>
      <PresenterPanel open={presenter} onClose={() => setPresenter(false)} />
    </Layout>
  );
}
