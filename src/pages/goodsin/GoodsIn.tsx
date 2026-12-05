// Scan & receive (goods-in): scan the parcel, check the unit against the request, book a location and a technician.
// The goods-in team sees no costs, repair data or product database here, only the product name.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Alert, App, Button, Card, Checkbox, Col, Flex, Input, Radio, Row, Select, Space, Tooltip, Upload,
  type InputRef, type UploadFile,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ArrowRightOutlined, BarcodeOutlined, CameraOutlined, CheckCircleOutlined, CloseOutlined, EnvironmentOutlined,
  InfoCircleOutlined, PrinterOutlined, ScanOutlined, UploadOutlined, WarningOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { centresOf } from '../../store/scope';
import type { Condition, Rma, User } from '../../data/types';
import { CONDITIONS, RETURN_ACCESSORIES, STATUS, TECH_OPEN } from '../../data/constants';
import { EmptyState, FieldError, FieldLabel, Kv, PageHeader, RmaStatus, SerialText, PhoneTable } from '../../components/common';
import StageRail from '../../design/base/components/StageRail';
import { decodeSerial, normSerial } from '../../lib/serial';
import { fmtAgo, fmtDateTime, plural } from '../../lib/format';

const ref = (r: Rma) => r.rmaNo || r.reqNo;
const STEPS = [
  { key: 'verify', label: 'Verify the unit' },
  { key: 'book', label: 'Book location and technician' },
  { key: 'done', label: 'Done' },
];
const STEP_NAME = ['check', 'booking', 'summary'];

/** A label holds the RMA number; a QR payload may wrap it (a link or extra fields). Pull the number out. */
function parseScan(raw: string) {
  const s = raw.trim().toUpperCase();
  const m = s.match(/(RMA|REQ|INT)-[A-Z0-9]+(?:-[A-Z0-9]+)*/);
  return m ? m[0] : s;
}

type ScanError = { text: string; action?: { label: string; run: () => void } };
type Step = 0 | 1 | 2;

const linkBtn = { padding: 0, height: 'auto' } as const;

