// Bulk RMA upload: a CSV of returns, every line checked like a single request, then created in one go with a summary.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, App, Button, Card, Col, Flex, Result, Row, Select, Tooltip, Upload } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DownloadOutlined, InboxOutlined, FileTextOutlined, CheckCircleOutlined, ExclamationCircleOutlined, CloseCircleOutlined, ArrowRightOutlined,
} from '@ant-design/icons';
import { useStore, type RequestForm } from '../../store/StoreContext';
import { isEmbargoed, orgOf } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import StatusCount from '../../design/base/components/StatusCount';
import StatusTag, { type StatusMap } from '../../design/base/components/StatusTag';
import { EmptyState, FieldLabel, PageHeader, ProductCell, SerialText, PhoneTable } from '../../components/common';
import { RmaDocumentModal } from '../../components/rma';
import { CONDITIONS, RETURN_ACCESSORIES, WORK_ORDERS } from '../../data/constants';
import type { Condition, Organisation, Product, WorkOrder } from '../../data/types';
import { BULK_TEMPLATE_HEADER, downloadText, parseCsv, toCsv } from '../../lib/csv';
import { checkPop, evaluateRequest, productBySerial, warrantyFor } from '../../lib/rules';
import { decodeSerial, makeSerial } from '../../lib/serial';
import { dayjs, plural } from '../../lib/format';

type Outcome = 'approved' | 'review' | 'rejected';
const OUTCOME: StatusMap = {
  approved: { label: 'Approved at once', color: 'success' },
  review: { label: 'CX review', color: 'warning' },
  rejected: { label: 'Cannot submit', color: 'error' },
};

interface Line {
  line: number;
  ref: string;
  product: Product | null;
  sku: string;
  serial: string;
  outcome: Outcome;
  /** For review: why a CX agent decides. For rejected: what to fix in the file. */
  reasons: string[];
  form: RequestForm | null;
}
interface DoneLine { line: Line; outcome: Outcome; rmaId: string | null; number: string | null; reasons: string[] }

const clamp2 = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' };
const isoDaysAgo = (d: number) => dayjs().subtract(d, 'day').format('YYYY-MM-DD');

function allowedProducts(products: Product[], org: Organisation | null) {
  return products.filter((p) => (!org || org.brands.includes(p.brand)) && !isEmbargoed(p.embargoDate));
}

/** Example lines with real SKUs and serials from the product data: the first 2 go into the template, all 7 into the sample. */
function exampleRows(allowed: Product[], org: Organisation | null): Record<string, string>[] {
  if (!allowed.length) return [];
  const [p1, p2 = p1, p3 = p1] = allowed;
  const store = org?.stores[0]?.name || '';
  const row = (r: Partial<Record<string, string>>) => Object.fromEntries(BULK_TEMPLATE_HEADER.map((h) => [h, r[h] || '']));
  return [
    row({ customer_ref: 'CUST-24801', store, serial_number: makeSerial(p1.pid, 5, 10231), product_sku: p1.sku, purchase_date: isoDaysAgo(120), fault_description: 'No power when switched on, PSU tested and fine', condition: 'Used', condition_comment: 'Light scuffs on the top panel', accessories: 'PSU / power cable;USB cable', work_order: 'Repair', pop_file: 'receipt-CUST-24801.pdf' }),
    row({ customer_ref: 'CUST-24802', store, serial_number: makeSerial(p2.pid, 3, 20417), product_sku: p2.sku, purchase_date: isoDaysAgo(60), fault_description: 'Left jog wheel does not respond', condition: 'Slightly Used', condition_comment: 'Box opened, used twice', accessories: 'Complete package contents (from new)', work_order: 'Repair', pop_file: 'receipt-CUST-24802.pdf' }),
    row({ customer_ref: 'CUST-24803', store, serial_number: 'TBA', product_sku: p3.sku, purchase_date: isoDaysAgo(180), fault_description: 'Screen flickers after ten minutes of use', condition: 'Used', condition_comment: 'Normal wear', accessories: 'PSU / power cable', work_order: 'Repair', pop_file: 'receipt-CUST-24803.pdf' }),
    row({ customer_ref: 'CUST-24804', store, serial_number: makeSerial(p1.pid, 7, 30588), product_sku: p1.sku, purchase_date: isoDaysAgo(150), fault_description: 'Pads 3 and 7 do not trigger', condition: 'Used', condition_comment: 'Pads worn', accessories: 'USB cable', work_order: 'Repair', pop_file: 'receipt-CUST-24804-edited.pdf' }),
    row({ customer_ref: 'CUST-24805', store, serial_number: makeSerial(p2.pid, 40, 41120), product_sku: p2.sku, purchase_date: isoDaysAgo(1150), fault_description: 'Crackling audio on the master output', condition: 'Heavily Used', condition_comment: 'Worn faders, stickers on the top', accessories: 'No accessories', work_order: 'Estimate', pop_file: 'receipt-CUST-24805.pdf' }),
    row({ customer_ref: 'CUST-24806', store, serial_number: makeSerial(p3.pid, 4, 52093), product_sku: p3.sku, purchase_date: isoDaysAgo(90), fault_description: 'Dropped in transit, case cracked', condition: 'Damaged', condition_comment: 'Cracked front corner', accessories: 'Case', work_order: 'Repair', pop_file: 'receipt-CUST-24806.pdf' }),
    row({ customer_ref: 'CUST-24807', store, serial_number: 'B5-2611-77', product_sku: '', purchase_date: isoDaysAgo(30), fault_description: '', condition: 'Fine', condition_comment: '', accessories: 'Gig bag', work_order: 'Repair', pop_file: '' }),
  ];
}

