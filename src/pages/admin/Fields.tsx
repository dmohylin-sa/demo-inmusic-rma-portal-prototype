// RMA fields: the Super Admin can change any field on the RMA record or create new ones - its label, whether
// partners see it and whether it is required.
import { useState } from 'react';
import { App, Button, Card, Drawer, Flex, Input, Segmented, Select, Switch, Tag, type TableColumnsType } from 'antd';
import { InfoCircleOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useUndo } from '../../components/useUndo';
import { EmptyState, FieldError, FieldLabel, Kv, PageHeader, PhoneTable } from '../../components/common';
import type { RmaField } from '../../data/types';

type Group = RmaField['group'];
type FieldType = RmaField['type'];
const GROUPS: Group[] = ['Request', 'Product', 'Customer', 'Service', 'Logistics'];
const TYPE_LABEL: Record<FieldType, string> = { text: 'Text', date: 'Date', select: 'Choice list', number: 'Number', toggle: 'Yes / No' };
/** Types a new field can take. A choice list needs its choices, which this screen does not hold yet. */
const NEW_TYPES: FieldType[] = ['text', 'number', 'date', 'toggle'];

type Tab = 'all' | Group;
type DrawerState = { mode: 'new' | 'edit'; field: RmaField | null; open: boolean; seq: number };

export default function Fields() {
  const { db, updateField, addField } = useStore();
  const undo = useUndo();
  const { message } = App.useApp();
  const [tab, setTab] = useViewState<Tab>('admin-fields-tab', 'all');
  const [q, setQ] = useViewState('admin-fields-q', '');
  const [drawer, setDrawer] = useState<DrawerState>({ mode: 'new', field: null, open: false, seq: 0 });

  const needle = q.trim().toLowerCase();
  const rows = db.fields.filter((f) => (tab === 'all' || f.group === tab) && (!needle || f.label.toLowerCase().includes(needle)));

  const setPartners = (f: RmaField, on: boolean) =>
    undo(`"${f.label}" ${on ? 'now shown to partners on their RMAs' : 'now hidden from partners'}`, () => updateField(f.key, { partnerVisible: on }));
  const setRequired = (f: RmaField, on: boolean) =>
    undo(`"${f.label}" is now ${on ? 'required on every new RMA' : 'optional'}`, () => updateField(f.key, { required: on }));

  const columns: TableColumnsType<RmaField> = [
    {
      title: 'Field', key: 'label', width: 320,
      render: (_, f) => (
        <Flex gap={8} align="center" style={{ minWidth: 0 }}>
          <span className="ellipsis" style={{ fontWeight: 600, maxWidth: 220 }}>{f.label}</span>
          {f.custom ? <Tag variant="filled" color="processing">Custom</Tag> : null}
        </Flex>
      ),
    },
    { title: 'Group', key: 'group', width: 140, render: (_, f) => f.group },
    { title: 'Type', key: 'type', width: 140, render: (_, f) => <span className="nowrap">{TYPE_LABEL[f.type]}</span> },
    {
      title: 'Shown to partners', key: 'partners', width: 180,
      render: (_, f) => (
        <Flex gap={8} align="center">
          <Switch size="small" checked={f.partnerVisible} onChange={(on) => setPartners(f, on)} aria-label={`Show ${f.label} to partners`} />
          <span className={`small${f.partnerVisible ? '' : ' muted'}`}>{f.partnerVisible ? 'Shown' : 'Staff only'}</span>
        </Flex>
      ),
    },
    {
      title: 'Required', key: 'required', width: 150,
      render: (_, f) => (
        <Flex gap={8} align="center">
          <Switch size="small" checked={f.required} onChange={(on) => setRequired(f, on)} aria-label={`Make ${f.label} required`} />
          <span className={`small${f.required ? '' : ' muted'}`}>{f.required ? 'Required' : 'Optional'}</span>
        </Flex>
      ),
    },
    {
      title: '', key: 'actions', width: 120, align: 'right',
      render: (_, f) => <Button size="small" onClick={() => setDrawer((d) => ({ mode: 'edit', field: f, open: true, seq: d.seq + 1 }))}>Edit label</Button>,
    },
  ];

  const tabOptions = [
    { value: 'all' as Tab, label: `All ${db.fields.length}` },
    ...GROUPS.map((g) => ({ value: g as Tab, label: `${g} ${db.fields.filter((f) => f.group === g).length}` })),
  ];

  const close = () => setDrawer((d) => ({ ...d, open: false }));

  return (
    <>
      <PageHeader
        title="RMA fields"
        desc="The fields on every RMA record. Choose which ones partners see on their RMAs and which ones must be filled in, rename any field, or add your own."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawer((d) => ({ mode: 'new', field: null, open: true, seq: d.seq + 1 }))}>New field</Button>}
      />
      <Card
        title={<Segmented<Tab> options={tabOptions} value={tab} onChange={setTab} />}
        extra={<Input prefix={<SearchOutlined />} placeholder="Search fields" allowClear value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240 }} />}
      >
        <PhoneTable<RmaField> keep={['label', 'partners', 'required']}
          rowKey="key"
          columns={columns}
          dataSource={rows}
          pagination={rows.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <EmptyState text="No fields match this view." action={<Button onClick={() => { setTab('all'); setQ(''); }}>Show all fields</Button>} /> }}
        />
      </Card>
      <FieldDrawer
        key={drawer.seq}
        state={drawer}
        onClose={close}
        onSave={(f) => {
          close();
          if (drawer.mode === 'new') {
            const base = `custom_${f.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'field'}`;
            let key = base;
            for (let i = 2; db.fields.some((x) => x.key === key); i++) key = `${base}_${i}`;
            undo(`Field "${f.label}" added to ${f.group} - it shows on every RMA from now on`, () => addField({ ...f, key, custom: true }));
            setTab(f.group);
            setQ('');
            return;
          }
          const old = drawer.field;
          if (!old) return;
          if (old.label === f.label) { message.info(`No change to "${old.label}"`); return; }
          undo(`Field "${old.label}" renamed to "${f.label}"`, () => updateField(old.key, { label: f.label }));
        }}
      />
    </>
  );
}

