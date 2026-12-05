import { useState } from 'react';
import { Card, Row, Col, Tag, Input, Button, Space, Modal, Form, Select, Flex, App as AntdApp, Alert } from 'antd';
import { EnvironmentOutlined, PlusOutlined, CarOutlined, ToolOutlined, ShopOutlined, BranchesOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, PhaseTag, WbsOnly } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { initials } from '../../lib/format.js';
import { G } from '../../theme.js';

function AddLocation({ centre }) {
  const { update } = useStore();
  const { message } = AntdApp.useApp();
  const [v, setV] = useState('');
  const add = () => {
    const code = v.trim().toUpperCase();
    if (!code) return;
    if (centre.locations.includes(code)) { message.warning(`${code} already exists`); return; }
    update((d) => { d.centres.find((c) => c.id === centre.id).locations.push(code); });
    setV('');
    message.success(`Location ${code} added to ${centre.name}`);
  };
  return (
    <Space.Compact style={{ width: '100%', marginTop: 8 }}>
      <Input size="small" placeholder="New location code, e.g. C-01" value={v} onChange={(e) => setV(e.target.value)} onPressEnter={add} />
      <Button size="small" icon={<PlusOutlined />} onClick={add}>Add</Button>
    </Space.Compact>
  );
}

export default function Centres() {
  const { state, update, userById } = useStore();
  const { message } = AntdApp.useApp();
  const { gap } = useDesign();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const save = async () => {
    const v = await form.validateFields();
    const id = `${v.code.toUpperCase()}-${v.type === '3P' ? '3P' : 'INT'}`;
    update((d) => {
      d.centres.push({
        id, code: v.code.toUpperCase(), name: v.name, type: v.type, country: v.country, address: v.address,
        regions: v.regions || [], courier: v.courier || '-', locations: ['GOODS-IN'], techIds: [],
      });
    });
    setOpen(false);
    form.resetFields();
    message.success(`${v.name} added - assign technicians by creating users for this centre`);
  };

  return (
    <div>
      <PageHeader
        title="Service centres & locations"
        desc="Warehouse addresses, the regions each centre supports, its storage locations and its technicians. Goods-in picks from these lists when booking a unit in."
        wbs={['centresSetup', 'assign', 'superAdmin']}
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Add service centre</Button>}
      />
      <Flex vertical gap={24}>
        <WbsOnly>
          <Alert type="warning" showIcon
            title={<span><PhaseTag phase="Open question" style={{ marginRight: 8 }} />The goods-in flow needs a pre-configured location list, but no WBS story says who maintains it. Shown here under the Super Admin.</span>} />
        </WbsOnly>

        <Card size="small" title={<span><BranchesOutlined /> Routing - ship-to centre is set automatically from the return country</span>}>
          <Space wrap>
            {state.centres.map((c) => (
              <span key={c.id} className="wbs-chip" style={{ borderStyle: 'solid', color: G.ink }}>
                {c.regions.join(', ') || '-'} <span style={{ color: G.ink3 }}>to</span> <b>{c.name.replace('inMusic ', '').replace(' Service Centre', '')}</b>
              </span>
            ))}
          </Space>
          <div className="muted small" style={{ marginTop: 8 }}>CX agents can re-assign an RMA to another centre at any time.</div>
        </Card>

        <Row gutter={[gap, gap]}>
          {state.centres.map((c) => {
            const techs = c.techIds.map((id) => userById(id)).filter(Boolean);
            const openCount = state.rmas.filter((r) => r.serviceCentreId === c.id && !['COMPLETE', 'DECLINED', 'PENDING'].includes(r.status)).length;
            return (
              <Col xs={24} md={12} xl={8} key={c.id}>
                <Card style={{ height: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 15.5 }}>{c.name}</div>
                      <div className="muted small">{c.id}</div>
                    </div>
                    <Tag style={{ border: 'none', height: 'fit-content', background: c.type === 'Internal' ? 'var(--ant-color-primary-bg)' : 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', color: c.type === 'Internal' ? G.accentPressed : G.ink }}>
                      {c.type === 'Internal' ? <ShopOutlined /> : <ToolOutlined />} {c.type === 'Internal' ? 'Internal' : '3P partner'}
                    </Tag>
                  </div>
                  <div className="small" style={{ marginTop: 10, color: G.ink2 }}><EnvironmentOutlined /> {c.address}</div>
                  <div className="small" style={{ marginTop: 4, color: G.ink2 }}><CarOutlined /> Courier: {c.courier} · {openCount} open unit(s)</div>
                  <div className="small" style={{ marginTop: 10, fontWeight: 700, color: G.ink3 }}>Regions supported</div>
                  <Space wrap size={4}>{c.regions.map((r) => <Tag key={r} style={{ border: 'none', background: 'var(--ant-color-fill-tertiary)' }}>{r}</Tag>)}</Space>
                  <div className="small" style={{ marginTop: 10, fontWeight: 700, color: G.ink3 }}>Locations ({c.locations.length})</div>
                  <Space wrap size={4}>{c.locations.map((l) => <Tag key={l} className="mono" style={{ border: '1px solid var(--ant-color-border-secondary)', background: 'var(--ant-color-bg-container)' }}>{l}</Tag>)}</Space>
                  <AddLocation centre={c} />
                  <div className="small" style={{ marginTop: 12, fontWeight: 700, color: G.ink3 }}>Service technicians</div>
                  {techs.length ? (
                    <Space wrap>
                      {techs.map((t) => (
                        <span key={t.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span className="avatar-initials" style={{ width: 26, height: 26, fontSize: 10, borderRadius: 8 }}>{initials(t.name)}</span>
                          <span className="small" style={{ fontWeight: 600 }}>{t.name}</span>
                        </span>
                      ))}
                    </Space>
                  ) : <span className="muted small">None set up yet - onboarding planned in roll-out wave 2</span>}
                </Card>
              </Col>
            );
          })}
        </Row>
      </Flex>

      <Modal open={open} onCancel={() => setOpen(false)} onOk={save} okText="Add centre" title="Add service centre" width={620}>
        <Form form={form} layout="vertical" initialValues={{ type: '3P' }}>
          <Row gutter={12}>
            <Col xs={24} md={16}><Form.Item name="name" label="Name" rules={[{ required: true }]}><Input placeholder="3P Service Centre - Italy" /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item name="code" label="Code" rules={[{ required: true }]}><Input placeholder="IT" maxLength={4} /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="type" label="Type"><Select options={[{ value: 'Internal', label: 'Internal' }, { value: '3P', label: '3P partner' }]} /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="country" label="Country" rules={[{ required: true }]}><Input placeholder="IT" /></Form.Item></Col>
            <Col xs={24}><Form.Item name="address" label="Warehouse address" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col xs={24} md={14}><Form.Item name="regions" label="Regions supported"><Select mode="tags" placeholder="IT, SM, VA" /></Form.Item></Col>
            <Col xs={24} md={10}><Form.Item name="courier" label="Courier"><Input placeholder="BRT" /></Form.Item></Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
