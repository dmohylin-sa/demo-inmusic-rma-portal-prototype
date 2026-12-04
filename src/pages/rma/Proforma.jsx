import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Table, Button, Modal, Form, Input, Select, Row, Col, Segmented, Tag, App as AntdApp, Alert } from 'antd';
import { UserAddOutlined, PlusCircleOutlined, InfoCircleOutlined, StarOutlined, UserOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader } from '../../components/common.jsx';
import { fmtDate, initials } from '../../lib/format.js';
import { G } from '../../theme.js';

const COUNTRIES = [
  { value: 'US', label: 'United States' }, { value: 'CA', label: 'Canada' }, { value: 'UK', label: 'United Kingdom' },
  { value: 'IE', label: 'Ireland' }, { value: 'DE', label: 'Germany' }, { value: 'NL', label: 'Netherlands' },
  { value: 'BE', label: 'Belgium' }, { value: 'ES', label: 'Spain' }, { value: 'JP', label: 'Japan' },
];

export default function Proforma() {
  const { state, createProforma } = useStore();
  const { message } = AntdApp.useApp();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const rows = state.proforma.map((p) => ({ ...p, rmaCount: state.rmas.filter((r) => r.proformaId === p.id).length }));

  const save = async () => {
    const v = await form.validateFields();
    const id = createProforma(v);
    setOpen(false);
    form.resetFields();
    message.success(`${v.name} set up as PROFORMA contact ${id}`);
  };

  return (
    <div>
      <PageHeader
        title="PROFORMA contacts"
        desc="End users and artists who cannot organise a return through their place of purchase. Set them up as a PROFORMA contact, then raise a direct RMA for them."
        wbs={['proforma', 'singleRma']}
        extra={<Button type="primary" icon={<UserAddOutlined />} onClick={() => setOpen(true)}>New PROFORMA contact</Button>}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={17}>
          <Card styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              dataSource={rows}
              pagination={false}
              scroll={{ x: 760 }}
              columns={[
                {
                  title: 'Contact', key: 'n',
                  render: (_, p) => (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span className="avatar-initials" style={p.kind === 'Artist' ? { background: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', color: G.ink } : undefined}>{initials(p.name)}</span>
                      <div>
                        <div style={{ fontWeight: 700 }}>{p.name}</div>
                        <div className="muted small">{p.id} · {p.email}</div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Type', key: 'k',
                  render: (_, p) => <Tag style={{ border: 'none', background: p.kind === 'Artist' ? 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))' : 'var(--ant-color-fill-tertiary)', color: G.ink }}>{p.kind === 'Artist' ? <StarOutlined /> : <UserOutlined />} {p.kind}</Tag>,
                },
                { title: 'Country', dataIndex: 'country', key: 'c' },
                { title: 'RMAs', dataIndex: 'rmaCount', key: 'r', render: (v) => <b>{v}</b> },
                { title: 'Created', key: 'd', render: (_, p) => <span className="small">{fmtDate(p.createdAt)}<div className="muted">{p.createdBy}</div></span> },
                {
                  title: '', key: 'a', width: 130,
                  render: (_, p) => <Button size="small" type="primary" ghost icon={<PlusCircleOutlined />} onClick={() => nav(`/rma/new?proforma=${p.id}`)}>Raise RMA</Button>,
                },
              ]}
              expandable={{ expandedRowRender: (p) => <div className="small" style={{ color: G.ink2 }}><b>Address:</b> {p.address} · <b>Phone:</b> {p.phone}{p.note ? <> · <b>Note:</b> {p.note}</> : null}</div> }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={7}>
          <Card title={<span><InfoCircleOutlined /> How PROFORMA works</span>}>
            <div className="panel" style={{ marginBottom: 12 }}>
              <b>Repair or like-for-like replacement only - credit excluded.</b>
              <div className="small" style={{ marginTop: 4, color: G.ink2 }}>The Credit work order is hidden for PROFORMA RMAs, in the form and in the approval queue.</div>
            </div>
            <ul className="small" style={{ paddingLeft: 18, color: G.ink2, margin: 0, display: 'grid', gap: 6 }}>
              <li>Only CX agents and the Super Admin can create PROFORMA contacts.</li>
              <li>PROFORMA requests always go to the approval queue - they never auto-approve.</li>
              <li>The RMA follows the standard flow: goods-in, technician, outcome.</li>
              <li>The contact receives the same Freshdesk emails as a retailer.</li>
            </ul>
          </Card>
        </Col>
      </Row>

      <Modal open={open} onCancel={() => setOpen(false)} onOk={save} okText="Create contact" title="New PROFORMA contact" width={640}>
        <Alert type="info" showIcon style={{ marginBottom: 14 }} title="Use this when an end user or artist cannot return the unit through the store they bought it from." />
        <Form form={form} layout="vertical" initialValues={{ kind: 'End user', country: 'US' }}>
          <Form.Item name="kind" label="Contact type">
            <Segmented options={['End user', 'Artist']} />
          </Form.Item>
          <Row gutter={12}>
            <Col xs={24} md={12}><Form.Item name="name" label="Full name" rules={[{ required: true, message: 'Enter a name' }]}><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="phone" label="Telephone"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="country" label="Country" rules={[{ required: true }]}><Select options={COUNTRIES} /></Form.Item></Col>
            <Col xs={24}><Form.Item name="address" label="Address" rules={[{ required: true, message: 'Enter an address' }]}><Input.TextArea rows={2} /></Form.Item></Col>
            <Col xs={24}><Form.Item name="note" label="Internal note"><Input placeholder="e.g. Touring artist, priority turnaround" /></Form.Item></Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