export default function GoodsIn() {
  const { db, me, rmaById, centreById, userById, receiveRma, verifyRma, assignRma } = useStore();
  const { message } = App.useApp();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const inputRef = useRef<InputRef>(null);

  const isAdmin = me?.role === 'superadmin';
  const mine = me ? centresOf(db, me) : [];
  const [pickedCentre, setPickedCentre] = useState<string>(() => {
    const fromLink = rmaById(params.get('rma'))?.serviceCentreId;
    return fromLink || mine[0] || db.centres[0]?.id || '';
  });
  const centreId = isAdmin ? pickedCentre : mine[0] || db.centres[0]?.id || '';
  /** Centres whose parcels this person may receive: the one the Super Admin picked, or the person's own. */
  const myCentreIds = isAdmin ? [centreId] : mine.length ? mine : db.centres.map((c) => c.id);
  const centre = centreById(centreId);

  // Scan field
  const [code, setCode] = useState('');
  const [scanErr, setScanErr] = useState<ScanError | null>(null);
  const [scanInfo, setScanInfo] = useState<string | null>(null);

  // The parcel being worked on
  const [activeId, setActiveId] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(0);
  const [diffs, setDiffs] = useState<string[] | null>(null);

  // Verify form (row 48)
  const [vSerial, setVSerial] = useState('');
  const [vProduct, setVProduct] = useState('');
  const [vCond, setVCond] = useState<Condition>('Like New');
  const [vComment, setVComment] = useState('');
  const [vAcc, setVAcc] = useState<string[]>([]);
  const [photos, setPhotos] = useState<UploadFile[]>([]);
  const [vTried, setVTried] = useState(false);

  // Booking form (row 49)
  const [loc, setLoc] = useState<string | undefined>(undefined);
  const [techId, setTechId] = useState<string | undefined>(undefined);
  const [bTried, setBTried] = useState(false);

  const rma = rmaById(activeId);
  const focusScan = () => { window.setTimeout(() => inputRef.current?.focus(), 60); };

  const techsAt = (cid: string): User[] => db.users.filter((u) => {
    if (u.role !== 'tech' || !u.active) return false;
    const cs = centresOf(db, u);
    return cs.length === 0 || cs.includes(cid);
  });
  const openJobs = (uid: string) => db.rmas.filter((r) => r.techId === uid && TECH_OPEN.includes(r.status)).length;
  const leastBusyTech = (cid: string) => [...techsAt(cid)].sort((a, b) => openJobs(a.id) - openJobs(b.id))[0]?.id;

  /** Opens a parcel at the step it has reached. */
  const open = (r: Rma) => {
    setActiveId(r.id);
    setScanErr(null);
    setScanInfo(null);
    setCode('');
    setVTried(false);
    setBTried(false);
    setVSerial(r.received?.serial || r.serial || '');
    setVProduct(r.received?.productId || r.productId);
    setVCond(r.received?.condition || r.condition || 'Like New');
    setVComment(r.received?.conditionComment || '');
    setVAcc(r.received?.accessories || r.accessories || []);
    setPhotos((r.received?.photos || []).map((n, i) => ({ uid: `p-${i}`, name: n, status: 'done' as const })));
    setLoc(r.location || undefined);
    setTechId(r.techId || leastBusyTech(r.serviceCentreId));
    setDiffs(r.received ? r.received.discrepancies : null);
    setStep(!r.received ? 0 : !r.techId ? 1 : 2);
  };

  const reset = () => {
    setActiveId(null);
    setStep(0);
    setDiffs(null);
    setCode('');
    setScanErr(null);
    setScanInfo(null);
    if (params.get('rma')) setParams({}, { replace: true });
    focusScan();
  };

  const doScan = (raw: string) => {
    setScanErr(null);
    setScanInfo(null);
    const value = parseScan(raw);
    if (!value) {
      setScanErr({ text: 'Nothing scanned yet. Scan the QR code or barcode on the RMA document, or type the RMA number and press Enter.' });
      return;
    }
    const r = db.rmas.find((x) => (x.rmaNo || '').toUpperCase() === value || x.reqNo.toUpperCase() === value);
    if (!r) {
      setScanErr({ text: `No RMA matches "${raw.trim()}". Check the number printed under the barcode and type it in. A parcel without an RMA number goes to the exceptions shelf.` });
      return;
    }
    const no = ref(r);
    if (r.status === 'PENDING') {
      setScanErr({ text: `${no} is still waiting for approval, so it cannot be received yet. Put the parcel on the hold shelf and tell the CX team.` });
      return;
    }
    if (r.status === 'DECLINED') {
      setScanErr({ text: `${no} was declined${r.declineReason ? ` (${r.declineReason})` : ''}. Do not book it in: refuse the parcel or return it to the sender.` });
      return;
    }
    if (!myCentreIds.includes(r.serviceCentreId)) {
      const c = centreById(r.serviceCentreId);
      setScanErr({
        text: `${no} is routed to ${c?.name || r.serviceCentreId}, not to ${centre?.name || 'this centre'}. Do not book it in here: send it on to that centre.`,
        action: isAdmin ? {
          label: `Switch to ${c?.code || r.serviceCentreId}`,
          run: () => {
            setPickedCentre(r.serviceCentreId);
            setScanErr(null);
            setCode(no);
            setScanInfo(`Now receiving at ${c?.name}. Press Receive parcel to receive ${no}.`);
            focusScan();
          },
        } : undefined,
      });
      return;
    }
    if (r.status === 'RECEIVED') {
      const next = !r.received ? 'It still needs its check.' : !r.techId ? 'It still needs a location and a technician.' : 'It is already booked in.';
      setScanErr({ text: `${no} was already received ${fmtAgo(r.dateReceived)}${r.receivedBy ? ` by ${r.receivedBy}` : ''}. ${next}`, action: { label: `Open ${no}`, run: () => open(r) } });
      return;
    }
    if (r.status === 'COMPLETE') {
      setScanErr({
        text: `${no} is already complete - this looks like a duplicate label. Put the parcel aside and tell the CX team.`,
        action: isAdmin ? { label: `Open ${no}`, run: () => nav(`/rmas/${r.id}`) } : undefined,
      });
      return;
    }
    if (r.status !== 'APPROVED') {
      setScanErr({
        text: `${no} is already with a technician (${STATUS[r.status].label}). There is nothing to receive.`,
        action: isAdmin ? { label: `Open ${no}`, run: () => nav(`/rmas/${r.id}`) } : undefined,
      });
      return;
    }
    receiveRma(r.id);
    message.success(`${no} received - ${r.ticketNo ? 'Freshdesk updated, customer notified' : 'logged on the record'}`);
    open(r);
  };

  // ?rma=ID from the dashboard: an approved parcel is ready to scan, a received one resumes at its step.
  const handled = useRef<string | null>(null);
  useEffect(() => {
    const id = params.get('rma');
    if (!id || handled.current === id) return undefined;
    // Deferred so the page has rendered first; marked handled only when it runs, so a remount handles it once.
    const t = window.setTimeout(() => {
      handled.current = id;
      const r = rmaById(id);
      if (!r) { setScanErr({ text: 'That link no longer matches an RMA. Scan the label on the parcel instead.' }); return; }
      if (isAdmin) setPickedCentre(r.serviceCentreId);
      if (r.status === 'APPROVED') {
        setCode(ref(r));
        setScanInfo(`${ref(r)} selected. Scan the label, or press Receive parcel once it is in front of you.`);
        focusScan();
      } else if (r.status === 'RECEIVED') {
        open(r);
      } else {
        doScan(ref(r));
      }
    }, 0);
    return () => window.clearTimeout(t);
    // open and doScan read this render's data; the link is handled once per id.
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const expected = db.rmas
    .filter((r) => r.status === 'APPROVED' && myCentreIds.includes(r.serviceCentreId))
    .sort((a, b) => (a.approvedAt || '').localeCompare(b.approvedAt || ''));
  const unfinished = db.rmas
    .filter((r) => r.status === 'RECEIVED' && r.kind === 'customer' && myCentreIds.includes(r.serviceCentreId) && (!r.received || !r.techId))
    .sort((a, b) => (a.dateReceived || '').localeCompare(b.dateReceived || ''));
  const pendingSample = db.rmas.find((r) => r.status === 'PENDING' && myCentreIds.includes(r.serviceCentreId));
  const elsewhereSample = db.rmas.find((r) => r.status === 'APPROVED' && !myCentreIds.includes(r.serviceCentreId));
  const scanSample = (no: string) => { setCode(no); doScan(no); };

  // ------------------------------------------------------------------ checks as people go (B6)
  const decoded = decodeSerial(vSerial);
  const serialDiffers = !!rma && !!vSerial.trim() && normSerial(vSerial) !== normSerial(rma.serial);
  const serialProduct = decoded?.valid ? db.products.find((p) => p.pid === decoded.pid) : undefined;
  const vErr = {
    serial: !vSerial.trim() ? 'Type the serial printed on the unit, or TBA if it has none.' : null,
    comment: vCond !== 'Like New' && !vComment.trim() ? `Describe the marks, wear or damage - needed when the unit is ${vCond}.` : null,
  };
  const bErr = {
    loc: !loc ? 'Choose the shelf or bay the unit goes to.' : null,
    tech: !techId ? 'Choose the technician who repairs it.' : null,
  };

  const verify = () => {
    if (!rma) return;
    setVTried(true);
    if (vErr.serial || vErr.comment) return;
    const list = verifyRma(rma.id, {
      serial: vSerial.trim(), productId: vProduct, condition: vCond, conditionComment: vComment.trim(), accessories: vAcc,
      photos: photos.map((p) => p.name),
    });
    setDiffs(list);
    setStep(1);
    if (!techId) setTechId(leastBusyTech(rma.serviceCentreId));
    message.success(list.length
      ? `${ref(rma)} checked - ${plural(list.length, 'difference')} sent to the CX team`
      : `${ref(rma)} checked - the unit matches the request`);
  };

  const book = () => {
    if (!rma) return;
    setBTried(true);
    if (!loc || !techId) return;
    assignRma(rma.id, loc, techId);
    setStep(2);
    message.success(`${ref(rma)} booked into ${loc} and assigned to ${userById(techId)?.name} - it is on their Jobs waiting list`);
  };

  const leave = () => {
    if (rma) message.info(`${ref(rma)} left at the ${STEP_NAME[step]} step - it stays Received. Continue it from "Waiting to be booked".`);
    reset();
  };

  const addSamplePhoto = () => {
    if (!rma) return;
    const name = `goodsin-${ref(rma).toLowerCase()}-${photos.length + 1}.jpg`;
    setPhotos((ps) => [...ps, { uid: `s-${Date.now()}`, name, status: 'done' }]);
    message.success(`Photo ${name} added to ${ref(rma)}`);
  };

  // ------------------------------------------------------------------ render
  const centrePicker = isAdmin ? (
    <Tooltip title={activeId ? 'Finish or leave the current parcel before you change centre' : undefined}>
      <Select
        value={pickedCentre}
        disabled={!!activeId}
        onChange={(v: string) => { setPickedCentre(v); setScanErr(null); setScanInfo(null); message.success(`Now receiving at ${centreById(v)?.name}`); focusScan(); }}
        prefix={<EnvironmentOutlined />}
        style={{ width: 300 }}
        aria-label="Service centre"
        options={db.centres.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
      />
    </Tooltip>
  ) : null;

  const header = (
    <PageHeader
      title="Scan & receive"
      desc={isAdmin
        ? 'Receive parcels for any service centre: pick the centre, scan the label, check the unit and book it to a technician.'
        : `Receiving at ${centre?.name || 'your centre'}. Scan each parcel as it arrives, check the unit against the request, then book it to a location and a technician.`}
      extra={centrePicker}
    />
  );

  if (!rma) {
    const unfinishedCols: ColumnsType<Rma> = [
      { title: 'RMA', key: 'ref', width: 170, render: (_, r) => <span className="rma-ref">{ref(r)}</span> },
      { title: 'Product', key: 'product', width: 250, render: (_, r) => <div className="ellipsis" style={{ maxWidth: 240 }}>{r.brand} {r.productName}</div> },
      { title: 'Received', key: 'rec', width: 200, render: (_, r) => <span className="small">{fmtAgo(r.dateReceived)}{r.receivedBy ? ` by ${r.receivedBy}` : ''}</span> },
      { title: 'Next step', key: 'next', width: 230, render: (_, r) => <span className="small">{!r.received ? 'Verify the unit' : 'Book location and technician'}</span> },
      { title: '', key: 'go', width: 130, align: 'right', render: (_, r) => <Button size="small" icon={<ArrowRightOutlined />} onClick={(e) => { e.stopPropagation(); open(r); }}>Continue</Button> },
    ];
    return (
      <>
        {header}
        <Flex vertical gap={24}>
          <Card title={<span><ScanOutlined /> Scan a parcel</span>}>
            <Flex vertical gap={12}>
              <FieldLabel required hint="Scan the RMA document's QR code or barcode, or type the RMA number.">RMA number</FieldLabel>
              <Space.Compact style={{ width: '100%', maxWidth: 640 }}>
                <Input
                  ref={inputRef}
                  size="large"
                  autoFocus
                  allowClear
                  prefix={<BarcodeOutlined />}
                  placeholder="RMA-US-100245"
                  value={code}
                  status={scanErr ? 'error' : undefined}
                  aria-invalid={!!scanErr}
                  aria-label="RMA number or QR code"
                  onChange={(e) => { setCode(e.target.value); if (scanErr) setScanErr(null); }}
                  onPressEnter={() => doScan(code)}
                />
                <Button size="large" type="primary" icon={<ScanOutlined />} onClick={() => doScan(code)}>Receive parcel</Button>
              </Space.Compact>
              {scanErr ? (
                <Flex gap={8} align="center" wrap>
                  <FieldError show text={scanErr.text} />
                  {scanErr.action ? <Button size="small" onClick={scanErr.action.run}>{scanErr.action.label}</Button> : null}
                </Flex>
              ) : null}
              {scanInfo ? <div className="small"><InfoCircleOutlined style={{ color: 'var(--ant-color-info)' }} /> {scanInfo}</div> : null}
              <div>
                <div className="small muted" style={{ marginBottom: 6 }}>Simulate a scan - parcels expected at {centre?.name || 'this centre'}:</div>
                {expected.length ? (
                  <Flex gap={8} wrap>
                    {expected.slice(0, 8).map((r) => (
                      <Tooltip key={r.id} title={`${r.productName} from ${r.orgName}`}>
                        <Button size="small" icon={<BarcodeOutlined />} onClick={() => scanSample(ref(r))}>{ref(r)}</Button>
                      </Tooltip>
                    ))}
                  </Flex>
                ) : <span className="small muted">No parcels expected here right now.</span>}
                <Flex gap={4} wrap align="center" className="small muted" style={{ marginTop: 8 }}>
                  Try a problem label:
                  {pendingSample ? <Button type="link" size="small" onClick={() => scanSample(ref(pendingSample))}>still pending approval</Button> : null}
                  {elsewhereSample ? <Button type="link" size="small" onClick={() => scanSample(ref(elsewhereSample))}>routed to another centre</Button> : null}
                  <Button type="link" size="small" onClick={() => scanSample('RMA-US-999999')}>unknown number</Button>
                </Flex>
              </div>
            </Flex>
          </Card>
          <Card title="Waiting to be booked" extra={<span className="small muted">{plural(unfinished.length, 'parcel')} received, not finished</span>}>
            <PhoneTable<Rma> keep={['ref', 'next', 'go']}
              rowKey="id"
              size="middle"
              columns={unfinishedCols}
              dataSource={unfinished}
              rowClassName={() => 'is-clickable'}
              onRow={(r) => ({ onClick: () => open(r) })}
              pagination={unfinished.length > 6 ? { pageSize: 6, showSizeChanger: false } : false}
              locale={{ emptyText: <EmptyState text="Every received parcel is checked and booked." /> }}
            />
          </Card>
        </Flex>
      </>
    );
  }

  // ------------------------------------------------------------------ the parcel flow
  const no = ref(rma);
  const rCentre = centreById(rma.serviceCentreId);
  const accOptions = Array.from(new Set([...rma.accessories, ...RETURN_ACCESSORIES]));
  const techs = [...techsAt(rma.serviceCentreId)].sort((a, b) => openJobs(a.id) - openJobs(b.id));
  const productOptions = db.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }));

  const verifyStep = (
    <Flex vertical gap={20}>
      <Row gutter={[24, 16]}>
        <Col xs={24} md={12}>
          <FieldLabel hint="What the partner entered on the request.">Serial on the request</FieldLabel>
          <div><SerialText serial={rma.serial} /></div>
          <div className="small muted">{decodeSerial(rma.serial)?.label || 'No manufacture date in this serial'}</div>
        </Col>
        <Col xs={24} md={12}>
          <FieldLabel required hint="Read it from the label on the unit. Change it if it differs.">Serial on the unit</FieldLabel>
          <Input className="mono" value={vSerial} onChange={(e) => setVSerial(e.target.value)} aria-label="Serial on the unit"
            status={vTried && vErr.serial ? 'error' : undefined} aria-invalid={!!(vTried && vErr.serial)} />
          <FieldError show={vTried} text={vErr.serial} />
          {vSerial.trim() ? (
            <div className="small" style={{ marginTop: 4 }}>
              {decoded?.valid ? <span className="muted">{decoded.label}{serialProduct ? ` - ${serialProduct.name}` : ''}</span>
                : decoded?.tba ? <span className="muted">No serial on the unit (TBA)</span>
                  : <span><WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> Not in the inMusic serial format - check the label.</span>}
            </div>
          ) : null}
          {serialDiffers ? (
            <div className="small" style={{ marginTop: 4 }}>
              <WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> Differs from the request - the CX team will be told.{' '}
              <Button type="link" size="small" style={linkBtn} onClick={() => setVSerial(rma.serial)}>Use the request's serial</Button>
            </div>
          ) : null}
        </Col>
      </Row>

      <Row gutter={[24, 16]}>
        <Col xs={24} md={12}>
          <FieldLabel hint="What the partner chose on the request.">Product on the request</FieldLabel>
          <div style={{ fontWeight: 600 }}>{rma.brand} {rma.productName}</div>
        </Col>
        <Col xs={24} md={12}>
          <FieldLabel required hint="Change it only if a different product is in the box.">Product in the box</FieldLabel>
          <Select
            showSearch={{ optionFilterProp: 'label' }}
            value={vProduct}
            onChange={(v: string) => setVProduct(v)}
            options={productOptions}
            style={{ width: '100%' }}
            aria-label="Product in the box"
          />
          {vProduct !== rma.productId ? (
            <div className="small" style={{ marginTop: 4 }}>
              <WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> Differs from the request - the CX team will be told.{' '}
              <Button type="link" size="small" style={linkBtn} onClick={() => setVProduct(rma.productId)}>Use the request's product</Button>
            </div>
          ) : serialProduct && serialProduct.id !== vProduct ? (
            <div className="small" style={{ marginTop: 4 }}>
              The serial on the unit belongs to {serialProduct.name}.{' '}
              <Button type="link" size="small" style={linkBtn} onClick={() => setVProduct(serialProduct.id)}>Use {serialProduct.name}</Button>
            </div>
          ) : null}
        </Col>
      </Row>

      <div>
        <FieldLabel required hint={`The customer said: ${rma.condition}${rma.conditionComment ? ` - "${rma.conditionComment}"` : ''}. Confirm it or pick what you see.`}>
          Condition of the unit
        </FieldLabel>
        <Radio.Group optionType="button" value={vCond} onChange={(e) => setVCond(e.target.value as Condition)}
          options={CONDITIONS.map((c) => ({ value: c, label: c }))} aria-label="Condition of the unit" />
        <div style={{ marginTop: 12, maxWidth: 640 }}>
          <FieldLabel hint="Marks and damage. Needed unless the unit is Like New." required={vCond !== 'Like New'} optional={vCond === 'Like New'}>What it looks like</FieldLabel>
          <Input.TextArea rows={2} value={vComment} onChange={(e) => setVComment(e.target.value)} aria-label="What the unit looks like"
            placeholder="Scratches on the top panel, a dent on the left corner..."
            status={vTried && vErr.comment ? 'error' : undefined} aria-invalid={!!(vTried && vErr.comment)} />
          <FieldError show={vTried} text={vErr.comment} />
        </div>
      </div>

      <div>
        <FieldLabel required hint="Ticked from the request. Untick anything not in the box.">Accessories in the box</FieldLabel>
        <Checkbox.Group value={vAcc} onChange={(v) => setVAcc(v as string[])} style={{ width: '100%' }}>
          <Row gutter={[16, 8]}>
            {accOptions.map((a) => (
              <Col xs={24} sm={12} lg={8} key={a}>
                <Checkbox value={a}>{a}{rma.accessories.includes(a) ? <span className="muted small"> · on the request</span> : null}</Checkbox>
              </Col>
            ))}
          </Row>
        </Checkbox.Group>
      </div>

      <div>
        <FieldLabel optional hint="Photos of the unit and any damage, for CX and the technician.">Photos</FieldLabel>
        <Flex gap={8} wrap style={{ marginBottom: 8 }}>
          <Upload multiple accept="image/*" fileList={photos} beforeUpload={() => false} showUploadList={false}
            onChange={({ fileList }) => {
              const added = fileList.length - photos.length;
              setPhotos(fileList);
              if (added > 0) message.success(`${plural(added, 'photo')} added to ${no}`);
            }}>
            <Button icon={<UploadOutlined />}>Upload photos</Button>
          </Upload>
          <Button icon={<CameraOutlined />} onClick={addSamplePhoto}>Take a sample photo</Button>
        </Flex>
        {photos.length ? (
          <Flex gap={8} wrap>
            {photos.map((p) => (
              <span key={p.uid} className="media-tile" title={p.name}>
                <Flex justify="space-between" align="center">
                  Photo
                  <Tooltip title={`Remove ${p.name}`}>
                    <Button type="text" size="small" icon={<CloseOutlined />} aria-label={`Remove ${p.name}`} style={{ height: 18, width: 18, minWidth: 18 }}
                      onClick={() => setPhotos((ps) => ps.filter((x) => x.uid !== p.uid))} />
                  </Tooltip>
                </Flex>
                <span className="ellipsis small">{p.name}</span>
              </span>
            ))}
          </Flex>
        ) : <span className="small muted">No photos yet.</span>}
      </div>

      <Flex justify="flex-end">
        <Button type="primary" icon={<CheckCircleOutlined />} onClick={verify}>Save the check</Button>
      </Flex>
    </Flex>
  );

  const diffAlert = diffs === null ? null : diffs.length ? (
    <Alert type="warning" showIcon title={`${plural(diffs.length, 'difference')} from the request - the CX team has been told`}
      description={<ul className="reason-list">{diffs.map((d) => <li key={d}><WarningOutlined /> {d}</li>)}</ul>} />
  ) : (
    <Alert type="success" showIcon title="The unit matches the request" description="Serial, product, condition and accessories are as the customer described them." />
  );

  const bookStep = (
    <Flex vertical gap={20}>
      {diffAlert}
      <Row gutter={[24, 16]}>
        <Col xs={24} md={12}>
          <FieldLabel required hint={rCentre ? `${rCentre.name}, ${rCentre.address}. Receives returns from ${rCentre.regions.join(', ')}.` : undefined}>
            Warehouse location
          </FieldLabel>
          <Select
            value={loc}
            onChange={(v: string) => setLoc(v)}
            placeholder="Choose a shelf or bay"
            options={(rCentre?.locations || []).map((l) => ({ value: l, label: l }))}
            style={{ width: '100%' }}
            status={bTried && bErr.loc ? 'error' : undefined}
            aria-label="Warehouse location"
          />
          <FieldError show={bTried} text={bErr.loc} />
        </Col>
        <Col xs={24} md={12}>
          <FieldLabel required hint="Sorted by open jobs, the lightest bench first.">Technician</FieldLabel>
          <Select
            value={techId}
            onChange={(v: string) => setTechId(v)}
            placeholder="Choose a technician"
            options={techs.map((u, i) => ({
              value: u.id,
              label: <span>{u.name} <span className="muted small">· {plural(openJobs(u.id), 'open job')}{i === 0 ? ' · lightest bench' : ''}</span></span>,
            }))}
            style={{ width: '100%' }}
            status={bTried && bErr.tech ? 'error' : undefined}
            aria-label="Technician"
            notFoundContent={<span className="small muted">No technician works at this centre yet. Ask the Super Admin to add one.</span>}
          />
          <FieldError show={bTried} text={bErr.tech} />
        </Col>
      </Row>
      <Flex justify="space-between" gap={8} wrap>
        <Button onClick={() => setStep(0)}>Back to the check</Button>
        <Button type="primary" icon={<ArrowRightOutlined />} onClick={book}>Book in and assign</Button>
      </Flex>
    </Flex>
  );

  const doneStep = (
    <Flex vertical gap={20}>
      <Alert type="success" showIcon title={`${no} is booked in`}
        description={`It is on ${userById(rma.techId)?.name || 'the technician'}'s Jobs waiting list. Put the unit on ${rma.location || 'its shelf'} with the location label.`} />
      <Kv columns={2} rows={[
        ['Received', `${fmtDateTime(rma.dateReceived)}${rma.receivedBy ? ` by ${rma.receivedBy}` : ''}`],
        ['Check', rma.received ? (rma.received.discrepancies.length ? `${plural(rma.received.discrepancies.length, 'difference')} sent to the CX team` : 'Matches the request') : 'Not checked'],
        ['Serial on the unit', <SerialText key="s" serial={rma.serial} />],
        ['Product', `${rma.brand} ${rma.productName}`],
        ['Condition', rma.received ? rma.received.condition : rma.condition],
        ['Photos', rma.received?.photos.length ? plural(rma.received.photos.length, 'photo') : 'None'],
        ['Location', rma.location],
        ['Technician', userById(rma.techId)?.name],
        ['Date assigned', fmtDateTime(rma.dateAssigned)],
      ]} />
      <Flex justify="flex-end" gap={8} wrap>
        <Button icon={<PrinterOutlined />} onClick={() => message.success(`Location label for ${no} sent to the printer - ${rma.location}`)}>Print location label</Button>
        <Button type="primary" icon={<ScanOutlined />} onClick={reset}>Scan the next parcel</Button>
      </Flex>
    </Flex>
  );

  return (
    <>
      {header}
      <Card
        title={
          <Flex align="center" gap={10} wrap>
            <span className="rma-ref">{no}</span>
            <RmaStatus status={rma.status} />
          </Flex>
        }
        extra={step < 2 ? <Button icon={<CloseOutlined />} onClick={leave}>Cancel</Button> : null}
      >
        <Flex vertical gap={20}>
          <Kv columns={3} rows={[
            ['Product', `${rma.brand} ${rma.productName}`],
            ['From', rma.orgName],
            ['Ships to', rCentre ? `${rCentre.name} (${rCentre.code})` : rma.serviceCentreId],
          ]} />
          <StageRail stages={STEPS} current={step === 2 ? 3 : step} label={`Goods-in steps for ${no}`} />
          {step === 0 ? verifyStep : step === 1 ? bookStep : doneStep}
        </Flex>
      </Card>
    </>
  );
}
