import { useState } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Switch, Tag, Row, Col, Flex, App as AntdApp } from 'antd';
import { PlusOutlined, FormOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, WbsOnly } from '../../components/common.jsx';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { G } from '../../theme.js';

const GROUPS = ['Identity', 'Customer', 'Product', 'Problem', 'Logistics', 'Service', 'Custom'];
const TYPES = ['Text', 'Number', 'Date', 'Select', 'Multi-select', 'Checkbox', 'Checklist', 'File upload', 'Lookup'];
const WRITERS = ['Retailer', 'CX Agent', 'Goods-In', 'Technician', 'Portal'];

export default function Fields() {
  const { state, addField } = useStore();
  const { message } = AntdApp.useApp();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState('all');
  const [form] = Form.useForm();
  const rows = state.fields.filter((f) => group === 'all' || f.group === group);

  const save = async () => {
    const v = await form.validateFields();
    const key = v.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (state.fields.some((f) => f.key === key)) { form.setFields([{ name: 'label', errors: ['A field with this name already exists'] }]); return; }
    addField({ key, label: v.label, group: v.group, type: v.type, required: !!v.required, writers: (v.writers || []).join(', ') || 'CX Agent' });
    setOpen(false);
    form.resetFields();
    message.success(`Field "${v.label}" added to the RMA record`);
  };

  return (
    <div>
      <PageHeader
        title="RMA fields"
        desc="The fields on the RMA record, who writes each one, and custom fields added by the Super Admin."
        wbs={['superAdmin']}
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Add field</Button>}
      />
      <Card styles={{ body: { padding: 0 } }}>
        <Flex style={{ padding: 14 }} gap={10} align="center" wrap>
          <FilterDrawer activeCount={group !== 'all' ? 1 : 0} onReset={() => setGroup('all')}>
            <div>
              <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Group</div>
              <Select value={group} onChange={setGroup} style={{ width: '100%' }} options={[{ value: 'all', label: 'All groups' }, ...GROUPS.map((g) => ({ value: g, label: g }))]} />
            </div>
          </FilterDrawer>
          <span className="muted small" style={{ flex: '1 1 260px' }}><FormOutlined /> <WbsOnly>WBS Super Admin Control: "can change any field / create fields". </WbsOnly>This list is a subset of the full record.</span>
        </Flex>
        <Table
          rowKey="key"
          dataSource={rows}
          pagination={false}
          scroll={{ x: 820 }}
          columns={[
            { title: 'Field', key: 'l', render: (_, f) => <div><b>{f.label}</b>{f.custom ? <Tag style={{ marginLeft: 8, border: 'none', background: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', color: G.ink }}>Custom</Tag> : null}<div className="muted small mono">{f.key}</div></div> },
            { title: 'Group', dataIndex: 'group', key: 'g', render: (v) => <Tag style={{ border: 'none', background: 'var(--ant-color-fill-tertiary)' }}>{v}</Tag> },
            { title: 'Type', dataIndex: 'type', key: 't' },
            { title: 'Required', dataIndex: 'required', key: 'r', render: (v) => (v ? <b style={{ color: G.accentPressed }}>Yes</b> : <span className="muted">No</span>) },
            { title: 'Written by', dataIndex: 'writers', key: 'w', render: (v) => <span className="small">{v}</span> },
          ]}
        />
      </Card>

      <Modal open={open} onCancel={() => setOpen(false)} onOk={save} okText="Add field" title="Add a custom RMA field" width={600}>
        <Form form={form} layout="vertical" initialValues={{ group: 'Custom', type: 'Text', required: false, writers: ['CX Agent'] }}>
          <Form.Item name="label" label="Field label" rules={[{ required: true, message: 'Enter a label' }]}><Input placeholder="e.g. Insurance claim number" /></Form.Item>
          <Row gutter={12}>
            <Col xs={24} md={12}><Form.Item name="group" label="Group"><Select options={GROUPS.map((g) => ({ value: g, label: g }))} /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="type" label="Type"><Select options={TYPES.map((t) => ({ value: t, label: t }))} /></Form.Item></Col>
          </Row>
          <Form.Item name="writers" label="Who can write it"><Select mode="multiple" options={WRITERS.map((w) => ({ value: w, label: w }))} /></Form.Item>
          <Form.Item name="required" label="Required" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
