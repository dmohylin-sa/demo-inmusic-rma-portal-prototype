// Approval queue (rows 42, 72; row 74 as a Future preview): requests the automatic checks could not approve, oldest
// first. A request opens in a large drawer (?id= in the URL, so Back works) with everything the decision needs, the
// corrections and the decision itself; after a decision "Next request" moves straight on (B8).
import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { App, Button, Card, Col, Drawer, Flex, Grid, Input, Modal, Result, Row, Segmented, Select, Tooltip } from 'antd';
import {
  CheckCircleFilled, CloseCircleFilled, EditOutlined, ExclamationCircleFilled, FilePdfOutlined, MailOutlined, TruckOutlined,
  UserOutlined, WarningOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import {
  DaysHeat, EmptyState, FieldError, FieldLabel, FuturePreview, Kv, PageHeader, ProductCell, RmaStatus, SerialText,
} from '../../components/common';
import { MediaStrip, RmaDocumentModal } from '../../components/rma';
import { DECLINE_REASONS, STATUS, WARRANTY_LABEL, WORK_ORDERS } from '../../data/constants';
import type { Product, Rma, RuleCheck, SparePart, Warranty, WorkOrder } from '../../data/types';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { decodeSerial, normSerial, prettySerial } from '../../lib/serial';
import { centreForCountry, warrantyFor } from '../../lib/rules';
import { PopCheckView, PopVerdict, UnitHistory } from './RmaDetail';

interface ReviewForm { id: string; serial: string; productId: string; centreId: string; warranty: Warranty; workOrder: WorkOrder }
interface Done { id: string; outcome: 'approved' | 'declined'; no: string | null; reason?: string }

const OTHER = 'Other (see note)';
const VIA: Record<Rma['raisedVia'], string> = { portal: 'partner portal', bulk: 'bulk CSV upload', agent: 'CX agent', internal: 'internal job' };
const initForm = (r: Rma): ReviewForm => ({
  id: r.id, serial: r.serial === 'TBA' ? 'TBA' : prettySerial(r.serial), productId: r.productId, centreId: r.serviceCentreId,
  warranty: r.warranty, workOrder: r.workOrder,
});
const reasonsOf = (r: Rma) => (r.autoDecision?.reasons.length ? r.autoDecision.reasons : ['Sent to an agent for a manual review']);

/** Row 74 preview: parts the fault description points to, with a stable "found in n of m repairs" figure. */
const FAULT_PARTS: [RegExp, RegExp][] = [
  [/pad|key|fader|button/i, /pad|key|fader|button|switch/i],
  [/jog|platter|wheel/i, /jog|platter|wheel|encoder/i],
  [/screen|display|touch/i, /screen|display|lcd|touch/i],
  [/power|boot|dead|psu|turn on/i, /power|psu|supply|main board/i],
  [/usb|connect|computer/i, /usb|port|board/i],
  [/audio|output|sound|channel|crackl|noise/i, /audio|jack|output|board/i],
];
function likelyParts(rma: Rma, product?: Product): SparePart[] {
  const parts = product?.parts || [];
  const hits = FAULT_PARTS.filter(([fault]) => fault.test(rma.faultDescription))
    .flatMap(([, part]) => parts.filter((p) => part.test(p.desc)));
  const unique = [...new Map(hits.map((p) => [p.sku, p])).values()];
  return (unique.length ? unique : parts).slice(0, 3);
}
const seen = (sku: string) => {
  const n = [...sku].reduce((a, c) => a + c.charCodeAt(0), 0);
  const found = 4 + (n % 9);
  return { found, of: found + 6 + (n % 7) };
};

function Group({ title, children, extra }: { title: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <div>
      <Flex justify="space-between" align="baseline" gap={8} wrap style={{ marginBottom: 10 }}>
        <span className="eyebrow">{title}</span>
        {extra}
      </Flex>
      {children}
    </div>
  );
}

function CheckIcon({ pass }: { pass: RuleCheck['pass'] }) {
  if (pass === true) return <CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} aria-label="Passed" />;
  if (pass === 'flag') return <ExclamationCircleFilled style={{ color: 'var(--ant-color-warning)' }} aria-label="Flagged" />;
  return <CloseCircleFilled style={{ color: 'var(--ant-color-error)' }} aria-label="Failed" />;
}

