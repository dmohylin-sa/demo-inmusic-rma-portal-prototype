import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Card, Tag, Drawer, Row, Col, Flex, Input, Select, Segmented, Button, Space, Modal, Alert, Empty, Result,
  App as AntdApp, Tooltip, Form,
} from 'antd';
import {
  CheckCircleFilled, CloseCircleFilled, ExclamationCircleFilled, FilePdfOutlined, WarningOutlined,
  CheckOutlined, StopOutlined, AuditOutlined, FileSearchOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, HeatDays, ProductCell, SerialText, Kv, MediaStrip } from '../../components/common.jsx';
import { RmaDocumentModal } from '../../components/rma.jsx';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import { S, WORK_ORDERS, WARRANTY, DECLINE_REASONS } from '../../data/constants.js';
import { evaluateRequest } from '../../lib/rules.js';
import { decodeSerial } from '../../lib/serial.js';
import { fmtDate, money } from '../../lib/format.js';
import { G } from '../../theme.js';

function CheckIcon({ pass }) {
  if (pass === true) return <CheckCircleFilled style={{ color: G.posText }} />;
  if (pass === 'flag') return <ExclamationCircleFilled style={{ color: G.warnPressed }} />;
  return <CloseCircleFilled style={{ color: G.neg }} />;
}

/** Fake proof-of-purchase preview - the real portal shows the uploaded PDF / image. */
function PopPreview({ rma, product, account }) {
  if (!rma.popFile) {
    return (
      <Alert type="error" showIcon icon={<WarningOutlined />} title="Proof of purchase missing"
        description="The request was submitted without a proof of purchase. Ask the customer for one via a public note, or decline with a reason." />
    );
  }
  const price = product?.trade?.USA ? Math.round(product.trade.USA * (account?.country === 'UK' ? 0.82 : account?.country === 'NL' ? 0.94 : 1)) : 0;
  const cur = account?.country === 'UK' ? 'GBP' : account?.country === 'NL' ? 'EUR' : 'USD';
  return (
    <div className="doc-sheet" style={{ padding: '16px 18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 900 }}>{rma.accountName === 'PROFORMA' ? 'Online Music Shop (closed)' : rma.accountName}</div>
          <div className="muted small">{rma.storeLocation !== '-' ? rma.storeLocation : rma.customerAddress}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 800, letterSpacing: '.08em', fontSize: 11, color: G.ink3 }}>SALES INVOICE</div>
          <div className="mono">INV-{rma.ticketNo}{String(rma.reqNo).slice(-2)}</div>
        </div>
      </div>
      <div className="small" style={{ marginTop: 10, color: G.ink2 }}>
        Date: <b>{rma.purchaseDate ? fmtDate(rma.purchaseDate) : 'not stated on the request'}</b> · Customer: {rma.customerName}
      </div>
      <table style={{ width: '100%', fontSize: 12.5, marginTop: 8, borderCollapse: 'collapse' }}>
        <thead><tr style={{ color: G.ink3, textAlign: 'left' }}><th style={{ padding: '4px 0' }}>Item</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
        <tbody>
          <tr style={{ borderTop: '1px solid var(--ant-color-fill-tertiary)' }}>
            <td style={{ padding: '6px 0' }}>{product?.brand} {product?.name}</td><td>1</td><td style={{ textAlign: 'right' }}>{money(price, cur)}</td>
          </tr>
        </tbody>
      </table>
      <div className="muted small" style={{ marginTop: 8 }}><FilePdfOutlined /> {rma.popFile} · uploaded with the request</div>
    </div>
  );
}