type FieldForm = Omit<RmaField, 'key' | 'custom'>;

function FieldDrawer({ state, onClose, onSave }: { state: DrawerState; onClose: () => void; onSave: (f: FieldForm) => void }) {
  const { db } = useStore();
  const isNew = state.mode === 'new';
  const [f, setF] = useState<FieldForm>(() => state.field
    ? { label: state.field.label, group: state.field.group, type: state.field.type, partnerVisible: state.field.partnerVisible, required: state.field.required }
    : { label: '', group: 'Request', type: 'text', partnerVisible: true, required: false });
  const [tried, setTried] = useState(false);

  const label = f.label.trim();
  const dup = label ? db.fields.find((x) => x.key !== state.field?.key && x.label.trim().toLowerCase() === label.toLowerCase()) : undefined;
  const error = dup ? `"${dup.label}" already exists in ${dup.group}. Pick a different name.` : tried && !label ? 'Enter the field name people will see.' : null;

  return (
    <Drawer
      open={state.open}
      onClose={onClose}
      title={isNew ? 'New field' : `Edit label - ${state.field?.label || ''}`}
      size={440}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => { setTried(true); if (label && !dup) onSave({ ...f, label }); }}>
            {isNew ? 'Add field' : 'Save label'}
          </Button>
        </Flex>
      }
    >
      <Flex vertical gap={18}>
        <div>
          <FieldLabel hint="What people see next to the field." required>Label</FieldLabel>
          <Input value={f.label} status={error ? 'error' : undefined} placeholder="Dealer PO number"
            onChange={(e) => setF({ ...f, label: e.target.value })} />
          <FieldError show={!!error} text={error} />
        </div>
        {isNew ? (
          <>
            <div>
              <FieldLabel hint="The form section the field appears in." required>Group</FieldLabel>
              <Select<Group> style={{ width: '100%' }} value={f.group} onChange={(v) => setF({ ...f, group: v })} options={GROUPS.map((g) => ({ value: g, label: g }))} />
            </div>
            <div>
              <FieldLabel hint="The kind of answer the field takes." required>Type</FieldLabel>
              <Select<FieldType> style={{ width: '100%' }} value={f.type} onChange={(v) => setF({ ...f, type: v })}
                options={NEW_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))} />
            </div>
            <Flex justify="space-between" align="center" gap={12}>
              <FieldLabel hint="Partners see and fill it on their RMAs.">Shown to partners</FieldLabel>
              <Switch checked={f.partnerVisible} onChange={(v) => setF({ ...f, partnerVisible: v })} aria-label="Shown to partners" />
            </Flex>
            <Flex justify="space-between" align="center" gap={12}>
              <FieldLabel hint={f.required && !f.partnerVisible ? 'Partners will not see it, so your staff complete it.' : 'An RMA cannot be saved without it.'}>Required</FieldLabel>
              <Switch checked={f.required} onChange={(v) => setF({ ...f, required: v })} aria-label="Required" />
            </Flex>
            <p className="muted small" style={{ margin: 0 }}>
              <InfoCircleOutlined /> The field appears on every RMA from now on. Earlier RMAs show it empty.
            </p>
          </>
        ) : (
          <Kv columns={1} rows={[
            ['Group', f.group],
            ['Type', TYPE_LABEL[f.type]],
            ['Shown to partners', f.partnerVisible ? 'Yes' : 'No - staff only'],
            ['Required', f.required ? 'Yes' : 'No'],
          ]} />
        )}
      </Flex>
    </Drawer>
  );
}
