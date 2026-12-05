// Report export: pick the fields and the criteria, check the first rows, export CSV or an Excel file. A preset
// pulls the complete repair records of the 3P centres for last month, for invoice validation.
import { App, Button, Card, Checkbox, Col, DatePicker, Flex, Row, Segmented, Select, Table, Tooltip } from 'antd';
import { DownloadOutlined, FileExcelOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useDesign } from '../../design/base/components/DesignProvider';
import { EmptyState, FieldLabel, PageHeader } from '../../components/common';
import { STATUS, WARRANTY_LABEL } from '../../data/constants';
import type { DbState, Rma, StatusKey } from '../../data/types';
import { dayjs, plural } from '../../lib/format';
import { downloadText, toCsv, type CsvColumn } from '../../lib/csv';

type Cell = string | number;
interface Ctx { db: DbState }
interface Field { key: string; label: string; get: (r: Rma, c: Ctx) => Cell }

const day = (iso?: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DD') : '');

const FIELDS: Field[] = [
  { key: 'rma', label: 'RMA number', get: (r) => r.rmaNo || '' },
  { key: 'req', label: 'Request number', get: (r) => r.reqNo },
  { key: 'status', label: 'Status', get: (r) => STATUS[r.status].label },
  { key: 'raised', label: 'Date raised', get: (r) => day(r.createdAt) },
  { key: 'received', label: 'Date received', get: (r) => day(r.dateReceived) },
  { key: 'completed', label: 'Date completed', get: (r) => day(r.dateCompleted) },
  { key: 'org', label: 'Organisation', get: (r) => r.orgName },
  { key: 'customerRef', label: 'Customer reference', get: (r) => r.customerRef },
  { key: 'country', label: 'Country', get: (r) => r.country },
  { key: 'centre', label: 'Service centre', get: (r, c) => c.db.centres.find((x) => x.id === r.serviceCentreId)?.name || r.serviceCentreId },
  { key: 'brand', label: 'Brand', get: (r) => r.brand },
  { key: 'product', label: 'Product', get: (r) => r.productName },
  { key: 'sku', label: 'Product SKU', get: (r, c) => c.db.products.find((p) => p.id === r.productId)?.sku || '' },
  { key: 'serial', label: 'Serial number', get: (r) => r.serial },
  { key: 'warranty', label: 'Warranty', get: (r) => WARRANTY_LABEL[r.warranty] },
  { key: 'workOrder', label: 'Work order', get: (r) => r.workOrder },
  { key: 'faults', label: 'Fault categories', get: (r) => r.service.faultCategories.join('; ') },
  { key: 'parts', label: 'Parts used', get: (r) => r.service.partsUsed.map((p) => `${p.sku} x${p.qty}`).join('; ') },
  { key: 'labour', label: 'Labour minutes', get: (r) => r.service.labourMins },
  { key: 'repairHours', label: 'Repair clock (hours)', get: (r) => Number((r.repairSeconds / 3600).toFixed(2)) },
  { key: 'tech', label: 'Technician', get: (r, c) => c.db.users.find((u) => u.id === r.techId)?.name || '' },
  { key: 'ticket', label: 'Freshdesk ticket', get: (r) => r.ticketNo || '' },
];

const DEFAULT_FIELDS = ['rma', 'status', 'raised', 'completed', 'org', 'centre', 'product', 'serial'];
const INVOICE_FIELDS = ['rma', 'centre', 'brand', 'product', 'sku', 'serial', 'received', 'completed', 'warranty', 'workOrder', 'faults', 'parts', 'labour', 'repairHours', 'tech'];

interface Criteria { from: string | null; to: string | null; by: 'raised' | 'completed'; centres: string[]; statuses: StatusKey[]; brands: string[] }
const NO_CRITERIA: Criteria = { from: null, to: null, by: 'raised', centres: [], statuses: [], brands: [] };

function select(rows: Rma[], c: Criteria) {
  const from = c.from ? dayjs(c.from).startOf('day') : null;
  const to = c.to ? dayjs(c.to).endOf('day') : null;
  const dateOf = (r: Rma) => (c.by === 'completed' ? r.dateCompleted : r.createdAt);
  return rows
    .filter((r) => {
      if (!from && !to) return true;
      const d = dateOf(r);
      if (!d) return false;
      const t = dayjs(d);
      return (!from || !t.isBefore(from)) && (!to || !t.isAfter(to));
    })
    .filter((r) => !c.centres.length || c.centres.includes(r.serviceCentreId))
    .filter((r) => !c.statuses.length || c.statuses.includes(r.status))
    .filter((r) => !c.brands.length || c.brands.includes(r.brand))
    .sort((a, b) => (dateOf(b) || '').localeCompare(dateOf(a) || ''));
}

const esc = (v: Cell) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function ReportExport() {
  const { db, rmas } = useStore();
  const { gap } = useDesign();
  const { message } = App.useApp();
  const [fields, setFields] = useViewState<string[]>('export.fields', DEFAULT_FIELDS);
  const [criteria, setCriteria] = useViewState<Criteria>('export.criteria', NO_CRITERIA);

  const ctx: Ctx = { db };
  const cols = FIELDS.filter((f) => fields.includes(f.key));
  const rows = select(rmas(), criteria);
  const brands = [...new Set(db.products.map((p) => p.brand))].sort();
  const thirdParty = db.centres.filter((c) => c.type === '3P').map((c) => c.id);

  const applyPreset = () => {
    const last = dayjs().subtract(1, 'month');
    const next: Criteria = {
      from: last.startOf('month').format('YYYY-MM-DD'), to: last.endOf('month').format('YYYY-MM-DD'),
      by: 'completed', centres: thirdParty, statuses: ['COMPLETE'], brands: [],
    };
    setCriteria(next);
    setFields(INVOICE_FIELDS);
    const n = select(rmas(), next).length;
    message.success(`Preset applied: complete repair records of the 3P centres for ${last.format('MMMM YYYY')}, ${plural(n, 'row')}`);
  };

  const fileBase = `inmusic-rma-export-${dayjs().format('YYYY-MM-DD')}`;
  const reason = !cols.length ? 'Choose at least one field' : !rows.length ? 'No RMAs match the criteria. Widen the dates or clear a filter.' : null;

  const exportCsv = () => {
    const columns: CsvColumn<Rma>[] = cols.map((f) => ({ label: f.label, get: (r) => f.get(r, ctx) }));
    const name = `${fileBase}.csv`;
    downloadText(name, toCsv(rows, columns));
    message.success(`Exported ${plural(rows.length, 'row')} and ${plural(cols.length, 'column')} to ${name}`);
  };
  const exportExcel = () => {
    const head = cols.map((f) => `<th>${esc(f.label)}</th>`).join('');
    const body = rows.map((r) => `<tr>${cols.map((f) => `<td style="mso-number-format:'\\@'">${esc(f.get(r, ctx))}</td>`).join('')}</tr>`).join('');
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
    const name = `${fileBase}.xls`;
    downloadText(name, html, 'application/vnd.ms-excel');
    message.success(`Exported ${plural(rows.length, 'row')} and ${plural(cols.length, 'column')} to ${name}`);
  };

  const preview = rows.slice(0, 10).map((r) => ({ key: r.id, ...Object.fromEntries(cols.map((f) => [f.key, f.get(r, ctx)])) }));
  const criteriaOn = [criteria.from || criteria.to, criteria.centres.length, criteria.statuses.length, criteria.brands.length].filter(Boolean).length;

  return (
    <div>
      <PageHeader
        title="Report export"
        desc="Choose the fields and the criteria, check the first rows, then export a CSV or an Excel file for invoice checks and deeper analysis."
        extra={<Button icon={<ThunderboltOutlined />} onClick={applyPreset}>Complete repair records for 3P invoice validation</Button>}
      />
      <Flex vertical gap={gap}>
        <Card
          title={`Fields (${cols.length} of ${FIELDS.length})`}
          extra={
            <Flex gap={4}>
              <Button type="link" size="small" onClick={() => setFields(FIELDS.map((f) => f.key))}>Select all</Button>
              <Tooltip title={fields.length ? undefined : 'No field is chosen'}>
                <span><Button type="link" size="small" disabled={!fields.length} onClick={() => setFields([])}>Clear</Button></span>
              </Tooltip>
            </Flex>
          }
        >
          <Checkbox.Group value={fields} onChange={(v) => setFields(v as string[])} style={{ width: '100%' }}>
            <Row gutter={[16, 10]} style={{ width: '100%' }}>
              {FIELDS.map((f) => (
                <Col xs={24} sm={12} lg={8} xl={6} key={f.key}><Checkbox value={f.key}>{f.label}</Checkbox></Col>
              ))}
            </Row>
          </Checkbox.Group>
        </Card>

        <Card
          title="Criteria"
          extra={
            <Tooltip title={criteriaOn ? undefined : 'Every RMA is included'}>
              <span><Button type="link" size="small" disabled={!criteriaOn} onClick={() => setCriteria(NO_CRITERIA)}>Clear criteria</Button></span>
            </Tooltip>
          }
        >
          <Row gutter={[24, 16]}>
            <Col xs={24} lg={12}>
              <FieldLabel hint="When the RMA was raised. Empty means all dates." optional>Dates</FieldLabel>
              <Flex gap={8} wrap align="center">
                <DatePicker.RangePicker
                  value={[criteria.from ? dayjs(criteria.from) : null, criteria.to ? dayjs(criteria.to) : null]}
                  onChange={(v) => setCriteria({ ...criteria, from: v?.[0] ? v[0].format('YYYY-MM-DD') : null, to: v?.[1] ? v[1].format('YYYY-MM-DD') : null })}
                  format="DD MMM YYYY"
                  allowEmpty={[true, true]}
                  disabledDate={(d) => d.isAfter(dayjs().endOf('day'))}
                  aria-label="Date range"
                />
                <Segmented<'raised' | 'completed'>
                  value={criteria.by}
                  onChange={(by) => setCriteria({ ...criteria, by })}
                  options={[{ value: 'raised', label: 'By date raised' }, { value: 'completed', label: 'By date completed' }]}
                />
              </Flex>
            </Col>
            <Col xs={24} lg={12}>
              <FieldLabel hint="Empty means every centre." optional>Service centres</FieldLabel>
              <Select mode="multiple" allowClear placeholder="All centres" style={{ width: '100%' }} value={criteria.centres}
                onChange={(v: string[]) => setCriteria({ ...criteria, centres: v })}
                options={db.centres.map((c) => ({ value: c.id, label: `${c.name}${c.type === '3P' ? ' (3P)' : ''}` }))} />
            </Col>
            <Col xs={24} lg={12}>
              <FieldLabel hint="Empty means every status." optional>Statuses</FieldLabel>
              <Select mode="multiple" allowClear placeholder="All statuses" style={{ width: '100%' }} value={criteria.statuses}
                onChange={(v: StatusKey[]) => setCriteria({ ...criteria, statuses: v })}
                options={(Object.keys(STATUS) as StatusKey[]).map((k) => ({ value: k, label: STATUS[k].label }))} />
            </Col>
            <Col xs={24} lg={12}>
              <FieldLabel hint="Empty means every brand." optional>Brands</FieldLabel>
              <Select mode="multiple" allowClear placeholder="All brands" style={{ width: '100%' }} value={criteria.brands}
                onChange={(v: string[]) => setCriteria({ ...criteria, brands: v })}
                options={brands.map((b) => ({ value: b, label: b }))} />
            </Col>
          </Row>
        </Card>

        <Card title="Preview" extra={<span className="muted small">{rows.length ? `First ${Math.min(10, rows.length)} of ${plural(rows.length, 'row')}` : 'No rows'}</span>}>
          <Flex vertical gap={16}>
            {cols.length ? (
              <Table
                size="small"
                pagination={false}
                dataSource={preview}
                scroll={{ x: 'max-content' }}
                locale={{ emptyText: <EmptyState text="No RMAs match the criteria. Widen the dates or clear a filter." action={<Button onClick={() => setCriteria(NO_CRITERIA)}>Clear criteria</Button>} /> }}
                columns={cols.map((f) => ({
                  title: <span className="nowrap">{f.label}</span>,
                  dataIndex: f.key,
                  key: f.key,
                  width: f.key === 'faults' || f.key === 'parts' || f.key === 'centre' || f.key === 'org' ? 220 : 140,
                  ellipsis: true,
                }))}
              />
            ) : <EmptyState text="Choose at least one field to see the preview." action={<Button onClick={() => setFields(DEFAULT_FIELDS)}>Use the standard fields</Button>} />}
            <Flex justify="flex-end" gap={8} wrap>
              <Tooltip title={reason ?? undefined}>
                <span><Button icon={<FileExcelOutlined />} disabled={!!reason} onClick={exportExcel}>Export for Excel</Button></span>
              </Tooltip>
              <Tooltip title={reason ?? undefined}>
                <span><Button type="primary" icon={<DownloadOutlined />} disabled={!!reason} onClick={exportCsv}>Export CSV</Button></span>
              </Tooltip>
            </Flex>
          </Flex>
        </Card>
      </Flex>
    </div>
  );
}