const toCsvText = (rows: Record<string, string>[]) => toCsv(rows, BULK_TEMPLATE_HEADER.map((h) => ({ label: h, get: (r: Record<string, string>) => r[h] })));

function validateLine(raw: Record<string, string>, index: number, ctx: { org: Organisation; allowed: Product[]; all: Product[]; partner: boolean }): Line {
  const get = (k: string) => (raw[k] || '').trim();
  const fix: string[] = [];
  const ref = get('customer_ref');
  if (!ref) fix.push('customer_ref is empty: add your reference for this customer');

  const storeText = get('store');
  const store = ctx.org.stores.find((s) => s.id.toLowerCase() === storeText.toLowerCase() || s.name.toLowerCase() === storeText.toLowerCase()) || (storeText ? null : ctx.org.stores[0] || null);
  if (storeText && !store) fix.push(`store "${storeText}" is not one of your stores (${ctx.org.stores.map((s) => s.name).join(', ') || 'none set up'})`);

  const serialText = get('serial_number');
  const decoded = decodeSerial(serialText);
  if (!serialText) fix.push('serial_number is empty: enter the serial, or TBA if it is unknown');
  else if (!decoded?.tba && !decoded?.valid) fix.push(`serial_number "${serialText}" is not an inMusic serial: check the label, or write TBA`);

  const skuText = get('product_sku');
  let product: Product | null = null;
  if (skuText) {
    const s = skuText.toLowerCase();
    const found = ctx.all.find((p) => p.sku.toLowerCase() === s || Object.values(p.sapSkus).some((x) => x.toLowerCase() === s)) || null;
    if (!found) fix.push(`product_sku "${skuText}" is not an inMusic SKU`);
    else if (!ctx.allowed.includes(found)) fix.push(`${found.brand} ${found.name} is not supplied to ${ctx.org.name}`);
    else product = found;
  } else if (decoded?.valid) {
    product = productBySerial(ctx.allowed, serialText);
    if (!product) fix.push('product_sku is empty and the serial does not match one of your products: add the SKU');
  } else fix.push('product_sku is empty: add the product SKU');

  const dateText = get('purchase_date');
  if (dateText && (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || !dayjs(dateText).isValid())) fix.push(`purchase_date "${dateText}" is not a date: use YYYY-MM-DD`);
  else if (dateText && dayjs(dateText).isAfter(dayjs(), 'day')) fix.push('purchase_date is in the future');

  if (!get('fault_description')) fix.push('fault_description is empty: describe the fault');
  const condText = get('condition');
  const condition = CONDITIONS.find((c) => c.toLowerCase() === condText.toLowerCase()) || null;
  if (!condition) fix.push(condText ? `condition "${condText}" is not one of: ${CONDITIONS.join(', ')}` : `condition is empty: use one of ${CONDITIONS.join(', ')}`);
  if (condition && condition !== 'Like New' && !get('condition_comment')) fix.push('condition_comment is empty: describe the wear or damage');

  const accText = get('accessories').split(/[;|]/).map((a) => a.trim()).filter(Boolean);
  const accessories = accText.map((a) => RETURN_ACCESSORIES.find((x) => x.toLowerCase() === a.toLowerCase()) || null);
  if (!accText.length) fix.push('accessories is empty: list what comes with the unit, or No accessories');
  accText.forEach((a, i) => { if (!accessories[i]) fix.push(`accessories "${a}" is not on the list in the template`); });

  const woText = get('work_order') || 'Repair';
  const workOrder = WORK_ORDERS.find((w) => w.toLowerCase() === woText.toLowerCase()) || null;
  if (!workOrder) fix.push(`work_order "${woText}" is not one of: ${WORK_ORDERS.join(', ')}`);

  const pop = get('pop_file');
  if (!pop && ctx.partner) fix.push('pop_file is empty: name the proof-of-purchase file');

  const base = { line: index + 2, ref: ref || '-', product, sku: skuText, serial: serialText };
  if (!fix.length && workOrder && workOrder !== 'Repair' && workOrder !== 'Estimate') {
    const w = warrantyFor({ country: ctx.org.country, purchaseDate: dateText || null, serial: serialText });
    if (w.inWarranty === false) fix.push(`out of warranty (${w.ageMonths} months): work_order must be Repair or Estimate`);
  }
  if (fix.length || !product || !condition || !workOrder) return { ...base, outcome: 'rejected', reasons: fix, form: null };

  const form: RequestForm = {
    orgId: ctx.org.id, proformaId: null, storeId: store?.id || null, customerRef: ref,
    customerName: store?.name || ctx.org.name, customerAddress: store ? store.address : ctx.org.billing,
    returnAddress: store ? store.address : ctx.org.billing, phone: ctx.org.phone, email: ctx.org.email, country: ctx.org.country,
    ticketNo: null, serial: decoded?.tba ? 'TBA' : serialText, productId: product.id, purchaseDate: dateText || null, popFile: pop || null,
    faultDescription: get('fault_description'), condition: condition as Condition, conditionComment: get('condition_comment'), soldAs: 'New',
    accessories: accessories.filter((a): a is string => !!a), media: [], workOrder: workOrder as WorkOrder, notes: '', via: 'bulk',
  };
  const ev = evaluateRequest({
    org: ctx.org, proforma: false, country: form.country, serial: form.serial, productId: form.productId, purchaseDate: form.purchaseDate,
    popFile: form.popFile, popCheck: form.popFile ? checkPop(form.popFile) : null, workOrder: form.workOrder, condition: form.condition,
  }, ctx.all);
  if (ev.decision === 'denied') return { ...base, outcome: 'rejected', reasons: ev.reasons, form: null };
  return { ...base, outcome: ev.approved ? 'approved' : 'review', reasons: ev.reasons, form };
}

