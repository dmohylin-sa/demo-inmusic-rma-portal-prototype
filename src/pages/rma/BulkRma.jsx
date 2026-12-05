import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Row, Col, Flex, Card, Button, Upload, Table, Select, Space, Alert, Tag, App as AntdApp } from 'antd';
import {
  DownloadOutlined, InboxOutlined, ExperimentOutlined, SendOutlined, CheckCircleFilled, ClockCircleOutlined,
  CloseCircleFilled, ReloadOutlined, FileTextOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader } from '../../components/common.jsx';
import StageRail from '../../components/StageRail.jsx';
import MetricCard from '../../components/MetricCard.jsx';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import { CONDITIONS, WORK_ORDERS } from '../../data/constants.js';
import { evaluateRequest } from '../../lib/rules.js';
import { decodeSerial, makeSerial } from '../../lib/serial.js';
import { parseCsv, toCsv, downloadText, BULK_TEMPLATE_HEADER } from '../../lib/csv.js';
import { dayjs } from '../../lib/format.js';
import { G } from '../../theme.js';

const STEPS = [
  { key: 't', label: 'Download template' },
  { key: 'u', label: 'Upload CSV' },
  { key: 'p', label: 'Validate lines' },
  { key: 's', label: 'Summary report' },
];

const ymd = (daysAgo) => dayjs().subtract(daysAgo, 'day').format('YYYY-MM-DD');

function sampleRows(store) {
  return [
    { customer_ref: 'BULK-001', store, serial_number: makeSerial('2681', 4, 51234), product_sku: 'MPCONEPLUS', purchase_date: ymd(70), fault_description: 'Touchscreen unresponsive in the top-left corner', condition: 'Like New', condition_comment: '', accessories: 'Complete Package Contents (from new)', work_order: 'Repair', pop_file: 'INV-55120.pdf' },
    { customer_ref: 'BULK-002', store, serial_number: makeSerial('3154', 22, 18820), product_sku: 'PRIME4PLUS', purchase_date: ymd(610), fault_description: 'Left jog wheel loses touch detection', condition: 'Used', condition_comment: 'Club use, scuffed corners', accessories: 'PSU / Power Cable', work_order: 'Estimate', pop_file: 'INV-47002.pdf' },
    { customer_ref: 'BULK-003', store, serial_number: 'TBA', product_sku: 'RANEONE', purchase_date: ymd(120), fault_description: 'Platter motor grinding noise', condition: 'Slightly Used', condition_comment: 'Light wear', accessories: 'PSU / Power Cable; USB Cable', work_order: 'Repair', pop_file: 'INV-53310.pdf' },
    { customer_ref: 'BULK-004', store, serial_number: makeSerial('2410', 3, 77102), product_sku: 'MPKMINI3', purchase_date: ymd(40), fault_description: 'Keys 1-5 send no MIDI', condition: 'Like New', condition_comment: '', accessories: 'USB Cable', work_order: 'Repair', pop_file: 'INV-56001.pdf' },
    { customer_ref: 'BULK-005', store, serial_number: '(21)B52509999900012', product_sku: '', purchase_date: ymd(90), fault_description: 'No power', condition: 'Like New', condition_comment: '', accessories: 'No Accessories', work_order: 'Repair', pop_file: 'INV-54420.pdf' },
    { customer_ref: 'BULK-006', store, serial_number: makeSerial('6051', 5, 30455), product_sku: 'ELEVATE5MK2', purchase_date: ymd(100), fault_description: 'Right speaker crackles at low volume', condition: 'Slightly Used', condition_comment: 'Minor marks', accessories: 'PSU / Power Cable; Audio Cables', work_order: 'Repair', pop_file: '' },
  ];
}