/** One request in the queue: identity, the reasons as text lines, the AI verdict and the days waiting. */
function QueueRow({ rma, onOpen }: { rma: Rma; onOpen: () => void }) {
  const { productById } = useStore();
  return (
    <div className="clickable-row" role="button" tabIndex={0} aria-label={`Review ${rma.reqNo}`} style={{ paddingBlock: 12 }}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <Row gutter={[16, 8]} align="middle">
        <Col xs={24} md={8} xl={7}>
          <div className="rma-ref" style={{ marginBottom: 4 }}>{rma.reqNo}</div>
          <ProductCell product={productById(rma.productId)} sub={rma.proformaId ? `PROFORMA · ${rma.customerName}` : rma.orgName} />
        </Col>
        <Col xs={24} md={9} xl={10}>
          <ul className="reason-list">{reasonsOf(rma).map((x) => <li key={x}><WarningOutlined /><span>{x}</span></li>)}</ul>
        </Col>
        <Col xs={12} md={4} xl={4}><PopVerdict rma={rma} /></Col>
        <Col xs={12} md={3} xl={3}><Flex justify="flex-end"><DaysHeat from={rma.createdAt} /></Flex></Col>
      </Row>
    </div>
  );
}

/** Everything the decision needs, then the decision fields (rows 42, 43, 72). */
function ReviewBody({ rma, form, set }: { rma: Rma; form: ReviewForm; set: (p: Partial<ReviewForm>) => void }) {
  const { me, db, products, productById, centreById } = useStore();
  const screens = Grid.useBreakpoint();
  const product = productById(rma.productId);
  const chosen = productById(form.productId);
  const proforma = !!rma.proformaId;
  const d = decodeSerial(form.serial);
  const match = d?.valid && chosen && d.pid !== chosen.pid ? products().find((p) => p.pid === d.pid) : null;
  const w = warrantyFor({ country: rma.country, purchaseDate: rma.purchaseDate, serial: rma.serial });
  const suggestedCentre = centreForCountry(rma.country);
  const checks = rma.autoDecision?.checks || [];
  const parts = likelyParts(rma, product);
  const centre = centreById(form.centreId);
  const { serialError, woError, changes } = assess(rma, form, (id) => productById(id)?.name, (id) => centreById(id)?.code);
  const suggestedWarranty = rma.autoDecision?.warranty;

  return (
    <Flex vertical gap={28}>
      <Group title="Why it is in the queue">
        <ul className="reason-list">{reasonsOf(rma).map((x) => <li key={x}><WarningOutlined /><span>{x}</span></li>)}</ul>
      </Group>

      <Group title="Request">
        <Kv rows={[
          ['Customer', rma.customerName],
          ['Organisation', proforma ? `PROFORMA contact ${rma.proformaId}` : rma.orgName],
          ['Email', rma.email],
          ['Country', rma.country],
          ['Product', <ProductCell key="product" product={product} />],
          ['Serial number', <SerialText key="serial" serial={rma.serial} />],
          ['Purchase date', rma.purchaseDate ? `${fmtDate(rma.purchaseDate)}${w.ageMonths !== null ? ` (${w.ageMonths} months; ${w.months}-month warranty)` : ''}` : 'Not given'],
          ['Work order requested', rma.workOrder],
          ['Fault', rma.faultDescription],
          ['Condition', rma.conditionComment ? `${rma.condition} - ${rma.conditionComment}` : rma.condition],
          ['Accessories', rma.accessories.join(', ') || 'None listed'],
          ['Raised', `${fmtDateTime(rma.createdAt)} by ${rma.raisedBy}, via the ${VIA[rma.raisedVia]}`],
        ]} />
      </Group>

      <Group title="Photos and videos">
        <MediaStrip items={rma.media} emptyText="No photos or videos with the request" />
      </Group>

      <Group title="Proof of purchase">
        <PopCheckView rma={rma} />
      </Group>

      <Group title="Automated checks">
        {checks.length ? (
          <Flex vertical gap={8}>
            {checks.map((c) => (
              <Flex key={c.id} gap={10} align="baseline">
                <CheckIcon pass={c.pass} />
                <span><b>{c.label}</b> <span className="muted">- {c.detail}</span></span>
              </Flex>
            ))}
          </Flex>
        ) : <span className="muted">No automated checks ran on this request.</span>}
      </Group>

      <Group title="Unit history for this serial">
        <UnitHistory serial={rma.serial} excludeId={rma.id} />
      </Group>

      <FuturePreview title="Likely spare parts for this fault" row={74}>
        {parts.length ? (
          <Flex vertical gap={8}>
            {parts.map((p) => {
              const s = seen(p.sku);
              const stock = p.stock[form.centreId] ?? 0;
              return (
                <Flex key={p.sku} justify="space-between" gap={12} wrap>
                  <span><span className="mono">{p.sku}</span> {p.desc} <span className="muted small">· found in {s.found} of {s.of} repairs of this model with a similar fault</span></span>
                  <span className="small nowrap">{stock > 0 ? `${stock} in stock at ${centre?.code || form.centreId}` : `None at ${centre?.code || form.centreId} - a parts order would be suggested`}</span>
                </Flex>
              );
            })}
          </Flex>
        ) : <span className="muted small">No spare parts are listed for this product yet.</span>}
      </FuturePreview>

      <div style={{ background: 'var(--ant-color-fill-quaternary)', borderRadius: 'var(--ds-radius-panel, 16px)', padding: screens.sm === false ? 14 : 20 }}>
        <Flex vertical gap={18}>
          <span className="eyebrow">Decision</span>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <FieldLabel hint="Correct it if the customer typed it wrong." required>Serial number</FieldLabel>
              <Input value={form.serial} onChange={(e) => set({ serial: e.target.value })} className="mono" status={serialError ? 'error' : undefined} />
              <FieldError show={!!serialError} text={serialError} />
              {d?.valid ? <div className="muted small" style={{ marginTop: 4 }}>{d.label} - product ID {d.pid}</div> : null}
              {d?.tba ? <div className="muted small" style={{ marginTop: 4 }}>Goods-in records the serial when the unit arrives.</div> : null}
              {match ? (
                <div className="small" style={{ marginTop: 4 }}>
                  <WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> This serial belongs to {match.name}.{' '}
                  <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => set({ productId: match.id })}>Use {match.name}</Button>
                </div>
              ) : null}
            </Col>
            <Col xs={24} md={12}>
              <FieldLabel hint="The brand follows the product." required>Product</FieldLabel>
              <Select showSearch={{ optionFilterProp: 'label' }} value={form.productId} onChange={(v) => set({ productId: v })} style={{ width: '100%' }}
                options={products().map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
              <div className="muted small" style={{ marginTop: 4 }}>Brand: {chosen?.brand || '-'}</div>
            </Col>
            <Col xs={24} md={12}>
              <FieldLabel hint="Where the unit is sent for repair." required>Service centre</FieldLabel>
              <Select value={form.centreId} onChange={(v) => set({ centreId: v })} style={{ width: '100%' }}
                options={db.centres.map((c) => ({ value: c.id, label: `${c.code} - ${c.name}` }))} />
              <div className="muted small" style={{ marginTop: 4 }}>
                Suggested for returns from {rma.country}: {centreById(suggestedCentre)?.code || suggestedCentre}
                {form.centreId !== suggestedCentre ? <> <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => set({ centreId: suggestedCentre })}>Use it</Button></> : null}
              </div>
            </Col>
            <Col xs={24} md={12}>
              <FieldLabel hint="Repair, replace, credit or estimate." required>Work order</FieldLabel>
              <Select<WorkOrder> value={form.workOrder} onChange={(v) => set({ workOrder: v })} style={{ width: '100%' }} status={woError ? 'error' : undefined}
                options={WORK_ORDERS.map((x) => ({ value: x, label: x, disabled: proforma && x === 'Credit', title: proforma && x === 'Credit' ? 'Not available for PROFORMA contacts' : undefined }))} />
              <FieldError show={!!woError} text={woError} />
            </Col>
            <Col xs={24}>
              <FieldLabel hint="Decides who pays for the repair." required>Warranty</FieldLabel>
              <Segmented<Warranty> value={form.warranty} onChange={(v) => set({ warranty: v })}
                orientation={screens.sm === false ? 'vertical' : 'horizontal'}
                options={[{ value: 'Warranty', label: 'Warranty' }, { value: 'GOGW', label: 'Goodwill (GOGW)' }, { value: 'Cost Estimate', label: 'Cost estimate' }]} />
              <div className="muted small" style={{ marginTop: 6 }}>
                {WARRANTY_LABEL[form.warranty]}{suggestedWarranty && suggestedWarranty !== form.warranty ? ` · the checks suggested: ${WARRANTY_LABEL[suggestedWarranty]}` : ''}
              </div>
            </Col>
          </Row>
          {changes.length ? (
            <div>
              <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Corrections, logged on the RMA</div>
              <ul className="reason-list">{changes.map((c) => <li key={c}><EditOutlined style={{ color: 'var(--ant-color-primary)' }} /><span>{c}</span></li>)}</ul>
            </div>
          ) : null}
          <span><UserOutlined /> Reviewed by <b>{me?.name}</b> <span className="muted small">· filled in automatically</span></span>
        </Flex>
      </div>
    </Flex>
  );
}

