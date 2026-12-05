import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Row, Col, Card, Input, Button, Alert, Select, Radio, Checkbox, Upload, Space, Flex, Tag, Result, Empty, App as AntdApp, Tooltip,
} from 'antd';
import {
  ScanOutlined, CheckCircleOutlined, CameraOutlined, EnvironmentOutlined, UserSwitchOutlined, WarningOutlined,
  ReloadOutlined, PrinterOutlined, ApiOutlined, BarcodeOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { S, CONDITIONS, RETURN_ACCESSORIES, STATUS } from '../../data/constants.js';
import { PageHeader, StatusTag, SerialText, ProductThumb, KvColumns } from '../../components/common.jsx';
import StageRail from '../../design/base/components/StageRail';
import { decodeSerial } from '../../lib/serial.js';
import { dayjs, fmtDateTime } from '../../lib/format.js';
import { G } from '../../theme.js';

const STEPS = [
  { key: 'rec', label: 'Received' },
  { key: 'ver', label: 'Verify unit' },
  { key: 'loc', label: 'Book location & assign technician' },
];

// Simplified receiving screen for goods-in (WBS epic "Warehouse Logistics & Goods-In").
export default function GoodsInStation() {
  const { state, me, centreById, productById, userById, receiveRma, verifyRma, assignRma } = useStore();
  const { message } = AntdApp.useApp();
  const [params, setParams] = useSearchParams();
  const inputRef = useRef(null);

  const [centreId, setCentreId] = useState(me.centreId || 'US-RNO');
  const centre = centreById(centreId);
  const [scan, setScan] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [step, setStep] = useState(0);
  const [discrepancies, setDiscrepancies] = useState(null);
  const [assigned, setAssigned] = useState(null);

  // verification form
  const [vSerial, setVSerial] = useState('');
  const [vProduct, setVProduct] = useState(null);
  const [vCondition, setVCondition] = useState('Like New');
  const [vComment, setVComment] = useState('');
  const [vAcc, setVAcc] = useState([]);
  const [photos, setPhotos] = useState([]);
  // assignment form
  const [location, setLocation] = useState(null);
  const [techId, setTechId] = useState(null);
  // Errors show at the field once a step was tried, and clear as the field is fixed (ux-behaviour B6, B10).
  const [vTried, setVTried] = useState(false);
  const [aTried, setATried] = useState(false);

  const rma = activeId ? state.rmas.find((r) => r.id === activeId) : null;
  const atCentre = state.rmas.filter((r) => r.serviceCentreId === centreId);
  const expected = atCentre.filter((r) => r.status === S.APPROVED);
  const todays = atCentre.filter((r) => r.dateReceived && dayjs(r.dateReceived).isSame(dayjs(), 'day'))
    .sort((a, b) => (a.dateReceived < b.dateReceived ? 1 : -1));
  const techs = state.users.filter((u) => u.role === 'tech' && u.centreId === centreId && u.active);
  const openJobs = (uid) => state.rmas.filter((r) => r.techId === uid && [S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO].includes(r.status)).length;

  const loadVerifyForm = (r) => {
    setVSerial(r.received?.serial || r.serial || '');
    setVProduct(r.received?.productId || r.productId);
    setVCondition(r.received?.condition || r.condition || 'Like New');
    setVComment(r.received?.conditionComment || '');
    setVAcc(r.received?.accessories || r.accessories || []);
    setPhotos((r.received?.photos || []).map((n, i) => ({ uid: `p${i}`, name: n, status: 'done' })));
    setLocation(r.location || null);
    setTechId(r.techId || null);
  };

  const open = (r, resumed) => {
    setActiveId(r.id);
    setVTried(false); setATried(false);
    setDiscrepancies(r.received?.discrepancies?.length ? r.received.discrepancies : r.received ? [] : null);
    setAssigned(null);
    loadVerifyForm(r);
    if (!r.received) setStep(1);
    else if (!r.techId) setStep(2);
    else { setStep(3); setAssigned({ tech: userById(r.techId)?.name, location: r.location }); }
    if (resumed) setInfo(`${r.rmaNo} was already received - picking up where it was left.`);
  };

  const reset = () => {
    setActiveId(null); setStep(0); setScan(''); setError(null); setInfo(null); setDiscrepancies(null); setAssigned(null);
    if (params.get('rma')) setParams({});
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const doScan = (raw) => {
    setError(null); setInfo(null);
    const value = String(raw || '').trim().toUpperCase().split('|')[0];
    if (!value) { setError('Scan a QR code or barcode, or type the RMA number.'); return; }
    const r = state.rmas.find((x) => (x.rmaNo || '').toUpperCase() === value || (x.reqNo || '').toUpperCase() === value);
    if (!r) { setError(`No RMA found for "${raw}". Check the paperwork - parcels without an RMA number go to the exceptions shelf.`); return; }
    const ref = r.rmaNo || r.reqNo;
    if (r.serviceCentreId !== centreId) {
      setError(`${ref} is routed to ${centreById(r.serviceCentreId)?.name}, not ${centre?.name}. Do not book it in here.`);
      return;
    }
    switch (r.status) {
      case S.PENDING: setError(`${ref} is still Pending Approval - it has no RMA number yet. Hold the parcel and contact CX.`); return;
      case S.DECLINED: setError(`${ref} was declined (${r.declineReason || 'see ticket'}). Refuse the parcel or return it to sender.`); return;
      case S.COMPLETE: setError(`${ref} is already Complete. This looks like a duplicate scan.`); return;
      case S.WITH_TECH: case S.ISO_SPARES: case S.ISO_INFO: case S.ESTIMATE: case S.AWAIT_CUST:
        setError(`${ref} is already with a technician (${STATUS[r.status].label}).`); return;
      case S.RECEIVED: open(r, true); return;
      case S.APPROVED:
        receiveRma(r.id);
        message.success(`${ref} received`);
        open({ ...r, status: S.RECEIVED, received: null, techId: null });
        return;
      default: setError(`${ref} cannot be received in status ${r.status}.`);
    }
  };

  // ?rma=<id> from the overview: pre-select the parcel (received units open straight away).
  useEffect(() => {
    const id = params.get('rma');
    if (!id) return;
    const r = state.rmas.find((x) => x.id === id);
    if (!r) return;
    if (r.serviceCentreId && me.role === 'admin') setCentreId(r.serviceCentreId);
    if (r.status === S.APPROVED) {
      setScan(r.rmaNo);
      setInfo(`Parcel ${r.rmaNo} selected - press Scan (or scan the label) to confirm receipt.`);
      setTimeout(() => inputRef.current?.focus(), 50);
    } else if (r.status === S.RECEIVED) {
      open(r, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const verifyErrors = {
    serial: !vSerial.trim() ? 'Enter the serial printed on the unit, or TBA if it has none' : null,
    comment: vCondition !== 'Like New' && !vComment.trim() ? `Describe the marks, damage or wear - required for ${vCondition}` : null,
  };
  const assignErrors = {
    location: !location ? 'Pick the shelf location the unit goes to' : null,
    tech: !techId ? 'Pick the technician who repairs it' : null,
  };
  const fieldError = (tried, text) => (tried && text ? <div className="small" role="alert" style={{ color: G.negPressed, fontWeight: 600, marginTop: 4 }}>{text}</div> : null);

  const confirmVerify = () => {
    setVTried(true);
    if (verifyErrors.serial || verifyErrors.comment) return;
    const list = verifyRma(rma.id, {
      serial: vSerial.trim(), productId: vProduct, condition: vCondition, conditionComment: vComment.trim(),
      accessories: vAcc, photos: photos.map((p) => p.name),
    });
    setDiscrepancies(list);
    setStep(2);
    if (list.length) message.warning('Discrepancies found - the CX agent has been notified');
    else message.success('Unit matches the request');
  };

  const confirmAssign = () => {
    setATried(true);
    if (assignErrors.location || assignErrors.tech) return;
    assignRma(rma.id, { location, techId });
    setAssigned({ tech: userById(techId)?.name, location });
    setStep(3);
    message.success(`${rma.rmaNo} booked into ${location} and assigned to ${userById(techId)?.name}`);
  };

  const product = rma ? productById(rma.productId) : null;
  const decoded = decodeSerial(vSerial);
  const requested = rma?.accessories || [];

  const productOptions = useMemo(() => state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` })), [state.products]);

  return (
    <div>
      <PageHeader
        eyebrow={centre?.name}
        title="Scan & receive"
        desc="Scan the QR code or barcode on the RMA paperwork. The unit is marked Received, Freshdesk is updated, then you check it and hand it to a technician."
        wbs={['receipt', 'verify', 'assign', 'goodsInAccess']}
        extra={me.role === 'admin' ? [
          <Select key="c" value={centreId} onChange={(v) => { setCentreId(v); reset(); }} style={{ minWidth: 260 }}
            options={state.centres.map((c) => ({ value: c.id, label: c.name }))} />,
        ] : null}
      />

      <Flex vertical gap={24}>
        {!rma && (
          <div className="scan-box">
            <span className="icon-chip" style={{ background: 'var(--ant-color-primary-bg)', color: G.accentPressed, width: 64, height: 64, fontSize: 30, marginBottom: 12 }}><BarcodeOutlined /></span>
            <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>Scan the parcel&apos;s RMA label</div>
            <div className="muted" style={{ marginBottom: 16 }}>A USB or camera scanner types into this box. You can also type the RMA number.</div>
            <Space.Compact style={{ width: '100%', maxWidth: 560 }}>
              <Input
                ref={inputRef}
                autoFocus
                size="large"
                prefix={<ScanOutlined />}
                placeholder="Scan QR / barcode or type RMA number"
                value={scan}
                onChange={(e) => setScan(e.target.value)}
                onPressEnter={() => doScan(scan)}
              />
              <Button size="large" type="primary" onClick={() => doScan(scan)}>Scan</Button>
            </Space.Compact>
            {error ? <Alert type="error" showIcon title={error} style={{ marginTop: 16, textAlign: 'left', maxWidth: 560, marginInline: 'auto' }} /> : null}
            {info ? <Alert type="info" showIcon title={info} style={{ marginTop: 16, textAlign: 'left', maxWidth: 560, marginInline: 'auto' }} /> : null}
            <div style={{ marginTop: 20 }}>
              <div className="muted small" style={{ fontWeight: 700, marginBottom: 8 }}>Simulate a scan - parcels expected at this site</div>
              {expected.length ? (
                <Space wrap style={{ justifyContent: 'center' }}>
                  {expected.map((r) => (
                    <Tag key={r.id} onClick={() => { setScan(r.rmaNo); doScan(`${r.rmaNo}|${r.serial}`); }}
                      style={{ cursor: 'pointer', background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed, border: `1px solid ${G.bg3}`, padding: '4px 12px', fontSize: 13 }}>
                      <ScanOutlined /> {r.rmaNo} · {r.productName}
                    </Tag>
                  ))}
                </Space>
              ) : <span className="muted small">No parcels expected. Approve an RMA as a CX agent to create one.</span>}
            </div>
          </div>
        )}

        {rma && step >= 1 && step < 3 ? (
          <Flex vertical gap={12}>
            <Alert
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              title={<b>{rma.rmaNo} received</b>}
              description={<span>Date Received stamped {fmtDateTime(rma.dateReceived)} by {rma.receivedBy}. <ApiOutlined /> Freshdesk ticket #{rma.ticketNo} updated and the customer notified.</span>}
            />
            {info ? <Alert type="info" showIcon title={info} closable onClose={() => setInfo(null)} /> : null}
          </Flex>
        ) : null}

        {/* The unit being received: identity, status and the receiving rail, before the step form. */}
        {rma ? (
          <Card title="Parcel" extra={<StatusTag status={rma.status} />}>
            <Flex vertical gap={16}>
              <Space size={12}>
                <ProductThumb product={product} size={48} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16, color: G.accentPressed }}>{rma.rmaNo}</div>
                  <div style={{ fontWeight: 700 }}>{rma.brand} {rma.productName}</div>
                </div>
              </Space>
              {step < 3 ? <StageRail stages={STEPS} current={step} /> : null}
              <KvColumns rows={[
                ['Account', rma.accountName],
                ['Customer', rma.customerName],
                ['Serial', <SerialText key="s" serial={rma.serial} hover={false} />],
                ['Condition stated', rma.condition],
                ['Accessories stated', requested.length ? requested.join(', ') : 'None listed'],
                ['Consignment', rma.consignmentNo || '-'],
              ]} />
              <div className="panel small">
                Goods-in sees only what is needed to receive the unit. Fault details, repair records, costs and the product database are hidden for this role.
              </div>
            </Flex>
          </Card>
        ) : null}

        {rma && step === 1 && (
          <Card title="Step 2 - Verify the unit against the request">
            <Row gutter={[16, 12]}>
              <Col xs={24} md={12}>
                <div className="small muted" style={{ fontWeight: 700 }}>Serial on the request</div>
                <div style={{ margin: '4px 0 10px' }}><SerialText serial={rma.serial} /></div>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Serial on the unit</div>
                <Input value={vSerial} onChange={(e) => setVSerial(e.target.value)} prefix={<BarcodeOutlined />} placeholder="Scan or type the serial, or TBA"
                  status={vTried && verifyErrors.serial ? 'error' : undefined} />
                {fieldError(vTried, verifyErrors.serial)}
                <div className="small" style={{ marginTop: 4, color: decoded?.valid ? G.posText : G.ink3 }}>
                  {decoded?.valid ? decoded.label : decoded?.tba ? 'Serial unknown (TBA)' : vSerial ? 'Not in the inMusic format' : ''}
                  {vSerial && vSerial !== rma.serial ? <b style={{ color: G.warnPressed }}> · differs from the request</b> : null}
                </div>
              </Col>
              <Col xs={24} md={12}>
                <div className="small muted" style={{ fontWeight: 700 }}>Product on the request</div>
                <div style={{ margin: '4px 0 10px', fontWeight: 700 }}>{rma.brand} {rma.productName}</div>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Product received</div>
                <Select value={vProduct} onChange={setVProduct} options={productOptions} showSearch optionFilterProp="label" style={{ width: '100%' }} />
                {vProduct !== rma.productId ? <div className="small" style={{ color: G.warnPressed, fontWeight: 700, marginTop: 4 }}>Differs from the request</div> : null}
              </Col>
              <Col xs={24}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>
                  Physical condition <span className="muted">(customer said: {rma.condition})</span>
                </div>
                <Radio.Group value={vCondition} onChange={(e) => setVCondition(e.target.value)} optionType="button" buttonStyle="solid"
                  options={CONDITIONS.map((c) => ({ value: c, label: c }))} style={{ flexWrap: 'wrap', display: 'flex', gap: 4 }} />
                <Input.TextArea rows={2} style={{ marginTop: 8 }} value={vComment} onChange={(e) => setVComment(e.target.value)}
                  placeholder={vCondition === 'Like New' ? 'Optional comment' : 'Required: describe marks, damage or wear'}
                  status={vTried && verifyErrors.comment ? 'error' : undefined} />
                {fieldError(vTried, verifyErrors.comment)}
              </Col>
              <Col xs={24}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Accessories physically received</div>
                <Checkbox.Group value={vAcc} onChange={setVAcc} style={{ width: '100%' }}>
                  <Row gutter={[8, 6]}>
                    {RETURN_ACCESSORIES.map((a) => (
                      <Col xs={24} sm={12} key={a}>
                        <Checkbox value={a}>
                          {a}{' '}
                          {requested.includes(a) ? <Tag style={{ background: 'var(--ant-color-primary-bg)', color: G.accentPressed, border: 'none', fontSize: 10.5 }}>on request</Tag> : null}
                        </Checkbox>
                      </Col>
                    ))}
                  </Row>
                </Checkbox.Group>
                <div className="muted small" style={{ marginTop: 6 }}>Untick anything listed on the request that is not in the box.</div>
              </Col>
              <Col xs={24}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Photos of the unit</div>
                <Space wrap>
                  <Upload multiple listType="text" fileList={photos} beforeUpload={() => false} onChange={({ fileList }) => setPhotos(fileList)} accept="image/*,video/*">
                    <Button icon={<CameraOutlined />}>Add photos</Button>
                  </Upload>
                  <Button type="link" onClick={() => setPhotos((p) => [...p, { uid: `s${Date.now()}`, name: `Goods-in photo ${p.length + 1}.jpg`, status: 'done' }])}>Take sample photo</Button>
                </Space>
              </Col>
            </Row>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <Button onClick={reset}>Cancel</Button>
              <Button type="primary" icon={<CheckCircleOutlined />} onClick={confirmVerify}>Confirm verification</Button>
            </div>
          </Card>
        )}

        {rma && step === 2 && (
          <Flex vertical gap={24}>
            {discrepancies && discrepancies.length ? (
              <Alert type="warning" showIcon icon={<WarningOutlined />}
                title={<b>CX agent notified - {discrepancies.length} discrepancy(ies)</b>}
                description={<ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{discrepancies.map((d) => <li key={d}>{d}</li>)}</ul>} />
            ) : discrepancies ? (
              <Alert type="success" showIcon title="Unit matches the request - no follow-up needed" />
            ) : null}
            <Card title="Step 3 - Book a location and assign a technician">
              <Row gutter={[16, 12]}>
                <Col xs={24} md={12}>
                  <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}><EnvironmentOutlined /> Warehouse location</div>
                  <Select value={location} onChange={setLocation} placeholder="Pick a location" style={{ width: '100%' }}
                    status={aTried && assignErrors.location ? 'error' : undefined}
                    options={(centre?.locations || []).map((l) => ({ value: l, label: l }))} />
                  {fieldError(aTried, assignErrors.location)}
                  <div className="muted small" style={{ marginTop: 4 }}>Locations are set up per service centre by the Super Admin.</div>
                </Col>
                <Col xs={24} md={12}>
                  <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}><UserSwitchOutlined /> Service technician</div>
                  <Select value={techId} onChange={setTechId} placeholder="Pick a technician" style={{ width: '100%' }}
                    options={techs.map((t) => ({ value: t.id, label: `${t.name} - ${openJobs(t.id)} open job(s)` }))}
                    status={aTried && assignErrors.tech ? 'error' : undefined}
                    notFoundContent="No technicians set up for this centre" />
                  {fieldError(aTried, assignErrors.tech)}
                  <div className="muted small" style={{ marginTop: 4 }}>Date Assigned is stamped and the job appears in the technician&apos;s Jobs Waiting list.</div>
                </Col>
              </Row>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                <Button onClick={() => setStep(1)}>Back to verification</Button>
                <Button type="primary" icon={<CheckCircleOutlined />} onClick={confirmAssign}>Book &amp; assign</Button>
              </div>
            </Card>
          </Flex>
        )}

        {rma && step === 3 && (
          <Card>
            <Result
              status="success"
              title={`Job is now in ${assigned?.tech || userById(rma.techId)?.name}'s Jobs Waiting list`}
              subTitle={`${rma.rmaNo} booked to location ${assigned?.location || rma.location} at ${centre?.name}.`}
              extra={[
                <Button key="n" type="primary" icon={<ReloadOutlined />} onClick={reset}>Scan next parcel</Button>,
                <Button key="p" icon={<PrinterOutlined />} onClick={() => message.info('Location label sent to the goods-in printer (simulated)')}>Print location label</Button>,
              ]}
            >
              <StageRail stages={STEPS} current={3} />
            </Result>
          </Card>
        )}

        <Card title={`Today's receipts at ${centre?.name?.replace('inMusic ', '') || 'this site'}`}
          extra={<span className="muted small">{todays.length} unit(s)</span>}>
          {todays.length ? todays.map((r) => (
            <div className="file-row" key={r.id}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{r.rmaNo} · {r.brand} {r.productName}</div>
                <div className="muted small">
                  {dayjs(r.dateReceived).format('HH:mm')} · {r.receivedBy}
                  {r.location ? ` · ${r.location}` : ' · no location yet'}
                  {r.techId ? ` · ${userById(r.techId)?.name}` : ''}
                  {r.received?.discrepancies?.length ? ' · discrepancy flagged' : ''}
                </div>
              </div>
              <StatusTag status={r.status} />
              {r.status === S.RECEIVED && !r.techId ? (
                <Tooltip title="Finish verification and assignment">
                  <Button size="small" onClick={() => open(r, true)}>Continue</Button>
                </Tooltip>
              ) : null}
            </div>
          )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing received yet today" />}
        </Card>
      </Flex>
    </div>
  );
}