export default function BulkRma() {
  const { state, me, accountById, submitRma } = useStore();
  const { message } = AntdApp.useApp();
  const nav = useNavigate();
  const { gap } = useDesign();
  const isAgent = me.role !== 'retailer';
  const [accountId, setAccountId] = useState(isAgent ? 'ACC-1001' : me.accountId);
  const [fileName, setFileName] = useState(null);
  const [rows, setRows] = useState(null);
  const [summary, setSummary] = useState(null);
  const account = accountById(accountId);

  const step = summary ? 3 : rows ? 2 : 1;

  const downloadTemplate = () => {
    const ex = sampleRows(account?.stores?.[0]?.name || '').slice(0, 2);
    const cols = BULK_TEMPLATE_HEADER.map((h) => ({ key: h, label: h }));
    downloadText('inmusic-bulk-rma-template.csv', toCsv(ex, cols));
    message.success('Template downloaded (2 example rows)');
  };

  const readFile = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result || ''));
      if (!parsed.length) { message.error('No lines found in the file'); return; }
      setRows(parsed);
      setFileName(file.name);
      setSummary(null);
      message.success(`${parsed.length} line(s) read from ${file.name}`);
    };
    reader.readAsText(file);
    return false;
  };
  const useSample = () => {
    setRows(sampleRows(account?.stores?.[0]?.name || ''));
    setFileName('sample-bulk-returns.csv');
    setSummary(null);
  };

  // Resolve and validate each line, then run it through the same rules as a manual request.
  const lines = useMemo(() => (rows || []).map((raw, i) => {
    const errors = [];
    const serialRaw = (raw.serial_number || '').trim();
    const tba = serialRaw.toUpperCase() === 'TBA';
    const dec = tba ? null : decodeSerial(serialRaw);
    let product = state.products.find((p) => p.sku.toLowerCase() === (raw.product_sku || '').trim().toLowerCase());
    if (!product && dec?.valid) product = state.products.find((p) => p.pid === dec.pid);
    if (!(raw.customer_ref || '').trim()) errors.push('customer_ref missing');
    if (!serialRaw) errors.push('serial_number missing (use TBA if unknown)');
    if (!product) errors.push('product could not be identified from product_sku or serial');
    if (!(raw.fault_description || '').trim()) errors.push('fault_description missing');
    const condition = (raw.condition || 'Like New').trim();
    if (!CONDITIONS.includes(condition)) errors.push(`condition "${condition}" is not a valid option`);
    else if (condition !== 'Like New' && !(raw.condition_comment || '').trim()) errors.push('condition_comment required for this condition');
    const workOrder = WORK_ORDERS.find((w) => w.toLowerCase() === (raw.work_order || 'Repair').trim().toLowerCase()) || null;
    if (!workOrder) errors.push(`work_order "${raw.work_order}" is not a valid option`);
    const pd = raw.purchase_date ? dayjs(raw.purchase_date) : null;
    if (raw.purchase_date && !pd.isValid()) errors.push('purchase_date is not a date');
    const store = account?.stores?.find((s) => s.name.toLowerCase() === (raw.store || '').trim().toLowerCase() || s.id === raw.store) || account?.stores?.[0];
    const form = {
      accountId: account?.id, storeLocation: store?.name || '-', customerRef: (raw.customer_ref || '').trim(), customerName: 'Store stock',
      customerAddress: store?.address || account?.billing, returnAddress: store?.address || account?.billing, phone: account?.phone, email: account?.email,
      serial: tba ? 'TBA' : serialRaw.toUpperCase(), productId: product?.id || null,
      purchaseDate: pd && pd.isValid() ? pd.hour(12).toISOString() : null, popFile: (raw.pop_file || '').trim() || null,
      faultDescription: (raw.fault_description || '').trim(), condition: CONDITIONS.includes(condition) ? condition : 'Like New', conditionComment: raw.condition_comment || '',
      soldAs: 'New', accessories: (raw.accessories || '').split(/;|\|/).map((a) => a.trim()).filter(Boolean), workOrder: workOrder || 'Repair', media: [],
    };
    const ev = evaluateRequest({
      accountType: account?.type, account, proforma: false, country: account?.country, serial: form.serial, productId: form.productId,
      purchaseDate: form.purchaseDate, popFile: form.popFile, workOrder: form.workOrder, condition: form.condition,
    }, state.products);
    return { line: i + 1, raw, product, form, errors, ev };
  }), [rows, account, state.products]);

  const counts = {
    auto: lines.filter((l) => !l.errors.length && l.ev.approved).length,
    pending: lines.filter((l) => !l.errors.length && !l.ev.approved).length,
    errors: lines.filter((l) => l.errors.length).length,
  };

  const submit = () => {
    const out = lines.map((l) => {
      if (l.errors.length) return { line: l.line, ref: '-', outcome: 'Rejected', product: l.product?.name || '-', detail: l.errors.join('; '), customerRef: l.raw.customer_ref };
      const res = submitRma(l.form, { via: 'bulk' });
      if (!res.rma) return { line: l.line, ref: '-', outcome: 'Rejected', product: l.product?.name, detail: res.evaluation.reasons.join('; '), customerRef: l.form.customerRef };
      return {
        line: l.line, id: res.rma.id, ref: res.rma.rmaNo || res.rma.reqNo, outcome: res.rma.rmaNo ? 'Auto-approved' : 'Pending Approval',
        product: res.rma.productName, detail: res.rma.rmaNo ? `RMA issued, ship to ${state.centres.find((c) => c.id === res.rma.serviceCentreId)?.name}` : res.evaluation.reasons.join('; '),
        customerRef: res.rma.customerRef,
      };
    });
    setSummary(out);
    message.success(`${out.filter((o) => o.outcome !== 'Rejected').length} request(s) created from ${fileName}`);
  };

  const downloadSummary = () => {
    downloadText(`bulk-rma-summary-${dayjs().format('YYYYMMDD-HHmm')}.csv`, toCsv(summary, [
      { key: 'line', label: 'Line' }, { key: 'customerRef', label: 'Customer ref' }, { key: 'ref', label: 'RMA / request no' },
      { key: 'product', label: 'Product' }, { key: 'outcome', label: 'Outcome' }, { key: 'detail', label: 'Detail' },
    ]));
  };

  const outcomeTag = (o) => {
    const map = {
      'Auto-approved': { bg: 'var(--ant-color-success-bg)', fg: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))', icon: <CheckCircleFilled /> },
      'Pending Approval': { bg: 'var(--ant-color-warning-bg)', fg: 'var(--ant-color-text-heading)', icon: <ClockCircleOutlined /> },
      Rejected: { bg: 'var(--ant-color-error-bg)', fg: G.negPressed, icon: <CloseCircleFilled /> },
    };
    const m = map[o];
    return <Tag style={{ background: m.bg, color: m.fg, border: 'none' }}>{m.icon} {o}</Tag>;
  };

  return (
    <div>
      <PageHeader
        title="Bulk RMA upload"
        desc="Upload many returns at once from a CSV file. Each line goes through the same validation and approval logic as a single request and gets its own RMA number."
        wbs={['bulkRma', 'rules', 'docs']}
        extra={[<Button key="n" onClick={() => nav('/rma/new')}>Single request instead</Button>]}
      />

      {/* Steps stack one under the other (UX2); each next step sits at the bottom right of its block. */}
      <Flex vertical gap={24}>
        <Card>
          <StageRail stages={STEPS} current={step} />
        </Card>

        <Card title="1. Account and template">
          {isAgent ? (
            <>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Upload on behalf of</div>
              <Select style={{ width: '100%', maxWidth: 480, marginBottom: 12 }} value={accountId} onChange={(v) => { setAccountId(v); setRows(null); setSummary(null); }}
                options={state.accounts.map((a) => ({ value: a.id, disabled: a.type !== 'retailer', label: `${a.name}${a.type !== 'retailer' ? ' - no RMA rights' : ''}` }))} />
            </>
          ) : (
            <div className="panel small" style={{ marginBottom: 12 }}><b>{account?.name}</b> · {account?.stores?.length} store(s) · {account?.repairRights ? 'repair rights on' : 'reviewed by CX'}</div>
          )}
          <p className="small" style={{ color: G.ink2, maxWidth: '75ch' }}>Columns: {BULK_TEMPLATE_HEADER.join(', ')}. Separate several accessories with a semicolon. Use TBA when the serial is unknown.</p>
          <Flex justify="flex-end">
            <Button icon={<DownloadOutlined />} onClick={downloadTemplate}>Download CSV template</Button>
          </Flex>
        </Card>

        <Card title="2. Upload your file">
          <Upload.Dragger accept=".csv,text/csv" showUploadList={false} beforeUpload={readFile}>
            <p className="ant-upload-drag-icon"><InboxOutlined style={{ color: G.accent }} /></p>
            <p className="ant-upload-text" style={{ fontWeight: 700 }}>Drop a .csv file here or click to choose</p>
            <p className="ant-upload-hint">The file is read in your browser - nothing is sent anywhere in this prototype.</p>
          </Upload.Dragger>
          <Space wrap style={{ marginTop: 12 }}>
            <Button icon={<ExperimentOutlined />} onClick={useSample}>Use sample file (6 mixed lines)</Button>
            {fileName ? <span className="small"><FileTextOutlined /> {fileName} · {rows?.length} line(s)</span> : null}
          </Space>
        </Card>

        {rows && !summary ? (
          <>
            <Row gutter={[gap, gap]}>
              <Col xs={12} lg={6}><StatusCount label="Auto-approve" value={counts.auto} tone="success" /></Col>
              <Col xs={12} lg={6}><StatusCount label="To the queue" value={counts.pending} tone="warning" /></Col>
              <Col xs={12} lg={6}><StatusCount label="With errors" value={counts.errors} tone="error" /></Col>
            </Row>
            <Card title="3. Validation preview">
              <Table
                rowKey="line" size="small" pagination={false} scroll={{ x: 980 }} dataSource={lines}
                columns={[
                  { title: '#', dataIndex: 'line', width: 44 },
                  { title: 'Customer ref', key: 'cr', render: (_, l) => l.raw.customer_ref || <span className="muted">-</span> },
                  { title: 'Serial', key: 's', render: (_, l) => <span className="mono">{l.raw.serial_number || '-'}</span> },
                  { title: 'Product', key: 'p', render: (_, l) => l.product ? <span><b>{l.product.name}</b><div className="muted small">{l.product.brand}</div></span> : <span style={{ color: G.negPressed }}>not found</span> },
                  { title: 'Purchased', key: 'd', render: (_, l) => <span className="small">{l.raw.purchase_date || '-'}</span> },
                  { title: 'Work order', key: 'w', render: (_, l) => <span className="small">{l.form.workOrder}</span> },
                  {
                    title: 'Predicted outcome', key: 'o', width: 320,
                    render: (_, l) => (l.errors.length ? (
                      <div>{outcomeTag('Rejected')}<div className="small" style={{ color: G.negPressed, marginTop: 4 }}>{l.errors.join('; ')}</div></div>
                    ) : l.ev.approved ? outcomeTag('Auto-approved') : (
                      <div>{outcomeTag('Pending Approval')}<div className="small" style={{ color: G.ink2, marginTop: 4 }}>{l.ev.reasons.join('; ')}</div></div>
                    )),
                  },
                ]}
              />
              <Flex justify="flex-end" style={{ marginTop: 16 }}>
                <Button type="primary" icon={<SendOutlined />} onClick={submit} disabled={counts.auto + counts.pending === 0}>Submit {counts.auto + counts.pending} valid line(s)</Button>
              </Flex>
            </Card>
          </>
        ) : null}

        {summary ? (
          <>
            <Row gutter={[gap, gap]}>
              <Col xs={24} xl={8}><MetricCard label="Auto-approved" value={summary.filter((s) => s.outcome === 'Auto-approved').length} sub="RMA number, PDF and label issued" tone="pos" icon={<CheckCircleFilled />} /></Col>
              <Col xs={24} xl={8}><MetricCard label="Routed for manual review" value={summary.filter((s) => s.outcome === 'Pending Approval').length} sub="in the CX approval queue" tone="warn" icon={<ClockCircleOutlined />} /></Col>
              <Col xs={24} xl={8}><MetricCard label="Rejected lines" value={summary.filter((s) => s.outcome === 'Rejected').length} sub="fix and upload again" tone="neg" icon={<CloseCircleFilled />} /></Col>
            </Row>
            <Card title="4. Summary report">
              <Alert type="info" showIcon style={{ marginBottom: 12 }} title="One Freshdesk ticket per line was created and every approved line got its own RMA number and paperwork, emailed automatically." />
              <Table
                rowKey="line" size="small" pagination={false} scroll={{ x: 860 }} dataSource={summary} className="clickable-rows"
                onRow={(r) => ({ onClick: () => r.id && nav(`/rmas/${r.id}`) })}
                columns={[
                  { title: '#', dataIndex: 'line', width: 44 },
                  { title: 'Customer ref', dataIndex: 'customerRef' },
                  { title: 'RMA / request', key: 'ref', render: (_, r) => <b style={{ color: G.accentPressed }}>{r.ref}</b> },
                  { title: 'Product', dataIndex: 'product' },
                  { title: 'Outcome', key: 'o', render: (_, r) => outcomeTag(r.outcome) },
                  { title: 'Detail', dataIndex: 'detail', render: (v) => <span className="small">{v}</span> },
                ]}
              />
              <Flex justify="flex-end" gap={8} wrap style={{ marginTop: 16 }}>
                <Button icon={<DownloadOutlined />} onClick={downloadSummary}>Download summary CSV</Button>
                <Button icon={<ReloadOutlined />} onClick={() => { setRows(null); setSummary(null); setFileName(null); }}>Upload another file</Button>
                <Button type="primary" onClick={() => nav('/rmas')}>Go to RMAs</Button>
              </Flex>
            </Card>
          </>
        ) : null}
      </Flex>
    </div>
  );
}