/** Field checks and the list of corrections for the current form. */
function assess(rma: Rma, f: ReviewForm, productName: (id: string) => string | undefined, centreCode: (id: string) => string | undefined) {
  const d = decodeSerial(f.serial);
  const serialError = !f.serial.trim() ? 'Enter the serial from the unit label, or TBA.'
    : d?.valid || d?.tba ? null : 'Not in the inMusic serial format. Use the characters on the unit label, for example (21)B5 2509 2670 00066, or TBA.';
  const woError = rma.proformaId && f.workOrder === 'Credit' ? 'Credit is not available for PROFORMA contacts. Choose Replace or Repair.' : null;
  const changes: string[] = [];
  if (normSerial(f.serial) !== normSerial(rma.serial)) changes.push(`Serial ${prettySerial(rma.serial)} -> ${prettySerial(normSerial(f.serial))}`);
  if (f.productId !== rma.productId) changes.push(`Product ${rma.productName} -> ${productName(f.productId) || f.productId}`);
  if (f.centreId !== rma.serviceCentreId) changes.push(`Service centre ${centreCode(rma.serviceCentreId) || rma.serviceCentreId} -> ${centreCode(f.centreId) || f.centreId}`);
  return { serialError, woError, changes };
}

export default function ApprovalQueue() {
  const { rmas, productById, centreById, orgById, approveRma, declineRma } = useStore();
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const nav = useNavigate();
  const loc = useLocation();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState<ReviewForm | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [doc, setDoc] = useState<'rma' | 'label' | null>(null);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);

  const pending = rmas().filter((r) => r.status === 'PENDING').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const id = params.get('id');
  const rma = id ? rmas().find((r) => r.id === id) : undefined;
  const fromList = !!(loc.state as { fromList?: boolean } | null)?.fromList;
  const current = rma ? (form?.id === rma.id ? form : initForm(rma)) : null;
  const set = (p: Partial<ReviewForm>) => { if (current) setForm({ ...current, ...p }); };
  const next = pending.find((r) => r.id !== id);

  const open = (rid: string) => { setDone(null); setParams({ id: rid }, { state: { fromList: true } }); };
  const goNext = (rid: string) => { setDone(null); setParams({ id: rid }, { replace: true, state: { fromList: true } }); };
  const close = () => { setDone(null); if (fromList) nav(-1); else setParams({}, { replace: true }); };

  const checks = rma && current ? assess(rma, current, (x) => productById(x)?.name, (x) => centreById(x)?.code) : null;
  const block = checks?.serialError ? 'Fix the serial number first' : checks?.woError ? 'Choose a work order other than Credit' : '';
  const labelEligible = !!orgById(rma?.orgId)?.labelEligible;

  const approve = () => {
    if (!rma || !current || block) return;
    const p = productById(current.productId);
    const patch: Partial<Rma> = {};
    if (normSerial(current.serial) !== normSerial(rma.serial)) patch.serial = normSerial(current.serial);
    if (p && p.id !== rma.productId) Object.assign(patch, { productId: p.id, productName: p.name, brand: p.brand });
    if (current.centreId !== rma.serviceCentreId) patch.serviceCentreId = current.centreId;
    const no = approveRma(rma.id, { warranty: current.warranty, workOrder: current.workOrder, patch, changes: checks?.changes || [] });
    message.success(`${rma.reqNo} approved - ${no} issued and the customer emailed`);
    setDone({ id: rma.id, outcome: 'approved', no });
  };
  const openDecline = () => { setReason(''); setNote(''); setTried(false); setDeclineOpen(true); };
  const submitDecline = () => {
    if (!rma) return;
    if (!reason || (reason === OTHER && !note.trim())) { setTried(true); return; }
    declineRma(rma.id, reason, note.trim());
    message.success(`${rma.reqNo} declined - the customer is emailed the reason`);
    setDeclineOpen(false);
    setDone({ id: rma.id, outcome: 'declined', no: null, reason });
  };

  const isDone = !!rma && done?.id === rma.id;
  const nextButton = next
    ? <Button key="next" type="primary" onClick={() => goNext(next.id)}>Next request ({pending.filter((r) => r.id !== id).length} left)</Button>
    : <Button key="back" type="primary" onClick={close}>Back to the queue</Button>;

  let body: ReactNode = null;
  if (!id) body = null;
  else if (!rma) {
    body = <Result status="404" title="Request not found" subTitle="It may have gone when the demo data was reset." extra={<Button type="primary" onClick={close}>Back to the queue</Button>} />;
  } else if (isDone && done) {
    body = done.outcome === 'approved' ? (
      <Result status="success" title={`${done.no} issued`}
        subTitle={`${rma.customerName} was emailed the RMA document${rma.courierLabel ? ' and the courier label' : ''}${rma.ticketNo ? `, and Freshdesk ticket #${rma.ticketNo} has the new RMA number` : ''}.`}
        extra={[
          <Button key="doc" icon={<FilePdfOutlined />} onClick={() => setDoc('rma')}>RMA document</Button>,
          rma.courierLabel ? <Button key="label" icon={<TruckOutlined />} onClick={() => setDoc('label')}>Courier label</Button> : null,
          <Button key="open" onClick={() => nav(`/rmas/${rma.id}`)}>Open the RMA</Button>,
          nextButton,
        ]} />
    ) : (
      <Result status="info" title={`${rma.reqNo} declined`}
        subTitle={`${rma.customerName} is emailed the reason: ${done.reason}.`}
        extra={[<Button key="open" onClick={() => nav(`/rmas/${rma.id}`)}>Open the request</Button>, nextButton]} />
    );
  } else if (rma.status !== 'PENDING') {
    body = (
      <Result status="info" title={`${rma.rmaNo || rma.reqNo} already has a decision`} subTitle={`It is ${STATUS[rma.status].label}.`}
        extra={[<Button key="open" onClick={() => nav(`/rmas/${rma.id}`)}>Open the RMA</Button>, nextButton]} />
    );
  } else if (current) {
    body = <ReviewBody rma={rma} form={current} set={set} />;
  }

  const showFooter = !!rma && rma.status === 'PENDING' && !isDone;

  return (
    <div>
      <PageHeader title="Approval queue"
        desc="Requests the automatic checks could not approve, oldest first. Open one to check it, correct it and decide."
        extra={
          <Tooltip title={pending.length ? undefined : 'The queue is empty'}>
            <Button type="primary" disabled={!pending.length} onClick={() => pending[0] && open(pending[0].id)}>Review oldest request</Button>
          </Tooltip>
        } />

      {pending.length ? (
        <Card title={`Waiting for a decision (${pending.length})`} extra={<span className="muted small">Oldest first</span>}>
          <Row gutter={16} className="hide-sm muted small" style={{ paddingInline: 8, marginBottom: 4 }}>
            <Col md={8} xl={7}>Request</Col>
            <Col md={9} xl={10}>Why it is here</Col>
            <Col md={4} xl={4}>Proof of purchase</Col>
            <Col md={3} xl={3} style={{ textAlign: 'right' }}>Waiting</Col>
          </Row>
          <Flex vertical>
            {pending.map((r, i) => (
              <div key={r.id} style={i ? { borderTop: '1px solid var(--ant-color-border-secondary)' } : undefined}>
                <QueueRow rma={r} onOpen={() => open(r.id)} />
              </div>
            ))}
          </Flex>
        </Card>
      ) : (
        <Card>
          <EmptyState text="The queue is empty: every request has a decision. Requests that fail the automatic checks land here."
            action={<Button onClick={() => nav('/rmas')}>Open RMA lookup</Button>} />
        </Card>
      )}

      <Drawer open={!!id} onClose={close} size={screens.md === false ? '100%' : 880} destroyOnHidden
        title={rma ? <Flex component="span" gap={10} align="center" wrap>Review {rma.reqNo} <RmaStatus status={rma.status} /></Flex> : 'Review'}
        footer={showFooter ? (
          <Flex justify="space-between" align="center" gap={12} wrap>
            <span className="muted small"><MailOutlined /> Approving issues the RMA number, the PDF{labelEligible ? ' and label' : ''}, and emails the customer</span>
            <Flex gap={8}>
              <Button danger onClick={openDecline}>Decline</Button>
              <Tooltip title={block || undefined}>
                <Button type="primary" disabled={!!block} onClick={approve}>Approve and issue RMA</Button>
              </Tooltip>
            </Flex>
          </Flex>
        ) : null}>
        {body}
      </Drawer>

      <Modal open={declineOpen} onCancel={() => setDeclineOpen(false)} onOk={submitDecline} destroyOnHidden
        title={rma ? `Decline ${rma.reqNo}?` : 'Decline request'} okText="Decline request" okButtonProps={{ danger: true }}>
        <Flex vertical gap={16}>
          <div>
            <FieldLabel hint="The customer sees it in the email." required>Reason</FieldLabel>
            <Select value={reason || undefined} onChange={setReason} placeholder="Choose the reason the customer sees" style={{ width: '100%' }}
              status={tried && !reason ? 'error' : undefined} options={DECLINE_REASONS.map((x) => ({ value: x, label: x }))} />
            <FieldError show={tried && !reason} text="Choose a reason: the customer sees it in the email." />
          </div>
          <div>
            <FieldLabel hint="Added to the email. Needed when the reason is Other." required={reason === OTHER} optional={reason !== OTHER}>Note to the customer</FieldLabel>
            <Input.TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)}
              status={tried && reason === OTHER && !note.trim() ? 'error' : undefined}
              placeholder="For example: what the customer can do instead" />
            <FieldError show={tried && reason === OTHER && !note.trim()} text="Explain the reason in the note when you choose Other." />
          </div>
          <span className="muted small"><MailOutlined /> The customer is emailed the reason{rma?.ticketNo ? ` through Freshdesk ticket #${rma.ticketNo}` : ''}.</span>
        </Flex>
      </Modal>

      <RmaDocumentModal rma={rma} open={!!doc} kind={doc || 'rma'} onClose={() => setDoc(null)} />
    </div>
  );
}