export default function BulkRma() {
  const { db, me, submitRma, rmaById } = useStore();
  const nav = useNavigate();
  const { message, modal } = App.useApp();
  const { gap } = useDesign();
  const partner = me?.role === 'retailer';
  const [pickedOrg, setPickedOrg] = useState<string | null>(null);
  const org = partner ? orgOf(db, me) : db.orgs.find((o) => o.id === pickedOrg) || null;
  const [file, setFile] = useState<{ name: string; rows: Record<string, string>[]; missing: string[] } | null>(null);
  const [filter, setFilter] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ fileName: string; orgName: string; lines: DoneLine[] } | null>(null);
  const [doc, setDoc] = useState<string | null>(null);

  const allowed = useMemo(() => allowedProducts(db.products, org), [db.products, org]);
  const lines = useMemo(() => (org && file && !file.missing.length
    ? file.rows.map((r, i) => validateLine(r, i, { org, allowed, all: db.products, partner }))
    : []), [org, file, allowed, db.products, partner]);
  const count = (o: Outcome) => lines.filter((l) => l.outcome === o).length;
  const submittable = lines.filter((l) => l.outcome !== 'rejected');
  const shown = filter ? lines.filter((l) => l.outcome === filter) : lines;

  const retailOrgs = db.orgs.filter((o) => o.type === 'retailer').sort((a, b) => a.name.localeCompare(b.name));
  const orgReady = !!org && org.returnRights && org.status === 'active';
  const notReadyWhy = !org ? 'Pick the retail partner first.' : !org.returnRights ? `${org.name} has no return rights.` : `${org.name} is ${org.status}.`;

  const load = (name: string, text: string) => {
    const rows = parseCsv(text);
    const header = rows.length ? Object.keys(rows[0]) : [];
    const missing = rows.length ? BULK_TEMPLATE_HEADER.filter((h) => h !== 'store' && !header.includes(h)) : [];
    setFile({ name, rows, missing });
    setFilter(null);
    setDone(null);
    if (!rows.length) message.error(`${name} has no lines under the header row`);
    else if (missing.length) message.error(`${name} is missing ${plural(missing.length, 'column')}`);
    else message.success(`${name} read: ${plural(rows.length, 'line')} checked`);
  };

  const downloadTemplate = () => {
    const rows = exampleRows(allowed.length ? allowed : allowedProducts(db.products, null), org).slice(0, 2);
    downloadText('inmusic-bulk-rma-template.csv', toCsvText(rows));
    message.success('Template inmusic-bulk-rma-template.csv downloaded with 2 example lines');
  };
  const loadSample = () => load('sample-bulk-returns.csv', toCsvText(exampleRows(allowed, org)));

  const submit = () => {
    if (!org || !file) return;
    const a = count('approved');
    const r = count('review');
    const x = count('rejected');
    modal.confirm({
      title: `Submit ${plural(submittable.length, 'RMA request')} for ${org.name}?`,
      content: (
        <div>
          {a ? <p style={{ margin: '0 0 4px' }}>{plural(a, 'request')} {a === 1 ? 'is' : 'are'} approved at once: RMA numbers, paperwork and the approval email go out straight away.</p> : null}
          {r ? <p style={{ margin: '0 0 4px' }}>{plural(r, 'request')} {r === 1 ? 'goes' : 'go'} to a CX agent for a decision.</p> : null}
          {x ? <p style={{ margin: 0 }}>{plural(x, 'line')} that cannot be submitted {x === 1 ? 'is' : 'are'} left out.</p> : null}
        </div>
      ),
      okText: `Submit ${plural(submittable.length, 'request')}`,
      onOk: () => new Promise<void>((resolve) => {
        setBusy(true);
        setTimeout(() => {
          const results: DoneLine[] = lines.map((l) => {
            if (l.outcome === 'rejected' || !l.form) return { line: l, outcome: 'rejected', rmaId: null, number: null, reasons: l.reasons };
            const res = submitRma(l.form);
            if (!res.rma) return { line: l, outcome: 'rejected', rmaId: null, number: null, reasons: res.evaluation.reasons };
            return {
              line: l, outcome: res.evaluation.approved ? 'approved' : 'review', rmaId: res.rma.id,
              number: res.rma.rmaNo || res.rma.reqNo, reasons: res.evaluation.reasons,
            };
          });
          const ok = results.filter((d) => d.outcome === 'approved').length;
          const rev = results.filter((d) => d.outcome === 'review').length;
          setDone({ fileName: file.name, orgName: org.name, lines: results });
          setFile(null);
          setBusy(false);
          message.success(`${plural(ok + rev, 'RMA request')} created from ${file.name}: ${ok} approved, ${rev} sent for review`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          resolve();
        }, 500);
      }),
    });
  };

  const downloadSummary = () => {
    if (!done) return;
    const label = { approved: 'Approved', review: 'Sent for review', rejected: 'Not submitted' };
    const csv = toCsv(done.lines, [
      { label: 'line', get: (d) => d.line.line },
      { label: 'customer_ref', get: (d) => d.line.ref },
      { label: 'product', get: (d) => (d.line.product ? `${d.line.product.brand} ${d.line.product.name}` : d.line.sku) },
      { label: 'serial_number', get: (d) => d.line.serial },
      { label: 'result', get: (d) => label[d.outcome] },
      { label: 'rma_or_request_number', get: (d) => d.number || '' },
      { label: 'reasons_or_fixes', get: (d) => d.reasons.join('; ') },
    ]);
    const name = `bulk-summary-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`;
    downloadText(name, csv);
    message.success(`Summary ${name} downloaded`);
  };

  const columns: ColumnsType<Line> = [
    { title: 'Line', key: 'line', width: 64, render: (_, l) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{l.line}</span> },
    { title: 'Your ref', key: 'ref', width: 130, render: (_, l) => <span className="nowrap small">{l.ref}</span> },
    { title: 'Product', key: 'product', width: 210, render: (_, l) => (l.product ? <ProductCell product={l.product} /> : <span className="muted small">{l.sku || 'No SKU'}</span>) },
    { title: 'Serial', key: 'serial', width: 190, render: (_, l) => (l.serial ? <SerialText serial={l.serial} /> : <span className="muted small">empty</span>) },
    { title: 'Outcome', key: 'outcome', width: 150, render: (_, l) => <span className="status-pill"><StatusTag status={l.outcome} map={OUTCOME} /></span> },
    {
      title: 'Reasons', key: 'reasons', width: 270,
      render: (_, l) => (l.reasons.length
        ? <Tooltip title={l.reasons.join('; ')}><div className="small" style={clamp2}>{l.reasons.join('; ')}</div></Tooltip>
        : <span className="muted small">Passes every check</span>),
    },
  ];

  const header = (
    <PageHeader
      title="Bulk upload (CSV)"
      desc="Raise many RMAs at once from a CSV file. Every line gets the same checks as a single request: lines that pass are approved at once, the rest go to a CX agent."
      extra={<Button icon={<DownloadOutlined />} onClick={downloadTemplate}>Download template</Button>}
    />
  );

  // ---------------------------------------------------------------- after submit: the summary report
  if (done) {
    const by = (o: Outcome) => done.lines.filter((d) => d.outcome === o);
    const approved = by('approved');
    const review = by('review');
    const rejected = by('rejected');
    const docRma = rmaById(doc);
    return (
      <div>
        {header}
        <Flex vertical gap={24}>
          <Card>
            <Result status="success" style={{ padding: '16px 0' }}
              title={`${plural(approved.length + review.length, 'RMA request')} created for ${done.orgName}`}
              subTitle={`From ${done.fileName}: ${approved.length} approved at once, ${review.length} sent to a CX agent, ${plural(rejected.length, 'line')} not submitted.`}
              extra={[
                <Button key="csv" icon={<DownloadOutlined />} onClick={downloadSummary}>Download summary (CSV)</Button>,
                <Button key="again" onClick={() => setDone(null)}>Upload another file</Button>,
                <Button key="list" type="primary" onClick={() => nav('/rmas')}>{partner ? 'Go to My RMAs' : 'Go to RMA lookup'}</Button>,
              ]} />
          </Card>

          <Card title={<span><CheckCircleOutlined style={{ color: 'var(--ant-color-success)' }} /> Approved at once ({approved.length})</span>}
            extra={<span className="muted small">Paperwork and approval email sent</span>}>
            {approved.length ? (
              <Flex vertical gap={4}>
                {approved.map((d) => (
                  <Flex key={d.line.line} justify="space-between" align="center" gap={12} wrap className="clickable-row" onClick={() => d.rmaId && nav(`/rmas/${d.rmaId}`)}>
                    <span><b>{d.number}</b> <span className="muted small">· line {d.line.line} · {d.line.ref} · {d.line.product?.name}</span></span>
                    <Flex gap={8}>
                      <Button size="small" onClick={(e) => { e.stopPropagation(); setDoc(d.rmaId); }}>View RMA document</Button>
                      <Button size="small" type="link" onClick={(e) => { e.stopPropagation(); if (d.rmaId) nav(`/rmas/${d.rmaId}`); }}>Open <ArrowRightOutlined /></Button>
                    </Flex>
                  </Flex>
                ))}
              </Flex>
            ) : <EmptyState text="No line was approved at once." />}
          </Card>

          <Card title={<span><ExclamationCircleOutlined style={{ color: 'var(--ant-color-warning)' }} /> Sent for review ({review.length})</span>}
            extra={<span className="muted small">A CX agent decides; you are emailed</span>}>
            {review.length ? (
              <Flex vertical gap={10}>
                {review.map((d) => (
                  <div key={d.line.line} className="clickable-row" onClick={() => d.rmaId && nav(`/rmas/${d.rmaId}`)}>
                    <div><b>{d.number}</b> <span className="muted small">· line {d.line.line} · {d.line.ref} · {d.line.product?.name}</span></div>
                    <ul className="reason-list small" style={{ marginTop: 4 }}>
                      {d.reasons.map((r) => <li key={r}><ExclamationCircleOutlined /> {r}</li>)}
                    </ul>
                  </div>
                ))}
              </Flex>
            ) : <EmptyState text="No line needed a review." />}
          </Card>

          <Card title={<span><CloseCircleOutlined style={{ color: 'var(--ant-color-error)' }} /> Not submitted ({rejected.length})</span>}
            extra={<span className="muted small">Fix these in the file and upload them again</span>}>
            {rejected.length ? (
              <Flex vertical gap={10}>
                {rejected.map((d) => (
                  <div key={d.line.line}>
                    <div><b>Line {d.line.line}</b> <span className="muted small">· {d.line.ref}{d.line.sku ? ` · ${d.line.sku}` : ''}</span></div>
                    <ul className="reason-list small" style={{ marginTop: 4 }}>
                      {d.reasons.map((r) => <li key={r}><CloseCircleOutlined style={{ color: 'var(--ant-color-error)' }} /> {r}</li>)}
                    </ul>
                  </div>
                ))}
              </Flex>
            ) : <EmptyState text="Every line was submitted." />}
          </Card>
        </Flex>
        <RmaDocumentModal rma={docRma} open={!!docRma} onClose={() => setDoc(null)} />
      </div>
    );
  }

  // ---------------------------------------------------------------- upload and preview
  return (
    <div>
      {header}
      <Flex vertical gap={24}>
        {!partner ? (
          <Card title="Raise for">
            <Row gutter={[gap, 12]} align="bottom">
              <Col xs={24} md={14}>
                <FieldLabel required hint="The lines are raised for this partner and checked against its brands and rights.">Retail partner</FieldLabel>
                <Select showSearch={{ optionFilterProp: 'label' }} style={{ width: '100%' }} placeholder="Pick a retail partner" value={pickedOrg || undefined}
                  onChange={(v: string) => setPickedOrg(v)}
                  options={retailOrgs.map((o) => ({
                    value: o.id, label: `${o.name} (${o.country})`, disabled: !o.returnRights || o.status !== 'active',
                    title: !o.returnRights ? 'No return rights' : o.status !== 'active' ? `Organisation ${o.status}` : undefined,
                  }))} />
              </Col>
              <Col xs={24} md={10}>
                {org ? (
                  <span className="small muted">
                    {org.repairRights ? 'Repair rights on: lines that pass are approved at once.' : 'No repair rights: every line goes to a CX agent.'}
                  </span>
                ) : null}
              </Col>
            </Row>
          </Card>
        ) : null}

        <Card title="Your file" extra={file ? <span className="muted small"><FileTextOutlined /> {file.name}</span> : null}>
          <Flex vertical gap={12}>
            <Tooltip title={orgReady ? undefined : notReadyWhy}>
              <div>
                <Upload.Dragger accept=".csv,text/csv" multiple={false} showUploadList={false} disabled={!orgReady}
                  beforeUpload={(f) => { f.text().then((t) => load(f.name, t)).catch(() => message.error(`${f.name} could not be read. Save it as CSV (UTF-8) and try again.`)); return Upload.LIST_IGNORE; }}>
                  <p className="ant-upload-drag-icon"><InboxOutlined /></p>
                  <p className="ant-upload-text">Drop your CSV file here, or click to choose it</p>
                  <p className="ant-upload-hint">One return per line, in the columns of the template. Up to 500 lines.</p>
                </Upload.Dragger>
              </div>
            </Tooltip>
            <Flex justify="space-between" align="center" gap={8} wrap>
              <span className="muted small">No file at hand? The sample has 7 lines with every outcome, including one that cannot be submitted.</span>
              <Tooltip title={orgReady ? undefined : notReadyWhy}>
                <Button icon={<FileTextOutlined />} onClick={loadSample} disabled={!orgReady}>Use a sample file</Button>
              </Tooltip>
            </Flex>
            {file && file.missing.length ? (
              <Alert type="error" showIcon title={`${file.name} is missing ${plural(file.missing.length, 'column')}: ${file.missing.join(', ')}`}
                description="Download the template, copy your lines into it and upload it again."
                action={<Button size="small" onClick={downloadTemplate}>Download template</Button>} />
            ) : null}
            {file && !file.rows.length ? (
              <Alert type="error" showIcon title={`${file.name} has no lines under the header row`}
                description="Add one return per line under the column names, then upload it again." />
            ) : null}
          </Flex>
        </Card>

        {lines.length ? (
          <>
            <Row gutter={[gap, gap]}>
              {(['approved', 'review', 'rejected'] as Outcome[]).map((o) => (
                <Col xs={24} sm={8} key={o}>
                  <StatusCount label={String(OUTCOME[o].label)} value={count(o)} active={filter === o}
                    tone={o === 'approved' ? 'success' : o === 'review' ? 'warning' : 'error'}
                    hint={o === 'approved' ? 'Pass every check' : o === 'review' ? 'A CX agent decides' : 'Fix in the file and upload again'}
                    onClick={() => setFilter(filter === o ? null : o)} />
                </Col>
              ))}
            </Row>

            <Card title={`Preview: ${plural(lines.length, 'line')}`} extra={filter ? <Button type="link" onClick={() => setFilter(null)}>Show all lines</Button> : null}>
              <PhoneTable<Line> keep={['line', 'product', 'outcome']} rowKey="line" columns={columns} dataSource={shown} size="middle" scroll={{ x: 'max-content' }}
                pagination={shown.length > 10 ? { pageSize: 10, showSizeChanger: false } : false} />
            </Card>

            <Card title="When you submit">
              <ul className="reason-list" style={{ gap: 6 }}>
                <li><CheckCircleOutlined style={{ color: 'var(--ant-color-success)' }} /> A Freshdesk ticket is created for every submitted line.</li>
                {count('approved') ? (
                  <li><CheckCircleOutlined style={{ color: 'var(--ant-color-success)' }} /> {plural(count('approved'), 'approved line')} {count('approved') === 1 ? 'gets' : 'get'} an RMA number, a PDF with QR code and barcode{org?.labelEligible ? ', a paid courier label' : ''} and the "RMA Approved" email to {org?.email}.</li>
                ) : null}
                {count('review') ? <li><ExclamationCircleOutlined /> {plural(count('review'), 'line')} {count('review') === 1 ? 'goes' : 'go'} to a CX agent; you are emailed when each is decided.</li> : null}
                {count('rejected') ? <li><CloseCircleOutlined style={{ color: 'var(--ant-color-error)' }} /> {plural(count('rejected'), 'line')} {count('rejected') === 1 ? 'is' : 'are'} left out. The summary says what to fix.</li> : null}
              </ul>
              <Flex justify="flex-end" style={{ marginTop: 16 }}>
                <Tooltip title={submittable.length ? undefined : 'No line can be submitted. Fix the file and upload it again.'}>
                  <Button type="primary" size="large" loading={busy} disabled={!submittable.length} onClick={submit}>
                    Submit {plural(submittable.length, 'line')}
                  </Button>
                </Tooltip>
              </Flex>
            </Card>
          </>
        ) : null}
      </Flex>
    </div>
  );
}
