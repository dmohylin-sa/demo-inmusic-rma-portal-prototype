import { useMemo, useState } from 'react';
import { Row, Col, Card, Checkbox, Select, DatePicker, Button, Table, Alert, Space, Segmented, Flex, Tooltip, App as AntdApp } from 'antd';
import { DownloadOutlined, ThunderboltOutlined, ReloadOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { S, STATUS } from '../../data/constants.js';
import { PageHeader, PhaseTag } from '../../components/common.jsx';
import { toCsv, downloadText } from '../../lib/csv.js';
import { dayjs, fmtDate } from '../../lib/format.js';
import { G } from '../../theme.js';

const DEFAULT_FIELDS = ['rmaNo', 'status', 'centre', 'createdAt', 'accountName', 'productName', 'serial', 'workOrder', 'technician', 'dateCompleted'];
const INVOICE_FIELDS = ['rmaNo', 'centre', 'accountName', 'productName', 'serial', 'warranty', 'dateReceived', 'dateCompleted', 'technician', 'partsUsed', 'labourMins', 'repairHours', 'faultCategories', 'outcome'];

// Phase 2: Custom Report Export - pick fields and criteria, preview, download.
export default function ReportExport() {
  const { state, centreById, userById } = useStore();
  const { message } = AntdApp.useApp();

  const FIELDS = useMemo(() => [
    { group: 'Identity', key: 'rmaNo', label: 'RMA number', get: (r) => r.rmaNo || r.reqNo },
    { group: 'Identity', key: 'status', label: 'Status', get: (r) => STATUS[r.status]?.label },
    { group: 'Identity', key: 'centre', label: 'Service centre', get: (r) => centreById(r.serviceCentreId)?.name },
    { group: 'Identity', key: 'createdAt', label: 'Date raised', get: (r) => fmtDate(r.createdAt) },
    { group: 'Identity', key: 'raisedBy', label: 'Raised by', get: (r) => r.raisedBy },
    { group: 'Identity', key: 'ticketNo', label: 'Freshdesk ticket', get: (r) => r.ticketNo },
    { group: 'Identity', key: 'sapRef', label: 'SAP reference', get: (r) => r.sapRef || '' },
    { group: 'Customer', key: 'accountName', label: 'Account', get: (r) => r.accountName },
    { group: 'Customer', key: 'storeLocation', label: 'Store', get: (r) => r.storeLocation },
    { group: 'Customer', key: 'customerRef', label: 'Customer ref', get: (r) => r.customerRef },
    { group: 'Customer', key: 'customerName', label: 'Customer name', get: (r) => r.customerName },
    { group: 'Customer', key: 'country', label: 'Country', get: (r) => r.country },
    { group: 'Product', key: 'brand', label: 'Brand', get: (r) => r.brand },
    { group: 'Product', key: 'productName', label: 'Product', get: (r) => r.productName },
    { group: 'Product', key: 'serial', label: 'Serial number', get: (r) => r.serial },
    { group: 'Product', key: 'purchaseDate', label: 'Purchase date', get: (r) => fmtDate(r.purchaseDate) },
    { group: 'Product', key: 'warranty', label: 'Warranty status', get: (r) => r.warranty },
    { group: 'Problem', key: 'faultDescription', label: 'Fault description', get: (r) => r.faultDescription },
    { group: 'Problem', key: 'condition', label: 'Condition', get: (r) => r.condition },
    { group: 'Problem', key: 'accessories', label: 'Accessories', get: (r) => (r.accessories || []).join('; ') },
    { group: 'Problem', key: 'workOrder', label: 'Work order', get: (r) => r.workOrder },
    { group: 'Logistics', key: 'dateReceived', label: 'Date received', get: (r) => fmtDate(r.dateReceived) },
    { group: 'Logistics', key: 'receivedBy', label: 'Received by', get: (r) => r.receivedBy || '' },
    { group: 'Logistics', key: 'location', label: 'Location', get: (r) => r.location || '' },
    { group: 'Logistics', key: 'dateAssigned', label: 'Date assigned', get: (r) => fmtDate(r.dateAssigned) },
    { group: 'Logistics', key: 'consignmentNo', label: 'Consignment no.', get: (r) => r.consignmentNo || '' },
    { group: 'Service', key: 'technician', label: 'Technician', get: (r) => userById(r.techId)?.name || '' },
    { group: 'Service', key: 'partsUsed', label: 'Parts used', get: (r) => (r.service?.partsUsed || []).map((p) => `${p.sku} x${p.qty || 1}`).join('; ') },
    { group: 'Service', key: 'labourMins', label: 'Labour (min)', get: (r) => r.service?.labourMins || 0 },
    { group: 'Service', key: 'repairHours', label: 'Repair clock (h)', get: (r) => ((r.repairSeconds || 0) / 3600).toFixed(1) },
    { group: 'Service', key: 'faultCategories', label: 'Fault categories', get: (r) => (r.service?.faultCategories || []).join('; ') },
    { group: 'Service', key: 'dateCompleted', label: 'Date completed', get: (r) => fmtDate(r.dateCompleted) },
    { group: 'Service', key: 'outcome', label: 'Outcome', get: (r) => (r.status !== S.COMPLETE ? '' : r.erpHandoff ? r.erpHandoff.type : 'Repaired') },
  ], [centreById, userById]);

  const [fields, setFields] = useState(DEFAULT_FIELDS);
  const [basis, setBasis] = useState('createdAt');
  const [range, setRange] = useState([dayjs().subtract(60, 'day'), dayjs()]);
  const [centres, setCentres] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [brand, setBrand] = useState(null);
  const [preset, setPreset] = useState(null);

  const rows = state.rmas.filter((r) => {
    const d = r[basis];
    if (range && range[0] && range[1]) {
      if (!d) return false;
      const x = dayjs(d);
      if (x.isBefore(range[0].startOf('day')) || x.isAfter(range[1].endOf('day'))) return false;
    }
    return (!centres.length || centres.includes(r.serviceCentreId)) && (!statuses.length || statuses.includes(r.status)) && (!brand || r.brand === brand);
  }).sort((a, b) => ((a[basis] || '') < (b[basis] || '') ? 1 : -1));

  const cols = FIELDS.filter((f) => fields.includes(f.key));
  const groups = [...new Set(FIELDS.map((f) => f.group))];

  const applyInvoicePreset = () => {
    const threeP = state.centres.filter((c) => c.type === '3P');
    const withDone = threeP.find((c) => state.rmas.some((r) => r.serviceCentreId === c.id && r.status === S.COMPLETE)) || threeP[0];
    setCentres(withDone ? [withDone.id] : []);
    setStatuses([S.COMPLETE]);
    setBasis('dateCompleted');
    setRange([dayjs().subtract(90, 'day'), dayjs()]);
    setBrand(null);
    setFields(INVOICE_FIELDS);
    setPreset(withDone?.name);
    message.success('Preset applied - complete repair records for 3P invoice validation');
  };
  const resetAll = () => {
    setFields(DEFAULT_FIELDS); setBasis('createdAt'); setRange([dayjs().subtract(60, 'day'), dayjs()]); setCentres([]); setStatuses([]); setBrand(null); setPreset(null);
  };
  const exportCsv = () => {
    if (!cols.length) { message.error('Pick at least one field'); return; }
    const csv = toCsv(rows, cols.map((c) => ({ label: c.label, get: c.get })));
    downloadText(`rma-report-${dayjs().format('YYYY-MM-DD')}.csv`, csv);
    message.success(`Exported ${rows.length} row(s), ${cols.length} column(s)`);
  };

  return (
    <div>
      <PageHeader
        title="Custom report export"
        desc="Pick the fields and the criteria, check the preview, then export. Used to validate 3P service invoices and for deep-dive analysis."
        wbs={['export', 'deptAdmin']}
        extra={[
          <Button key="p" icon={<ThunderboltOutlined />} onClick={applyInvoicePreset}>Complete repair records for 3P invoice validation</Button>,
          <Button key="r" icon={<ReloadOutlined />} onClick={resetAll}>Reset</Button>,
        ]}
      />
      <Flex vertical gap={24}>
        <Alert type="warning" showIcon
          title={<span><b>Custom Report Export - Phase 2 in the WBS.</b> <PhaseTag phase="Phase 2" style={{ marginLeft: 6 }} /></span>}
          description="Partners would get the same tool limited to their own account (Partner Performance Portal, also Phase 2)." />
        {preset ? <Alert type="info" showIcon closable onClose={() => setPreset(null)} title={`Preset: completed repairs at ${preset}, by completion date, with parts, labour and fault categories - match these against the partner's invoice lines.`} /> : null}

        <Card title="Fields" extra={<Space size={4}><Button size="small" type="link" onClick={() => setFields(FIELDS.map((f) => f.key))}>All</Button><Button size="small" type="link" onClick={() => setFields([])}>None</Button></Space>}>
          <Checkbox.Group value={fields} onChange={setFields} style={{ width: '100%', display: 'block' }}>
            <Row gutter={[24, 16]}>
              {groups.map((g) => (
                <Col xs={24} md={12} xl={8} key={g}>
                  <div className="eyebrow" style={{ color: G.accentPressed, marginBottom: 6 }}>{g}</div>
                  <Row gutter={[6, 4]}>
                    {FIELDS.filter((f) => f.group === g).map((f) => (
                      <Col xs={12} md={24} key={f.key}><Checkbox value={f.key}><span className="small">{f.label}</span></Checkbox></Col>
                    ))}
                  </Row>
                </Col>
              ))}
            </Row>
          </Checkbox.Group>
        </Card>

        <Card title="Criteria">
          <Row gutter={[10, 10]}>
            <Col xs={24} md={10}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Date</div>
              <Segmented size="small" value={basis} onChange={setBasis} style={{ marginBottom: 6 }}
                options={[{ value: 'createdAt', label: 'Raised' }, { value: 'dateReceived', label: 'Received' }, { value: 'dateCompleted', label: 'Completed' }]} />
              <DatePicker.RangePicker value={range} onChange={setRange} style={{ width: '100%' }} format="DD MMM YYYY" />
            </Col>
            <Col xs={24} md={14}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Service centre</div>
              <Select mode="multiple" allowClear placeholder="All centres" value={centres} onChange={setCentres} style={{ width: '100%' }}
                options={state.centres.map((c) => ({ value: c.id, label: c.name }))} />
            </Col>
            <Col xs={24} md={14}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Status</div>
              <Select mode="multiple" allowClear placeholder="All statuses" value={statuses} onChange={setStatuses} style={{ width: '100%' }}
                options={Object.entries(STATUS).map(([k, v]) => ({ value: k, label: v.label }))} />
            </Col>
            <Col xs={24} md={10}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Brand</div>
              <Select allowClear placeholder="All brands" value={brand} onChange={setBrand} style={{ width: '100%' }}
                options={[...new Set(state.products.map((p) => p.brand))].map((b) => ({ value: b, label: b }))} />
            </Col>
          </Row>
        </Card>

        <Card title={`Preview - ${rows.length} row(s), ${cols.length} column(s)`}
          extra={(
            // A disabled control says why (ux-behaviour B1).
            <Tooltip title={!cols.length ? 'Tick at least one field to export' : !rows.length ? 'No RMAs match the filters - widen the date range or clear a filter' : null}>
              <Button type="primary" icon={<DownloadOutlined />} onClick={exportCsv} disabled={!rows.length || !cols.length}>Export CSV</Button>
            </Tooltip>
          )}>
          <Table size="small" rowKey="id" dataSource={rows} pagination={rows.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
            scroll={{ x: Math.max(600, cols.length * 140) }}
            locale={{ emptyText: 'No RMAs match these criteria' }}
            columns={cols.map((c) => ({ title: c.label, key: c.key, render: (_, r) => <span className="small">{c.get(r)}</span> }))} />
          <div className="muted small" style={{ marginTop: 8 }}>Excel-compatible CSV (UTF-8). Opens directly in Excel or Google Sheets.</div>
        </Card>
      </Flex>
    </div>
  );
}
