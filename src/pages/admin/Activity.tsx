// Activity log: the record of critical actions (RMA decisions and status changes, user and organisation changes,
// product changes). Read only for everyone; filter it and export exactly the filtered view.
import { useMemo } from 'react';
import { App, Button, Card, DatePicker, Flex, Input, Select, Tooltip, type TableColumnsType } from 'antd';
import { DownloadOutlined, FileExcelOutlined, LockOutlined, SearchOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { EmptyState, FieldLabel, PageHeader, PhasePill, PhoneTable } from '../../components/common';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import type { AuditEvent } from '../../data/types';
import { dayjs, fmtAgo } from '../../lib/format';
import { downloadText, toCsv, type CsvColumn } from '../../lib/csv';

type Entity = AuditEvent['entity'];
const ENTITY_LABEL: Record<Entity, string> = { RMA: 'RMA', User: 'User', Organisation: 'Organisation', Product: 'Product', Role: 'Roles and fields' };

interface Filters { people: string[]; actions: string[]; entities: Entity[]; from: string | null; to: string | null }
const NO_FILTERS: Filters = { people: [], actions: [], entities: [], from: null, to: null };

/** "2026-12-05 14:03 UTC" without a timezone plugin. */
const utc = (iso: string) => { const s = new Date(iso).toISOString(); return `${s.slice(0, 10)} ${s.slice(11, 16)}`; };

export default function Activity() {
  const { db } = useStore();
  const { message } = App.useApp();
  const [q, setQ] = useViewState('admin-activity-q', '');
  const [filters, setFilters] = useViewState<Filters>('admin-activity-filters', NO_FILTERS);

  const sorted = useMemo(() => [...db.audit].sort((a, b) => b.at.localeCompare(a.at)), [db.audit]);
  /** The id people know: the RMA or request number for an RMA, the SKU for a product. */
  const recordId = (a: AuditEvent) => {
    if (a.entity === 'RMA') { const r = db.rmas.find((x) => x.id === a.entityId); return r ? r.rmaNo || r.reqNo : a.entityId; }
    if (a.entity === 'Product') return db.products.find((x) => x.id === a.entityId)?.sku || a.entityId;
    return a.entityId;
  };
  const exportColumns: CsvColumn<AuditEvent>[] = [
    { label: 'Time (UTC)', get: (a) => utc(a.at) },
    { label: 'Person', get: (a) => a.actorName },
    { label: 'Action', get: (a) => a.action },
    { label: 'Record type', get: (a) => ENTITY_LABEL[a.entity] },
    { label: 'Record ID', get: (a) => recordId(a) },
    { label: 'Detail', get: (a) => a.detail },
  ];
  const people = useMemo(() => [...new Set(sorted.map((a) => a.actorName))].sort(), [sorted]);
  const actions = useMemo(() => [...new Set(sorted.map((a) => a.action))].sort(), [sorted]);

  const needle = q.trim().toLowerCase();
  const fromIso = filters.from ? dayjs(filters.from).startOf('day').toISOString() : null;
  const toIso = filters.to ? dayjs(filters.to).endOf('day').toISOString() : null;
  const rows = sorted.filter((a) => {
    if (filters.people.length && !filters.people.includes(a.actorName)) return false;
    if (filters.actions.length && !filters.actions.includes(a.action)) return false;
    if (filters.entities.length && !filters.entities.includes(a.entity)) return false;
    if (fromIso && a.at < fromIso) return false;
    if (toIso && a.at > toIso) return false;
    if (needle && ![a.actorName, a.action, recordId(a), a.detail].some((v) => v.toLowerCase().includes(needle))) return false;
    return true;
  });
  const activeFilters = (filters.people.length ? 1 : 0) + (filters.actions.length ? 1 : 0) + (filters.entities.length ? 1 : 0) + (filters.from ? 1 : 0);
  const filtered = activeFilters > 0 || !!needle;

  const doExport = (excel: boolean) => {
    const csv = toCsv(rows, exportColumns);
    const stamp = dayjs().format('YYYY-MM-DD');
    // Excel: a byte-order mark keeps accents intact and the "sep" line opens the columns correctly in every locale.
    if (excel) downloadText(`activity-log-${stamp}-excel.csv`, `﻿sep=,\n${csv}`);
    else downloadText(`activity-log-${stamp}.csv`, csv);
    message.success(`Activity log exported${excel ? ' for Excel' : ''} - ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}${filtered ? ' in the filtered view' : ''}`);
  };

  const columns: TableColumnsType<AuditEvent> = [
    {
      title: 'Time (UTC)', key: 'at', width: 160,
      render: (_, a) => <Tooltip title={fmtAgo(a.at)}><span className="nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{utc(a.at)}</span></Tooltip>,
    },
    { title: 'Person', key: 'actor', width: 170, render: (_, a) => <div className="ellipsis" style={{ maxWidth: 150, fontWeight: 600 }}>{a.actorName}</div> },
    { title: 'Action', key: 'action', width: 190, render: (_, a) => <div className="ellipsis" style={{ maxWidth: 170 }}>{a.action}</div> },
    { title: 'Record type', key: 'entity', width: 140, render: (_, a) => <span className="nowrap">{ENTITY_LABEL[a.entity]}</span> },
    { title: 'Record ID', key: 'entityId', width: 150, render: (_, a) => <span className="mono ellipsis" style={{ display: 'block', maxWidth: 118 }}>{recordId(a)}</span> },
    {
      title: 'Detail', key: 'detail', width: 270,
      render: (_, a) => <Tooltip title={a.detail}><div className="ellipsis muted" style={{ maxWidth: 238 }}>{a.detail || '-'}</div></Tooltip>,
    },
  ];

  const range: [Dayjs, Dayjs] | null = filters.from && filters.to ? [dayjs(filters.from), dayjs(filters.to)] : null;

  return (
    <>
      <PageHeader
        title={<Flex gap={10} align="center" wrap>Activity log <PhasePill phase="Phase 2" /></Flex>}
        desc="Who did what and when: RMA decisions and status changes, user and organisation changes, role and field changes, and product changes."
        extra={
          <Tooltip title={rows.length ? undefined : 'No entries in this view to export'}>
            <Flex gap={8} wrap>
              <Button icon={<DownloadOutlined />} onClick={() => doExport(false)} disabled={!rows.length}>Export CSV</Button>
              <Button icon={<FileExcelOutlined />} onClick={() => doExport(true)} disabled={!rows.length}>Export for Excel</Button>
            </Flex>
          </Tooltip>
        }
      />
      <Card
        title={<span className="small muted" style={{ fontWeight: 400 }}><LockOutlined /> Entries cannot be edited or deleted by anyone, including Super Admins.</span>}
        extra={
          <Flex gap={8} wrap>
            <Input prefix={<SearchOutlined />} placeholder="Search person, record or detail" allowClear value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 260 }} />
            <FilterDrawer activeCount={activeFilters} onReset={() => setFilters(NO_FILTERS)}>
              <div>
                <FieldLabel hint="Who made the change.">Person</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Anyone" value={filters.people}
                  onChange={(v) => setFilters({ ...filters, people: v })} options={people.map((p) => ({ value: p, label: p }))} />
              </div>
              <div>
                <FieldLabel hint="What they did to the record.">Action</FieldLabel>
                <Select mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any action" value={filters.actions}
                  onChange={(v) => setFilters({ ...filters, actions: v })} options={actions.map((a) => ({ value: a, label: a }))} />
              </div>
              <div>
                <FieldLabel hint="The kind of record that changed.">Record type</FieldLabel>
                <Select<Entity[]> mode="multiple" allowClear style={{ width: '100%' }} placeholder="Any record" value={filters.entities}
                  onChange={(v) => setFilters({ ...filters, entities: v })}
                  options={(Object.keys(ENTITY_LABEL) as Entity[]).map((e) => ({ value: e, label: ENTITY_LABEL[e] }))} />
              </div>
              <div>
                <FieldLabel hint="When the change was made.">Date range</FieldLabel>
                <DatePicker.RangePicker style={{ width: '100%' }} value={range} disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                  onChange={(v) => setFilters({ ...filters, from: v?.[0]?.toISOString() || null, to: v?.[1]?.toISOString() || null })} />
              </div>
            </FilterDrawer>
          </Flex>
        }
      >
        <PhoneTable<AuditEvent> keep={['at', 'actor', 'action']}
          rowKey="id"
          columns={columns}
          dataSource={rows}
          pagination={rows.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <EmptyState text={filtered ? 'No entries match these filters.' : 'No activity recorded yet.'}
                action={filtered ? <Button onClick={() => { setQ(''); setFilters(NO_FILTERS); }}>Clear filters</Button> : undefined} />
            ),
          }}
        />
      </Card>
    </>
  );
}
