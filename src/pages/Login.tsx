// Sign-in (WBS rows 23, 31). The email decides the method: inMusic staff go to company SSO (Entra ID), partners
// sign in with a password and a 6-digit code sent by email. Every attempt, success or failure, is logged.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { App, Button, Card, Col, Flex, Input, Modal, Row, Steps } from 'antd';
import EntityCard from '../design/base/components/EntityCard';
import ClampText from '../design/base/components/ClampText';
import { WindowsOutlined, LockOutlined, MailOutlined, SafetyOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useStore } from '../store/StoreContext';
import { DEMO_PASSWORD } from '../data/seed';
import { ROLES } from '../data/constants';
import type { User } from '../data/types';
import InMusicLogo from '../brand/InMusicLogo';
import { FieldError, FieldLabel } from '../components/common';

const DEMO_CODE = '246810';
const fakeIp = (u?: User | null) => `10.20.${(u?.id.length || 3) * 7}.${(u?.name.length || 11) * 9}`;
const mask = (email: string) => email.replace(/^(.)[^@]*(@.*)$/, '$1***$2');

type Step = 'email' | 'sso' | 'password' | 'code';

export default function Login() {
  const { db, signIn, recordLogin } = useStore();
  const { message } = App.useApp();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) || null;
  const demoUsers = db.users.filter((u) => u.demo);

  const finish = (u: User, method: 'SSO (Entra ID)' | 'Password + 2FA') => {
    recordLogin({ userId: u.id, email: u.email, ip: fakeIp(u), method, ok: true });
    signIn(u.id);
    message.success(`Welcome, ${u.name.split(' ')[0]}`);
    nav(ROLES[u.role].home);
  };
  const fail = (reason: string, method: 'SSO (Entra ID)' | 'Password' | 'Password + 2FA') => {
    recordLogin({ userId: user?.id || null, email: email.trim(), ip: fakeIp(user), method, ok: false, reason });
  };

  // Step 1: the email routes to the right method (row 31).
  const next = (u: User | null = user) => {
    setError(null);
    if (!email.trim() && !u) { setError('Enter your work email'); return; }
    if (!u) { setError('No portal account uses this email. Check it, or ask your inMusic contact to create one.'); return; }
    if (!u.active) { fail('Account deactivated', u.auth === 'sso' ? 'SSO (Entra ID)' : 'Password'); setError('This account is deactivated. Ask your portal administrator to reactivate it.'); return; }
    const org = u.orgId ? db.orgs.find((o) => o.id === u.orgId) : null;
    if (org && org.status !== 'active') { fail(`Organisation ${org.status}`, 'Password'); setError(`${org.name} is ${org.status}, so its staff cannot sign in. Ask your inMusic contact.`); return; }
    setStep(u.auth === 'sso' ? 'sso' : 'password');
  };
  const pick = (u: User) => {
    setEmail(u.email);
    setPassword(u.auth === 'native' ? DEMO_PASSWORD : '');
    setCode('');
    setError(null);
    setStep(u.auth === 'sso' ? 'sso' : 'password');
  };
  const sso = () => {
    if (!user) return;
    setBusy(true);
    setTimeout(() => { setBusy(false); finish(user, 'SSO (Entra ID)'); }, 700);
  };
  const checkPassword = () => {
    if (!user) return;
    if (password !== DEMO_PASSWORD) { fail('Wrong password', 'Password'); setError('That password is not right. Try again, or reset it by email.'); return; }
    setError(null);
    setStep('code');
    message.info(`A 6-digit code was emailed to ${mask(user.email)}`);
  };
  const checkCode = () => {
    if (!user) return;
    if (code.trim() !== DEMO_CODE) { fail('Wrong 2FA code', 'Password + 2FA'); setError('That code is not right. Check the latest email, or send a new code.'); return; }
    finish(user, 'Password + 2FA');
  };
  const back = () => { setStep('email'); setError(null); setPassword(''); setCode(''); };

  const stepIndex = step === 'email' ? 0 : step === 'code' ? 2 : 1;

  return (
    <div className="login-page">
      <Flex vertical gap={24} style={{ maxWidth: 1040, margin: '0 auto', padding: '40px 20px 64px' }}>
        <Flex align="center" gap={14} wrap>
          <InMusicLogo height={26} />
          <span className="brand-sub">Service Portal</span>
        </Flex>

        <Card className="login-card">
          <Row gutter={[32, 24]}>
            <Col xs={24} md={12}>
              <h1 className="section-title" style={{ fontSize: 26 }}>Sign in</h1>
              <p className="section-desc">RMAs, repairs, goods-in and the product library for inMusic staff and partners.</p>
              <Steps size="small" responsive={false} titlePlacement="vertical" current={stepIndex} style={{ margin: '20px 0' }} items={[{ title: 'Email' }, { title: user?.auth === 'sso' ? 'Company SSO' : 'Password' }, { title: 'Code', disabled: user?.auth === 'sso' }]} />

              {step === 'email' ? (
                <form onSubmit={(e) => { e.preventDefault(); next(); }}>
                  <FieldLabel hint="Staff continue with company SSO, partners with a password." required>Work email</FieldLabel>
                  <Input size="large" prefix={<MailOutlined />} value={email} autoFocus onChange={(e) => { setEmail(e.target.value); setError(null); }}
                    placeholder="name@company.com" status={error ? 'error' : undefined} autoComplete="username" />
                  <FieldError show={!!error} text={error} />
                  <Flex justify="flex-end" style={{ marginTop: 16 }}>
                    <Button type="primary" size="large" htmlType="submit">Continue</Button>
                  </Flex>
                </form>
              ) : null}

              {step === 'sso' && user ? (
                <div>
                  <p>Signing in as <b>{user.email}</b>. inMusic staff sign in with the company account.</p>
                  <Button type="primary" size="large" block icon={<WindowsOutlined />} loading={busy} onClick={sso}>Continue with Microsoft (Entra ID)</Button>
                  <Button type="link" icon={<ArrowLeftOutlined />} onClick={back} style={{ paddingInline: 0, marginTop: 12 }}>Use another email</Button>
                </div>
              ) : null}

              {step === 'password' && user ? (
                <form onSubmit={(e) => { e.preventDefault(); checkPassword(); }}>
                  <p>Signing in as <b>{user.email}</b>.</p>
                  <FieldLabel hint="Next, we email you a 6-digit code." required>Password</FieldLabel>
                  <Input.Password size="large" prefix={<LockOutlined />} value={password} autoFocus onChange={(e) => { setPassword(e.target.value); setError(null); }}
                    status={error ? 'error' : undefined} autoComplete="current-password" />
                  <FieldError show={!!error} text={error} />
                  <Flex justify="space-between" align="center" style={{ marginTop: 16 }} wrap gap={8}>
                    <Flex gap={4} wrap>
                      <Button type="link" icon={<ArrowLeftOutlined />} onClick={back} style={{ paddingInline: 0 }}>Use another email</Button>
                      <Button type="link" onClick={() => setForgot(true)}>Forgot password?</Button>
                    </Flex>
                    <Button type="primary" size="large" htmlType="submit">Continue</Button>
                  </Flex>
                </form>
              ) : null}

              {step === 'code' && user ? (
                <form onSubmit={(e) => { e.preventDefault(); checkCode(); }}>
                  <p>Enter the 6-digit code we emailed to <b>{mask(user.email)}</b>.</p>
                  <FieldLabel required hint={`Demo: the code is ${DEMO_CODE}`}>Sign-in code</FieldLabel>
                  <Input.OTP length={6} value={code} onChange={(v) => { setCode(v); setError(null); }} status={error ? 'error' : undefined} autoFocus />
                  <FieldError show={!!error} text={error} />
                  <Flex justify="space-between" align="center" style={{ marginTop: 16 }} wrap gap={8}>
                    <Button type="link" onClick={() => { setCode(''); message.info(`A new code was emailed to ${mask(user.email)}`); }} style={{ paddingInline: 0 }}>Send a new code</Button>
                    <Button type="primary" size="large" htmlType="submit" icon={<SafetyOutlined />}>Sign in</Button>
                  </Flex>
                </form>
              ) : null}
            </Col>
            <Col xs={24} md={12}>
              <div className="login-aside">
                <b>Two ways in</b>
                <ul className="small" style={{ paddingLeft: 18, marginBottom: 0 }}>
                  <li><b>inMusic staff:</b> company single sign-on (Microsoft Entra ID). Accounts are managed in the company directory.</li>
                  <li><b>Partners</b> (retailers, distributors, 3P service centres): email and password, then a 6-digit code sent by email.</li>
                </ul>
                <p className="small muted" style={{ marginBottom: 0 }}>Every sign-in attempt is logged with the time, IP address and user.</p>
              </div>
            </Col>
          </Row>
        </Card>

        <div>
          <h2 className="section-title" style={{ fontSize: 16 }}>Demo accounts</h2>
          <p className="section-desc">Pick a person to fill the sign-in. All people, companies and RMAs are fictional. Staff use SSO; partners use password <span className="mono">{DEMO_PASSWORD}</span> and code <span className="mono">{DEMO_CODE}</span>.</p>
          <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
            {demoUsers.map((u) => {
              const org = u.orgId ? db.orgs.find((o) => o.id === u.orgId) : null;
              return (
                <Col xs={24} sm={12} lg={8} key={u.id}>
                  <EntityCard hoverable size="small" onClick={() => pick(u)}
                    role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(u); } }}
                    note={u.auth === 'sso' ? 'Company SSO' : 'Password + 2FA'}>
                    <div>
                      <ClampText strong>{ROLES[u.role].label}{u.dept ? ` - ${u.dept}` : ''}{u.role === 'tech' && u.orgId ? ' (3P centre)' : ''}</ClampText>
                      <ClampText className="small">{u.name}{org ? ` · ${org.name}` : ''}</ClampText>
                    </div>
                    <ClampText lines={2} className="small muted">{ROLES[u.role].blurb}</ClampText>
                  </EntityCard>
                </Col>
              );
            })}
          </Row>
        </div>
      </Flex>

      <Modal open={forgot} title="Reset your password" okText="Email me a reset link" onCancel={() => setForgot(false)}
        onOk={() => { setForgot(false); message.success(`If ${email || 'the account'} exists, a reset link is on its way by email`); }}>
        <p>We email a link to <b>{email || 'your address'}</b>. It works for 30 minutes. Staff accounts are reset in the company directory instead.</p>
      </Modal>
    </div>
  );
}
