import { useMemo, useState } from 'react';
import { Card, Row, Col, Select, DatePicker, Segmented, Alert, Tag, Space, Flex } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, ExclamationCircleFilled, ExperimentOutlined, BranchesOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, PhaseTag, WbsOnly } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { RULES } from '../../data/seed.js';
import { WORK_ORDERS, CONDITIONS } from '../../data/constants.js';
import { evaluateRequest } from '../../lib/rules.js';
import { makeSerial } from '../../lib/serial.js';
import { dayjs } from '../../lib/format.js';
import { G } from '../../theme.js';

const KIND = {
  deny: { bg: 'var(--ant-color-error-bg)', fg: 'var(--ant-color-error-text)', label: 'Deny' },
  check: { bg: 'var(--ant-color-primary-bg)', fg: 'var(--ant-color-link)', label: 'Check' },
  flag: { bg: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', fg: 'var(--ant-color-text-heading)', label: 'Flag' },
  route: { bg: 'var(--ant-color-fill-secondary)', fg: 'var(--ant-color-text-heading)', label: 'Route' },
};

function Icon({ pass }) {
  if (pass === true) return <CheckCircleFilled style={{ color: G.posText }} />;
  if (pass === 'flag') return <ExclamationCircleFilled style={{ color: G.warnPressed }} />;
  return <CloseCircleFilled style={{ color: G.neg }} />;
}

export default function Rules() {
  const { state } = useStore();
  const { gap } = useDesign();
  const [accountId, setAccountId] = useState('ACC-1001');
  const [productId, setProductId] = useState('p-mpcone');
  const [purchase, setPurchase] = useState(dayjs().subtract(3, 'month'));
  const [pop, setPop] = useState('Attached');
  const [serialMode, setSerialMode] = useState('Valid');
  const [workOrder, setWorkOrder] = useState('Repair');
  const [condition, setCondition] = useState('Slightly Used');

  const account = state.accounts.find((a) => a.id === accountId);
  const product = state.products.find((p) => p.id === productId);
  const serial = serialMode === 'TBA' ? 'TBA' : serialMode === 'Invalid' ? 'ABC123' : makeSerial(product?.pid || '0000', 6, 4242);

  const result = useMemo(() => evaluateRequest({
    accountType: account?.type, account, proforma: false, country: account?.country, serial, productId,
    purchaseDate: purchase ? purchase.toISOString() : null, popFile: pop === 'Attached' ? 'invoice.pdf' : null, workOrder, condition,
  }, state.products), [account, serial, productId, purchase, pop, workOrder, condition, state.products]);

  return (
    <div>
      <PageHeader
        title="Automation rules"
        desc="The back-end validation that decides whether a request is auto-approved or goes to the CX queue, and where the unit is shipped."
        wbs={['rules', 'rulesAdmin', 'superAdmin']}
      />
      <Flex vertical gap={24}>
        <WbsOnly>
          <Alert type="warning" showIcon
            title={<span><PhaseTag phase="Open question" style={{ marginRight: 8 }} />The scope calls these back-end rules and no WBS story builds an editing screen, so this view is read-only. Confirm whether admins should edit rules themselves.</span>} />
        </WbsOnly>

        {/* Each rule has its own condition and action text, so rules read as one card each (UX13/UX14), not a table. */}
        <Flex vertical gap={gap}>
          <h3 className="section-title" style={{ fontSize: 17, margin: 0 }}><BranchesOutlined /> Active rules</h3>
          <Row gutter={[gap, gap]}>
            {RULES.map((r) => (
              <Col xs={24} md={12} xl={8} key={r.id}>
                <Card size="small" style={{ height: '100%' }} title={<span><b>{r.id}</b> · {r.name}</span>}
                  extra={<Tag style={{ border: 'none', marginInlineEnd: 0, background: KIND[r.kind].bg, color: KIND[r.kind].fg }}>{KIND[r.kind].label}</Tag>}>
                  <div className="small muted" style={{ fontWeight: 700 }}>When</div>
                  <div className="small" style={{ color: G.ink2 }}>{r.when}</div>
                  <div className="small muted" style={{ fontWeight: 700, marginTop: 8 }}>Then</div>
                  <div className="small" style={{ color: G.ink2 }}>{r.then}</div>
                </Card>
              </Col>
            ))}
          </Row>
          <div className="small" style={{ color: G.ink2, maxWidth: '75ch' }}>All checks pass: the portal auto-approves, issues the RMA number and sends the paperwork. Any check fails: the request goes to the Pending Approval queue with the reasons.</div>
        </Flex>

        {/* Sandbox: the inputs first, the decision they produce right below (stacked, never side by side). */}
        <Card title={<span><ExperimentOutlined /> Test the rules</span>} extra={<span className="muted small">sandbox - nothing is saved</span>}>
          <Flex vertical gap={16}>
            <div>
              <Row gutter={[12, 12]}>
                <Col xs={24} md={12}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Account</div>
                  <Select style={{ width: '100%' }} value={accountId} onChange={setAccountId}
                    options={state.accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.type}, ${a.country}${a.type === 'retailer' ? `, repair rights ${a.repairRights ? 'on' : 'off'}` : ''})` }))} />
                </Col>
                <Col xs={24} md={12}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Product</div>
                  <Select style={{ width: '100%' }} value={productId} onChange={setProductId} showSearch optionFilterProp="label"
                    options={state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
                </Col>
                <Col xs={24} sm={12} xl={8}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Purchase date</div>
                  <DatePicker style={{ width: '100%' }} value={purchase} onChange={setPurchase} format="DD MMM YYYY" />
                </Col>
                <Col xs={24} sm={12} xl={8}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Proof of purchase</div>
                  <Segmented block value={pop} onChange={setPop} options={['Attached', 'Missing']} />
                </Col>
                <Col xs={24} sm={12} xl={8}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Serial</div>
                  <Segmented block value={serialMode} onChange={setSerialMode} options={['Valid', 'TBA', 'Invalid']} />
                </Col>
                <Col xs={24} sm={12}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Work order</div>
                  <Select style={{ width: '100%' }} value={workOrder} onChange={setWorkOrder} options={WORK_ORDERS.map((w) => ({ value: w, label: w }))} />
                </Col>
                <Col xs={24} sm={12}>
                  <div className="small muted" style={{ fontWeight: 700 }}>Condition</div>
                  <Select style={{ width: '100%' }} value={condition} onChange={setCondition} options={CONDITIONS.map((c) => ({ value: c, label: c }))} />
                </Col>
              </Row>
              <div className="muted small" style={{ marginTop: 10 }}>Serial used: <span className="mono">{serial}</span></div>
            </div>
            <div>
              <div className="panel" style={{
                background: result.decision === 'approved' ? 'var(--ant-color-success-bg)' : result.decision === 'denied' ? 'var(--ant-color-error-bg)' : 'var(--ant-color-warning-bg)',
                color: result.decision === 'approved' ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : result.decision === 'denied' ? 'var(--ant-color-error-text)' : 'var(--ant-color-text-heading)', marginBottom: 12,
              }}>
                <div style={{ fontWeight: 900, fontSize: 17 }}>
                  {result.decision === 'approved' ? 'Auto-approved' : result.decision === 'denied' ? 'Denied' : 'Sent to the Pending Approval queue'}
                </div>
                <div className="small" style={{ fontWeight: 600 }}>
                  {result.decision === 'approved' ? `RMA issued straight away; ship to ${result.serviceCentreId}; warranty status ${result.warranty}.` : result.reasons.join('; ')}
                </div>
              </div>
              {result.checks.map((c) => (
                <div key={c.id} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: '1px solid var(--ant-color-fill-tertiary)' }}>
                  <span style={{ fontSize: 16 }}><Icon pass={c.pass} /></span>
                  <div><div style={{ fontWeight: 700, fontSize: 13 }}>{c.id} · {c.label}</div><div className="small" style={{ color: G.ink2 }}>{c.detail}</div></div>
                </div>
              ))}
              <Space className="small muted" style={{ marginTop: 8 }}>Try: Beat Street DJ Supply (no repair rights), Numark Mixtrack Pro FX (DNR in USA), a distributor account, or a purchase date over a year ago.</Space>
            </div>
          </Flex>
        </Card>
      </Flex>
    </div>
  );
}