function ReviewDrawer({ rma, onClose }) {
  const { state, productById, accountById, centreById, updateRma, approveRma, declineRma, rmaById } = useStore();
  const { message } = AntdApp.useApp();
  const [serial, setSerial] = useState(rma.serial);
  const [productId, setProductId] = useState(rma.productId);
  const [centreId, setCentreId] = useState(rma.serviceCentreId);
  const [workOrder, setWorkOrder] = useState(rma.workOrder);
  const [warranty, setWarranty] = useState(rma.warranty);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [issued, setIssued] = useState(null);
  const [docOpen, setDocOpen] = useState(false);
  const [declineForm] = Form.useForm();

  const product = productById(productId);
  const account = accountById(rma.accountId);
  const isProforma = !!rma.proformaId;
  const decoded = decodeSerial(serial);

  // Re-run the rules on the (possibly corrected) data so the agent sees the effect of edits.
  const checks = useMemo(() => {
    const ev = evaluateRequest({
      accountType: account?.type || 'retailer', account, proforma: isProforma, country: rma.country,
      serial, productId, purchaseDate: rma.purchaseDate, popFile: rma.popFile, workOrder, condition: rma.condition,
    }, state.products);
    return ev.checks;
  }, [account, isProforma, rma, serial, productId, workOrder, state.products]);

  const woOptions = WORK_ORDERS.filter((w) => !(isProforma && w === 'Credit'));

  const approve = () => {
    const changes = [];
    const patch = {};
    if (serial !== rma.serial) { patch.serial = serial; changes.push(`serial ${rma.serial} -> ${serial}`); }
    if (productId !== rma.productId) { patch.productId = productId; patch.productName = product?.name; patch.brand = product?.brand; changes.push(`product ${rma.productName} -> ${product?.name}`); }
    if (centreId !== rma.serviceCentreId) { patch.serviceCentreId = centreId; changes.push(`service centre ${rma.serviceCentreId} -> ${centreId}`); }
    if (changes.length) updateRma(rma.id, patch, { text: `Data corrected before approval: ${changes.join('; ')}`, freshdesk: 'ticket fields updated after agent correction' });
    approveRma(rma.id, { warranty, workOrder });
    const after = rmaById(rma.id);
    setIssued(after?.rmaNo || 'issued');
    message.success('RMA approved - number issued, PDF generated, approval email sent');
  };

  const decline = async () => {
    const v = await declineForm.validateFields();
    declineRma(rma.id, v.reason, v.note);
    setDeclineOpen(false);
    message.success('Request declined - the reason was posted to the Freshdesk ticket and emailed');
    onClose();
  };

  // After approval the store record has the issued number (stateRef is updated synchronously).
  const live = rmaById(rma.id) || rma;

  return (
    // One primary per area: Approve / Decline sit once, at the bottom right of the Decision card (the next step).
    <Drawer open onClose={onClose} size={Math.min(980, window.innerWidth)} title={<span><AuditOutlined /> Review {rma.reqNo}</span>}>
      {issued ? (
        <Result
          status="success"
          title={`Approved - ${live.rmaNo}`}
          subTitle={`The RMA number was issued, the PDF with QR code was generated and the "RMA Approved" email went to ${live.email}. Approved By: ${live.approvedBy}.`}
          extra={[
            <Button key="pdf" icon={<FilePdfOutlined />} onClick={() => setDocOpen(true)}>View RMA PDF</Button>,
            <Button key="next" type="primary" onClick={onClose}>Back to the queue</Button>,
          ]}
        />
      ) : (
        // One column (UX15): the request record first, then the checks right above the decision and its buttons.
        <Flex vertical gap={24}>
          <Card size="small" title="Request">
            <Kv rows={[
              ['Account', <span key="a"><b>{rma.accountName}</b>{isProforma ? <Tag style={{ marginLeft: 8, background: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', color: G.ink, border: 'none' }}>PROFORMA</Tag> : null}</span>],
              ['Store / location', rma.storeLocation],
              ['Customer', rma.customerName],
              ['Customer ref', rma.customerRef || '-'],
              ['Return address', rma.returnAddress],
              ['Contact', `${rma.phone || '-'} · ${rma.email || '-'}`],
              ['Raised', `${fmtDate(rma.createdAt)} by ${rma.raisedBy} (${rma.raisedVia})`],
              ['Freshdesk ticket', `#${rma.ticketNo}`],
              ['Purchase date', rma.purchaseDate ? fmtDate(rma.purchaseDate) : 'Not given'],
            ]} />
          </Card>
          <Card size="small" title={<span><FileSearchOutlined /> Proof of purchase</span>}>
            <PopPreview rma={rma} product={productById(rma.productId)} account={account} />
          </Card>
          <Card size="small" title="The problem">
            <Kv rows={[
              ['Fault description', rma.faultDescription],
              ['Condition', <span key="c"><b>{rma.condition}</b>{rma.conditionComment ? ` - ${rma.conditionComment}` : ''}</span>],
              ['Sold as', rma.soldAs],
              ['Accessories sent', (rma.accessories || []).join(', ') || '-'],
              ['Work order requested', rma.workOrder],
              ['Other notes', rma.notes || '-'],
            ]} />
            <div style={{ marginTop: 12 }}><MediaStrip items={rma.media} emptyText="No photos or videos attached" /></div>
          </Card>
          <Card size="small" title="Automatic checks" extra={<span className="muted small">re-run on your edits</span>}>
            {checks.map((c) => (
              <div key={c.id} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: '1px solid var(--ant-color-fill-tertiary)' }}>
                <span style={{ fontSize: 16, marginTop: 1 }}><CheckIcon pass={c.pass} /></span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{c.id} · {c.label}</div>
                  <div className="small" style={{ color: G.ink2 }}>{c.detail}</div>
                </div>
              </div>
            ))}
            <div className="muted small" style={{ marginTop: 8 }}>
              Original reasons for the queue: {(rma.autoDecision?.reasons || []).join('; ') || 'manual review'}
            </div>
          </Card>
          <Card size="small" title="Decision">
            <Row gutter={[16, 12]}>
              <Col xs={24} md={12}>
                <div className="small" style={{ fontWeight: 700, color: G.ink3, marginBottom: 4 }}>Product serial number</div>
                <Input value={serial} onChange={(e) => setSerial(e.target.value)} className="mono" />
                <div className="small" style={{ marginTop: 4, color: decoded?.valid ? G.posText : G.negPressed, fontWeight: 600 }}>
                  {decoded?.tba ? 'Serial TBA - ask the customer, or approve and let goods-in capture it' : decoded?.valid ? `${decoded.label} · product ID ${decoded.pid}` : 'Not in the inMusic serial format'}
                </div>
              </Col>
              <Col xs={24} md={12}>
                <Row gutter={10}>
                  <Col xs={24} sm={14}>
                    <div className="small" style={{ fontWeight: 700, color: G.ink3, marginBottom: 4 }}>Product</div>
                    <Select style={{ width: '100%' }} value={productId} onChange={setProductId} showSearch optionFilterProp="label"
                      options={state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
                  </Col>
                  <Col xs={24} sm={10}>
                    <div className="small" style={{ fontWeight: 700, color: G.ink3, marginBottom: 4 }}>Brand (auto)</div>
                    <Input value={product?.brand} disabled />
                  </Col>
                </Row>
              </Col>
              <Col xs={24} md={12}>
                <div className="small" style={{ fontWeight: 700, color: G.ink3, marginBottom: 4 }}>Ship-to service centre</div>
                <Select style={{ width: '100%' }} value={centreId} onChange={setCentreId}
                  options={state.centres.map((c) => ({ value: c.id, label: `${c.name} (${c.type})` }))} />
              </Col>
              <Col xs={24} md={12}>
                <div className="small" style={{ fontWeight: 700, color: G.ink3, marginBottom: 4 }}>Work order</div>
                <Select style={{ width: '100%' }} value={workOrder} onChange={setWorkOrder} options={woOptions.map((w) => ({ value: w, label: w }))} />
                {isProforma ? <div className="muted small" style={{ marginTop: 4 }}><InfoCircleOutlined /> Credit is not available for PROFORMA contacts.</div> : null}
              </Col>
              <Col xs={24}>
                <div className="small" style={{ fontWeight: 700, color: G.ink3, marginBottom: 4 }}>Warranty status</div>
                <Segmented block value={warranty} onChange={setWarranty}
                  options={WARRANTY.map((w) => ({ value: w, label: <Tooltip title={w}><span style={{ fontSize: 12 }}>{w === 'Warranty' ? 'Warranty' : w.includes('GOGW') ? 'OOW - GOGW' : 'OOW - Estimate'}</span></Tooltip> }))} />
              </Col>
            </Row>

            <Alert style={{ marginTop: 14 }} type="info" showIcon
              title="On approval the portal issues the RMA number, generates the PDF with QR code and barcode, creates the courier label if the account is eligible and emails the customer. Approved By is set to you." />
            <Space style={{ marginTop: 14, width: '100%', justifyContent: 'flex-end' }} wrap>
              <Button danger icon={<StopOutlined />} onClick={() => setDeclineOpen(true)}>Decline</Button>
              <Button type="primary" icon={<CheckOutlined />} onClick={approve}>Approve and issue RMA</Button>
            </Space>
          </Card>
        </Flex>
      )}

      <Modal open={declineOpen} title={`Decline ${rma.reqNo}`} okText="Decline request" okButtonProps={{ danger: true }} onOk={decline} onCancel={() => setDeclineOpen(false)}>
        <p style={{ color: G.ink2 }}>A reason is mandatory. It is logged on the RMA and posted to the Freshdesk ticket as a public note, which emails the customer.</p>
        <Form form={declineForm} layout="vertical" requiredMark>
          <Form.Item name="reason" label="Reason" rules={[{ required: true, message: 'Choose a reason' }]}>
            <Select placeholder="Choose a reason" options={DECLINE_REASONS.map((r) => ({ value: r, label: r }))} />
          </Form.Item>
          <Form.Item name="note" label="Note to the customer (optional)">
            <Input.TextArea rows={3} placeholder="e.g. We can offer a cost estimate if you send the unit in." />
          </Form.Item>
        </Form>
      </Modal>
      <RmaDocumentModal rma={live} open={docOpen} onClose={() => setDocOpen(false)} kind="rma" />
    </Drawer>
  );
}

export default function ApprovalQueue() {
  const { state, productById } = useStore();
  const { gap } = useDesign();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [openId, setOpenId] = useState(params.get('id'));
  const pending = state.rmas.filter((r) => r.status === S.PENDING).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));

  useEffect(() => { const id = params.get('id'); if (id) setOpenId(id); }, [params]);

  const openRma = openId ? state.rmas.find((r) => r.id === openId) : null;
  const close = () => { setOpenId(null); if (params.get('id')) setParams({}); };

  return (
    <div>
      <PageHeader
        title="Approval queue"
        desc="Requests that failed one or more automatic checks. Check the proof of purchase and the serial, correct the data, then approve or decline with a reason."
        wbs={['review', 'correction', 'rules', 'docs']}
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Pending approval" value={pending.length} tone="warning" /></Col>
        </Row>
        {pending.length ? (
          // Each request is a case to act on, with a varying list of reasons: one card per request (UX13, UX14),
          // two per row (same category, UX15). The whole card opens the review drawer.
          <Row gutter={[gap, gap]}>
            {pending.map((r) => (
              <Col xs={24} xl={12} key={r.id}>
                <Card
                  hoverable
                  onClick={() => setOpenId(r.id)}
                  style={{ height: '100%' }}
                  title={<span><b style={{ color: G.accentPressed }}>{r.reqNo}</b> <span className="muted small" style={{ fontWeight: 500 }}>#{r.ticketNo}</span></span>}
                  extra={<Button size="small" onClick={(e) => { e.stopPropagation(); setOpenId(r.id); }}>Review</Button>}
                >
                  <Kv rows={[
                    ['Account', <div key="a"><div style={{ fontWeight: 700 }}>{r.accountName}</div><div className="muted small">{r.proformaId ? 'PROFORMA contact' : r.storeLocation}</div></div>],
                    ['Product', <ProductCell key="p" product={productById(r.productId)} />],
                    ['Serial', <SerialText key="s" serial={r.serial} />],
                    ['Age', <HeatDays key="h" from={r.createdAt} />],
                  ]} />
                  <div className="small" style={{ fontWeight: 700, color: G.ink3, margin: '14px 0 6px' }}>Why it is queued</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(r.autoDecision?.reasons || ['Manual review']).map((x) => (
                      <Tag key={x} style={{ background: 'var(--ant-color-warning-bg)', color: 'var(--ant-color-text-heading)', border: 'none', whiteSpace: 'normal', height: 'auto', lineHeight: '18px', paddingBlock: 3, marginInlineEnd: 0 }}>{x}</Tag>
                    ))}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        ) : (
          <Card>
            <Empty description="The queue is clear - every request has a decision." image={Empty.PRESENTED_IMAGE_SIMPLE}>
              <Button onClick={() => nav('/rmas')}>Open RMA lookup</Button>
            </Empty>
          </Card>
        )}
        {openId && !openRma ? <Alert type="warning" title="That request no longer exists." /> : null}
        <div className="muted small">
          <InfoCircleOutlined /> Auto-approved requests never reach this queue: when every check passes, the portal issues the RMA straight away.
        </div>
      </Flex>
      {openRma ? <ReviewDrawer key={openRma.id} rma={openRma} onClose={close} /> : null}
    </div>
  );
}
