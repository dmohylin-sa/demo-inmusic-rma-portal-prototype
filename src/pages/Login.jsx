import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Form, Input, Button, Row, Col, Alert, Modal, App as AntdApp, Divider } from 'antd';
import {
  ShopOutlined, GlobalOutlined, CustomerServiceOutlined, InboxOutlined, ToolOutlined, ApiOutlined,
  CrownOutlined, FundOutlined, LockOutlined, MailOutlined, ArrowRightOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { useStore } from '../store/StoreContext.jsx';
import { WbsOnly } from '../components/common.jsx';
import { DEMO_PASSWORD } from '../data/seed.js';
import { ROLES } from '../data/constants.js';
import { G } from '../theme.js';
import { useDesign } from '../design/base/components/DesignProvider';

const ROLE_META = {
  'u-ret': { icon: <ShopOutlined />, does: 'Raises RMAs (form or CSV), tracks own returns, messages support, downloads marketing material.' },
  'u-dist': { icon: <GlobalOutlined />, does: 'Product library only: compliance, service and sales documents. RMA requests are blocked.' },
  'u-cx': { icon: <CustomerServiceOutlined />, does: 'Works the approval queue, corrects data, raises RMAs for customers and PROFORMA contacts, Freshdesk notes.' },
  'u-gi': { icon: <InboxOutlined />, does: 'Scans parcels in, checks the unit against the request, books a location, assigns a technician.' },
  'u-tech': { icon: <ToolOutlined />, does: 'Jobs waiting, repair clock, parts and fault logging, isolation, estimates, complete or replace / credit.' },
  'u-tech3p': { icon: <ApiOutlined />, does: 'Same technician role at a 3P service centre - sees only the jobs routed to its own centre.' },
  'u-admin': { icon: <CrownOutlined />, does: 'Users and roles, product database with costs, service centres, rules, fields, audit log. Sees everything.' },
  'u-mgr': { icon: <FundOutlined />, does: 'Phase 2 role: operations dashboard per service centre, custom exports, repair-vs-credit margin view.' },
};

export default function Login() {
  const { state, login, resetDemo } = useStore();
  const { message, modal } = AntdApp.useApp();
  const nav = useNavigate();
  const [form] = Form.useForm();
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState(null);
  const [forgot, setForgot] = useState(false);
  const demoUsers = state.users.filter((u) => u.demo);
  const { gap, brand } = useDesign();

  const pick = (u) => {
    setPicked(u.id);
    setError(null);
    form.setFieldsValue({ email: u.email, password: DEMO_PASSWORD });
  };
  const submit = ({ email, password }) => {
    const res = login(email, password);
    if (!res.ok) { setError(res.error); return; }
    message.success(`Welcome, ${res.user.name}`);
    nav('/dashboard');
  };

  return (
    <div className="login-bg">
      <div className="hero login-hero">
        <div className="login-brand">
          <span className="login-mark">{brand.mark}</span>
          <div>
            <div className="login-brand-name">{brand.name}</div>
            <div className="login-brand-sub">RMA &amp; Support · Concept prototype</div>
          </div>
        </div>
        <div>
          <span className="eyebrow">Clickable prototype · built from the WBS</span>
          <h1>One portal for every return, repair and product document</h1>
          <p className="sub" style={{ margin: 0 }}>
            Pick a role on the right to sign in and see what that person can see and do. Every role shares the same
            data, so an RMA you raise as a retailer appears in the CX queue, then at goods-in, then on the technician&apos;s bench.
          </p>
        </div>
        <div className="login-steps">
          {[
            ['1', 'Retailer raises an RMA', 'Auto-approved or queued by the rules engine'],
            ['2', 'CX agent approves the queue', 'RMA number, PDF with QR code, Freshdesk email'],
            ['3', 'Goods-in scans and assigns', 'Received, checked, booked to a location and a tech'],
            ['4', 'Technician repairs', 'Repair clock, parts, faults, Complete or replace / credit'],
          ].map(([n, t, s]) => (
            <div key={n} className="login-step">
              <span className="login-step-num">{n}</span>
              <div><div className="login-step-title">{t}</div><div className="login-step-sub">{s}</div></div>
            </div>
          ))}
        </div>
        <div className="login-foot">
          Concept prototype prepared by Geniusee for pre-sales discussion. Front-end only: data lives in this browser and
          all accounts, people, tickets and RMAs are fictional. Integrations (Freshdesk, couriers, SAP B1) are simulated.
        </div>
      </div>

      <div className="login-main">
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          <h2 className="section-title">Sign in</h2>
          <p className="section-desc">Email and password, with role-based access after sign-in<WbsOnly> (WBS: Access the platform)</WbsOnly>. Choose a demo account to fill the form.</p>

          <Card style={{ marginTop: 16 }}>
            <Form form={form} layout="vertical" onFinish={submit} requiredMark={false}>
              {error ? <Alert type="error" showIcon title={error} style={{ marginBottom: 14 }} /> : null}
              <Row gutter={12}>
                <Col xs={24} md={13} lg={24} xl={13}>
                  <Form.Item name="email" label="Email" rules={[{ required: true, message: 'Enter your email' }]}>
                    <Input prefix={<MailOutlined />} placeholder="name@company.com" autoComplete="username" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={11} lg={24} xl={11}>
                  <Form.Item name="password" label="Password" rules={[{ required: true, message: 'Enter your password' }]}>
                    <Input.Password prefix={<LockOutlined />} placeholder="demo1234" autoComplete="current-password" />
                  </Form.Item>
                </Col>
              </Row>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Button type="link" style={{ padding: 0 }} onClick={() => setForgot(true)}>Forgot password?</Button>
                <Button type="primary" htmlType="submit" size="large" icon={<ArrowRightOutlined />} iconPlacement="end">Sign in</Button>
              </div>
            </Form>
            <Divider style={{ margin: '16px 0 10px' }} />
            <div className="small muted" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span>Every attempt, success or fail, is written to the login audit log (Super Admin can see it).</span>
              <a onClick={() => modal.confirm({ title: 'Reset demo data?', content: 'All changes made in this browser go back to the sample data.', onOk: () => { resetDemo(); message.success('Demo data reset'); } })}><ReloadOutlined /> Reset demo data</a>
            </div>
          </Card>
          <div className="eyebrow" style={{ margin: '24px 0 12px' }}>Demo accounts - click to fill, double-click to sign in</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap }}>
            {demoUsers.map((u) => {
              const r = ROLES[u.role];
              return (
                <Card key={u.id} className={`role-card ${picked === u.id ? 'active' : ''}`} hoverable onClick={() => pick(u)} onDoubleClick={() => submit({ email: u.email, password: DEMO_PASSWORD })}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <span className={`icon-chip${picked === u.id ? '' : ' is-quiet'}`}>{ROLE_META[u.id]?.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div className="role-card-title">
                        {r.label}{u.thirdParty ? ' (3P)' : ''}
                        {r.phase === 'Phase 2' ? <span className="ph ph-p2">Phase 2</span> : null}
                      </div>
                      <div className="small" style={{ color: G.ink2, fontWeight: 600 }}>{u.name} · {u.title.split(',')[1]?.trim() || u.title}</div>
                      <div className="small" style={{ color: G.ink2, marginTop: 4 }}>{ROLE_META[u.id]?.does}</div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

        </div>
      </div>

      <Modal open={forgot} onCancel={() => setForgot(false)} title="Reset your password" okText="Send reset link"
        onOk={() => { setForgot(false); message.success('If the account exists, a reset link has been emailed (simulated).'); }}>
        <p>Enter the email you sign in with. We send a single-use link that expires in 30 minutes.</p>
        <Input prefix={<MailOutlined />} placeholder="name@company.com" />
      </Modal>
    </div>
  );
}
