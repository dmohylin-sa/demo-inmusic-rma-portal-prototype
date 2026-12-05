import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Row, Col, Flex, Card, Input, Select, Button, Checkbox, Radio, Segmented, DatePicker, Upload, Tabs, Modal, Space, Alert, Switch, Tag, Tooltip, App as AntdApp,
} from 'antd';
import {
  ScanOutlined, UploadOutlined, CheckCircleFilled, CloseCircleFilled, WarningFilled, FilePdfOutlined, PrinterOutlined,
  SendOutlined, PlusOutlined, InfoCircleOutlined, ThunderboltOutlined, ClockCircleOutlined, StopOutlined, UserAddOutlined, PaperClipOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, MediaStrip, ProductThumb, PhaseTag } from '../../components/common.jsx';
import { RmaDocumentModal } from '../../components/rma.jsx';
import { CONDITIONS, SOLD_AS, RETURN_ACCESSORIES, WORK_ORDERS } from '../../data/constants.js';
import { evaluateRequest, centreForCountry, warrantyFor } from '../../lib/rules.js';
import { decodeSerial, makeSerial } from '../../lib/serial.js';
import { dayjs, fmtAgo } from '../../lib/format.js';
import { G } from '../../theme.js';

const EXAMPLE_SERIAL = '(21)B52509267000066';
let draftSeq = 1;

// An unfinished request is kept per person and comes back on the next visit (ux-behaviour B12).
const draftKey = (userId) => `rma-proto-new-rma-draft:${userId}`;
const hasInput = (x) => !!(x.customerRef.trim() || x.serial.trim() || x.productId || x.faultDescription.trim() || x.popFile
  || x.media.length || x.conditionComment.trim() || x.notes.trim());
function loadSaved(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(userId)) || 'null');
    if (!saved?.drafts?.length) return null;
    // New unit keys must not collide with the restored ones.
    draftSeq = Math.max(draftSeq, ...saved.drafts.map((x) => Number(String(x.key).slice(1)) + 1 || 1));
    return saved;
  } catch { return null; }
}

function contactFrom(target, accounts, proforma, storeId) {
  if (target.kind === 'proforma') {
    const pf = proforma.find((p) => p.id === target.id);
    return {
      storeId: null, customerName: pf?.name || '', customerAddress: pf?.address || '', phone: pf?.phone || '', email: pf?.email || '',
    };
  }
  const acc = accounts.find((a) => a.id === target.id);
  const store = acc?.stores?.find((s) => s.id === storeId) || acc?.stores?.[0];
  return {
    storeId: store?.id || null, customerName: 'Store stock', customerAddress: store?.address || acc?.billing || '', phone: acc?.phone || '', email: acc?.email || '',
  };
}

function blankDraft(target, accounts, proforma, keep) {
  const key = `d${draftSeq++}`;
  const contact = keep
    ? {
      storeId: keep.storeId, customerName: keep.customerName, customerAddress: keep.customerAddress, phone: keep.phone, email: keep.email,
      returnDifferent: keep.returnDifferent, returnAddress: keep.returnAddress, serviceCentreId: keep.serviceCentreId, ticketNo: keep.ticketNo,
    }
    : { ...contactFrom(target, accounts, proforma), returnDifferent: false, returnAddress: '', serviceCentreId: null, ticketNo: '' };
  return {
    key, target: { ...target }, customerRef: '', ...contact,
    serial: '', tba: false, productId: null, purchaseDate: null, popFile: null,
    faultDescription: '', condition: 'Like New', conditionComment: '', soldAs: 'New', accessories: [], media: [], workOrder: 'Repair', notes: '',
    showErrors: false,
  };
}

export default function NewRma() {
  const { state, me, accountById, centreById, visibleProducts, isEmbargoed, submitRma } = useStore();
  const { message } = AntdApp.useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const isAgent = me.role !== 'retailer';

  const initialTarget = useMemo(() => {
    if (!isAgent) return { kind: 'account', id: me.accountId };
    const pf = params.get('proforma');
    if (pf && state.proforma.some((p) => p.id === pf)) return { kind: 'proforma', id: pf };
    const acc = params.get('account');
    if (acc && state.accounts.some((a) => a.id === acc && a.type === 'retailer')) return { kind: 'account', id: acc };
    return { kind: 'account', id: 'ACC-1001' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A link that pre-fills the form (?account=, ?proforma=) starts fresh; otherwise the saved draft comes back.
  const [saved] = useState(() => (params.toString() ? null : loadSaved(me.id)));
  const [drafts, setDrafts] = useState(() => saved?.drafts || [blankDraft(initialTarget, state.accounts, state.proforma)]);
  const [active, setActive] = useState(drafts[0].key);
  const [restoredAt, setRestoredAt] = useState(saved?.at || null);
  useEffect(() => {
    try {
      if (drafts.some(hasInput)) localStorage.setItem(draftKey(me.id), JSON.stringify({ at: new Date().toISOString(), drafts }));
      else localStorage.removeItem(draftKey(me.id));
    } catch { /* storage unavailable */ }
  }, [drafts, me.id]);

  // Undo for a local change to the form (ux-behaviour B5).
  const undoable = (text, before, beforeActive) => {
    const key = `new-rma-undo-${Date.now()}`;
    message.success({
      key, duration: 5,
      content: <span>{text} <Button type="link" size="small" style={{ padding: '0 4px', height: 'auto' }}
        onClick={() => { setDrafts(before); setActive(beforeActive); message.destroy(key); }}>Undo</Button></span>,
    });
  };
  const startOver = () => {
    const before = drafts;
    const fresh = blankDraft(initialTarget, state.accounts, state.proforma);
    setDrafts([fresh]);
    setActive(fresh.key);
    setRestoredAt(null);
    undoable('Draft cleared', before, active);
  };
  const [results, setResults] = useState(null);
  const [doc, setDoc] = useState(null);

  const d = drafts.find((x) => x.key === active) || drafts[0];
  const set = (patch) => setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));

  const account = d.target.kind === 'account' ? accountById(d.target.id) : null;
  const pf = d.target.kind === 'proforma' ? state.proforma.find((p) => p.id === d.target.id) : null;
  const country = pf ? pf.country : account?.country || 'US';
  const store = account?.stores?.find((s) => s.id === d.storeId);

  // Products this account can return: brands inMusic supplies to it, never embargoed items.
  const productChoices = visibleProducts().filter((p) => !isEmbargoed(p) && (pf || !account || (account.brands || []).includes(p.brand)));
  const product = state.products.find((p) => p.id === d.productId);
  const decoded = d.tba ? null : decodeSerial(d.serial);

  const evaluation = useMemo(() => evaluateRequest({
    accountType: account?.type || 'retailer', account, proforma: !!pf, country,
    serial: d.tba ? 'TBA' : d.serial, productId: d.productId, purchaseDate: d.purchaseDate,
    popFile: d.popFile, workOrder: d.workOrder, condition: d.condition,
  }, state.products), [account, pf, country, d.tba, d.serial, d.productId, d.purchaseDate, d.popFile, d.workOrder, d.condition, state.products]);

  const warranty = warrantyFor({ country, purchaseDate: d.purchaseDate, serial: d.tba ? null : d.serial });
  const workOrders = WORK_ORDERS.filter((w) => {
    if (pf && w === 'Credit') return false;
    if (warranty.inWarranty === false) return w === 'Estimate' || w === 'Repair';
    return true;
  });
  // Keep the stored work order inside the allowed options (warranty / PROFORMA can change them).
  const woKey = workOrders.join('|');
  useEffect(() => {
    if (!workOrders.includes(d.workOrder)) set({ workOrder: workOrders[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woKey, d.key]);
  const autoCentre = centreForCountry(country);
  const shipTo = centreById(d.serviceCentreId || autoCentre);
  const priorRmas = decoded?.valid ? state.rmas.filter((r) => r.serial.replace(/\s+/g, '') === d.serial.replace(/\s+/g, '').toUpperCase() && (isAgent || r.accountId === me.accountId)) : [];

  // ---- field handlers
  const onSerial = (value) => {
    const patch = { serial: value };
    const dec = decodeSerial(value);
    if (dec?.valid) {
      const p = state.products.find((x) => x.pid === dec.pid);
      if (p && productChoices.some((c) => c.id === p.id)) {
        patch.productId = p.id;
        patch.accessories = d.accessories.length ? d.accessories : [];
      }
    }
    set(patch);
  };
  const scan = () => {
    const pool = productChoices.filter((p) => !Object.values(p.dnr || {}).some(Boolean) && !p.eol);
    const p = pool[Math.floor(Math.random() * pool.length)] || productChoices[0];
    if (!p) return;
    const serial = makeSerial(p.pid, 2 + Math.floor(Math.random() * 8), 100 + Math.floor(Math.random() * 89000));
    set({ serial, tba: false, productId: p.id });
    message.success(`Barcode scanned: ${p.name}`);
  };
  const changeTarget = (target) => {
    set({ target, ...contactFrom(target, state.accounts, state.proforma), productId: null, workOrder: 'Repair', returnDifferent: false, returnAddress: '' });
  };

  // ---- validation (WBS Single RMA Submission acceptance criteria)
  const errorsFor = (x) => {
    const e = {};
    if (!x.customerRef.trim()) e.customerRef = 'Customer reference is required';
    if (!x.tba && !x.serial.trim()) e.serial = 'Enter or scan the serial, or tick "Serial unknown (TBA)"';
    if (!x.productId) e.productId = 'Select the product';
    if (!x.popFile && me.role === 'retailer') e.popFile = 'Proof of purchase is mandatory (PDF, JPEG or PNG)';
    if (!x.faultDescription.trim()) e.faultDescription = 'Describe the fault';
    if (x.condition !== 'Like New' && !x.conditionComment.trim()) e.conditionComment = `A comment is required when the condition is ${x.condition}`;
    if (!x.accessories.length) e.accessories = 'Tick what is coming back with the unit';
    if (x.returnDifferent && !x.returnAddress.trim()) e.returnAddress = 'Enter the return address';
    return e;
  };
  const errors = d.showErrors ? errorsFor(d) : {};
  const err = (k) => (errors[k] ? <div className="small" style={{ color: G.negPressed, marginTop: 4, fontWeight: 600 }}>{errors[k]}</div> : null);

  const toForm = (x) => {
    const acc = x.target.kind === 'account' ? accountById(x.target.id) : null;
    const st = acc?.stores?.find((s) => s.id === x.storeId);
    return {
      accountId: acc?.id || null, proformaId: x.target.kind === 'proforma' ? x.target.id : null,
      storeLocation: st?.name || '-', customerRef: x.customerRef.trim(), customerName: x.customerName, customerAddress: x.customerAddress,
      returnAddress: x.returnDifferent ? x.returnAddress : x.customerAddress, phone: x.phone, email: x.email, ticketNo: x.ticketNo || undefined,
      serial: x.tba ? 'TBA' : x.serial.trim().toUpperCase(), productId: x.productId, purchaseDate: x.purchaseDate, popFile: x.popFile,
      faultDescription: x.faultDescription.trim(), condition: x.condition, conditionComment: x.conditionComment, soldAs: x.soldAs,
      accessories: x.accessories, media: x.media, workOrder: x.workOrder, notes: x.notes, serviceCentreId: x.serviceCentreId || undefined,
    };
  };

  const submit = (keys) => {
    const list = drafts.filter((x) => keys.includes(x.key));
    const bad = list.find((x) => Object.keys(errorsFor(x)).length);
    if (bad) {
      setDrafts((all) => all.map((x) => (keys.includes(x.key) ? { ...x, showErrors: true } : x)));
      setActive(bad.key);
      message.error('Some required fields are missing - see the highlighted fields.');
      return;
    }
    const out = list.map((x) => {
      const res = submitRma(toForm(x), { via: me.role === 'retailer' ? 'portal' : 'agent' });
      return { draft: x, ...res };
    });
    const last = list[list.length - 1];
    const remaining = drafts.filter((x) => !keys.includes(x.key));
    setResults({ out, keep: last });
    if (remaining.length) {
      setDrafts(remaining);
      setActive(remaining[0].key);
    } else {
      const fresh = blankDraft(last.target, state.accounts, state.proforma, last);
      setDrafts([fresh]);
      setActive(fresh.key);
    }
  };

  const addUnit = () => {
    const nd = blankDraft(d.target, state.accounts, state.proforma, d);
    setDrafts((all) => [...all, nd]);
    setActive(nd.key);
  };
  const removeUnit = (key) => {
    if (drafts.length === 1) return;
    const before = drafts;
    const index = drafts.findIndex((x) => x.key === key);
    const rest = drafts.filter((x) => x.key !== key);
    setDrafts(rest);
    if (active === key) setActive(rest[0].key);
    if (hasInput(before[index])) undoable(`Unit ${index + 1} removed`, before, active);
  };

  const outcome = evaluation.decision === 'denied' ? 'denied' : evaluation.approved ? 'approved' : 'pending';
  const checkIcon = (pass) => (pass === true ? <CheckCircleFilled style={{ color: G.posText }} /> : pass === 'flag' ? <WarningFilled style={{ color: G.warnPressed }} /> : <CloseCircleFilled style={{ color: G.neg }} />);

  return (
    <div>
      <PageHeader
        title={isAgent ? 'Raise an RMA for a customer' : 'New RMA request'}
        desc={isAgent
          ? 'For phone and email requests. Pick the retail account or a PROFORMA end user / artist, then fill the request - it runs through the same checks as a retailer request.'
          : 'One request per returned unit. Requests that pass the automatic checks are approved instantly with the RMA number, paperwork and label; the rest go to an inMusic CX agent.'}
        wbs={isAgent ? ['singleRma', 'proforma', 'rules', 'docs'] : ['singleRma', 'rules', 'docs']}
        extra={[<Button key="b" icon={<UploadOutlined />} onClick={() => nav('/rma/bulk')}>Bulk upload (CSV)</Button>]}
      />

      {restoredAt ? (
        <Alert type="info" showIcon closable onClose={() => setRestoredAt(null)} style={{ marginBottom: 16 }}
          title={`Your unfinished request from ${fmtAgo(restoredAt)} is back, as you left it.`}
          action={<Button size="small" onClick={startOver}>Start over</Button>} />
      ) : null}

      <Tabs
        type="editable-card"
        activeKey={d.key}
        onChange={setActive}
        onEdit={(key, action) => (action === 'add' ? addUnit() : removeUnit(key))}
        addIcon={<Tooltip title="Add another unit (keeps contact and ship-to)"><PlusOutlined /></Tooltip>}
        items={drafts.map((x, i) => {
          const p = state.products.find((pp) => pp.id === x.productId);
          return { key: x.key, closable: drafts.length > 1, label: <span>Unit {i + 1}{p ? <span className="muted small"> · {p.name}</span> : null}</span> };
        })}
        style={{ marginBottom: 4 }}
      />

      {/* The form first, full width; the live check sits right above the submit block (UX12). */}
      <Flex vertical gap={24}>
        {isAgent && (
          <Card title="1. Raise for">
            <Segmented
              value={d.target.kind}
              onChange={(k) => changeTarget(k === 'proforma' ? { kind: 'proforma', id: state.proforma[0]?.id } : { kind: 'account', id: 'ACC-1001' })}
              options={[{ value: 'account', label: 'Retail account' }, { value: 'proforma', label: 'PROFORMA end user / artist' }]}
              style={{ marginBottom: 12 }}
            />
            <Row gutter={12}>
              <Col xs={24} md={14}>
                {d.target.kind === 'account' ? (
                  <Select
                    style={{ width: '100%' }} value={d.target.id} onChange={(id) => changeTarget({ kind: 'account', id })}
                    options={state.accounts.map((a) => ({
                      value: a.id, disabled: a.type !== 'retailer',
                      label: `${a.name} (${a.country})${a.type !== 'retailer' ? ' - distributor, no RMA rights' : a.repairRights ? '' : ' - no auto repair rights'}`,
                    }))}
                  />
                ) : (
                  <Space.Compact style={{ width: '100%' }}>
                    <Select style={{ width: '100%' }} value={d.target.id} onChange={(id) => changeTarget({ kind: 'proforma', id })}
                      options={state.proforma.map((p) => ({ value: p.id, label: `${p.name} - ${p.kind} (${p.country})` }))} />
                    <Button icon={<UserAddOutlined />} onClick={() => nav('/proforma')}>New</Button>
                  </Space.Compact>
                )}
              </Col>
              <Col xs={24} md={10}>
                <Input value={d.ticketNo} onChange={(e) => set({ ticketNo: e.target.value })} placeholder="Freshdesk ticket # (optional)" prefix={<PaperClipOutlined />} />
                <div className="muted small" style={{ marginTop: 4 }}>Left empty, a new ticket is created and populated.</div>
              </Col>
            </Row>
            {pf ? <Alert style={{ marginTop: 12 }} type="info" showIcon title="PROFORMA contact: repair or like-for-like replacement only - credit is not offered to end users." /> : null}
          </Card>
        )}

        <Card title={`${isAgent ? '2' : '1'}. Customer and return address`}>
          <Row gutter={[12, 12]}>
            <Col xs={24} md={12}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Account</div>
              <Input value={pf ? 'PROFORMA' : account?.name} disabled />
            </Col>
            <Col xs={24} md={12}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Store location / ref</div>
              {pf ? <Input value="-" disabled /> : (
                <Select style={{ width: '100%' }} value={d.storeId}
                  onChange={(storeId) => { const st = account?.stores?.find((s) => s.id === storeId); set({ storeId, customerAddress: st?.address || d.customerAddress }); }}
                  options={(account?.stores || []).map((s) => ({ value: s.id, label: s.name }))} />
              )}
            </Col>
            <Col xs={24} md={12}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Customer ref *</div>
              <Input value={d.customerRef} onChange={(e) => set({ customerRef: e.target.value })} placeholder="Your own reference for this return" status={errors.customerRef ? 'error' : ''} />
              {err('customerRef')}
            </Col>
            <Col xs={24} md={12}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Customer name</div>
              <Input value={d.customerName} onChange={(e) => set({ customerName: e.target.value })} placeholder="Store stock or the end user's name" />
            </Col>
            <Col xs={24}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Customer address</div>
              <Input value={d.customerAddress} onChange={(e) => set({ customerAddress: e.target.value })} />
            </Col>
            <Col xs={24}>
              <Space align="center">
                <Switch size="small" checked={d.returnDifferent} onChange={(v) => set({ returnDifferent: v })} />
                <span className="small" style={{ fontWeight: 600 }}>Return the unit to a different address (same country), e.g. straight to the end user</span>
              </Space>
              {d.returnDifferent ? (
                <>
                  <Input style={{ marginTop: 8 }} value={d.returnAddress} onChange={(e) => set({ returnAddress: e.target.value })} placeholder={`Return address in ${country}`} status={errors.returnAddress ? 'error' : ''} />
                  {err('returnAddress')}
                </>
              ) : null}
            </Col>
            <Col xs={24} md={12}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Telephone</div>
              <Input value={d.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Col>
            <Col xs={24} md={12}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Email</div>
              <Input value={d.email} onChange={(e) => set({ email: e.target.value })} />
            </Col>
            <Col xs={24}>
              <div className="panel small" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span><b>Ship-to service centre:</b> {shipTo?.name} <span className="muted">({d.serviceCentreId ? 'changed by agent' : `auto from ${country}${store?.zip ? ` / ZIP ${store.zip}` : ''}`})</span></span>
                {isAgent ? (
                  <Select size="small" style={{ minWidth: 220, marginLeft: 'auto' }} value={d.serviceCentreId || autoCentre}
                    onChange={(v) => set({ serviceCentreId: v === autoCentre ? null : v })}
                    options={state.centres.map((c) => ({ value: c.id, label: c.name }))} />
                ) : null}
              </div>
            </Col>
          </Row>
        </Card>

        <Card title={`${isAgent ? '3' : '2'}. Product`}>
          <Row gutter={[12, 12]}>
            <Col xs={24} md={14}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Product serial number *</div>
              <Space.Compact style={{ width: '100%' }}>
                <Input value={d.tba ? 'TBA' : d.serial} disabled={d.tba} onChange={(e) => onSerial(e.target.value)} placeholder={`e.g. ${EXAMPLE_SERIAL}`} className="mono" status={errors.serial ? 'error' : ''} />
                <Button icon={<ScanOutlined />} onClick={scan} disabled={d.tba}>Scan barcode</Button>
              </Space.Compact>
              <Checkbox style={{ marginTop: 6 }} checked={d.tba} onChange={(e) => set({ tba: e.target.checked, serial: '' })}>Serial unknown (TBA)</Checkbox>
              {err('serial')}
              <div className="muted small" style={{ marginTop: 4 }}>Format: (21) + 2-character prefix + YYMM build date + 4-digit product ID + 5-digit unit number, e.g. {EXAMPLE_SERIAL}</div>
            </Col>
            <Col xs={24} md={10}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Decoded from the serial</div>
              <div className="panel small" style={{ minHeight: 64 }}>
                {d.tba ? <span>Serial TBA - select the product manually. The request will be reviewed by an agent.</span>
                  : !d.serial ? <span className="muted">Type or scan a serial to see the build date and product.</span>
                    : decoded?.valid ? (
                      <div>
                        <div><b>{decoded.label}</b></div>
                        <div>Product ID {decoded.pid}: {state.products.find((p) => p.pid === decoded.pid)?.name || <span style={{ color: G.negPressed }}>unknown product</span>}</div>
                        {priorRmas.length ? <div style={{ color: G.warnPressed, fontWeight: 700 }}>This unit already has {priorRmas.length} RMA(s) - consider Re-Repair.</div> : null}
                      </div>
                    ) : <span style={{ color: G.negPressed }}>Not in the inMusic format - the request will need agent review.</span>}
              </div>
            </Col>
            <Col xs={24} md={14}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Product *</div>
              <Select
                showSearch optionFilterProp="label" style={{ width: '100%' }} value={d.productId} placeholder="Auto-filled from the serial, or pick from your account's list"
                onChange={(productId) => set({ productId })} status={errors.productId ? 'error' : ''}
                options={productChoices.map((p) => ({ value: p.id, label: `${p.brand} - ${p.name}` }))}
              />
              {err('productId')}
              <div className="muted small" style={{ marginTop: 4 }}>{pf ? 'All released products.' : `Only brands inMusic supplies to ${account?.name}: ${(account?.brands || []).join(', ')}.`}</div>
            </Col>
            <Col xs={24} md={10}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Brand</div>
              <Input value={product?.brand || ''} disabled placeholder="From the product" />
            </Col>
            <Col xs={24} md={10}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Purchase date</div>
              <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" value={d.purchaseDate ? dayjs(d.purchaseDate) : null}
                disabledDate={(cur) => cur && cur > dayjs().endOf('day')}
                onChange={(v) => set({ purchaseDate: v ? v.hour(12).toISOString() : null })} />
            </Col>
            <Col xs={24} md={14}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Proof of purchase {me.role === 'retailer' ? '*' : '(missing POP sends the request to the queue)'}</div>
              <Space wrap>
                <Upload accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" showUploadList={false} beforeUpload={(f) => { set({ popFile: f.name }); return false; }}>
                  <Button icon={<UploadOutlined />} danger={!!errors.popFile}>Upload POP</Button>
                </Upload>
                <Button type="link" style={{ padding: 0 }} onClick={() => set({ popFile: `Invoice-${d.customerRef || 'HMS-0000'}.pdf` })}>Use sample POP</Button>
                {d.popFile ? <Tag closable onClose={() => set({ popFile: null })} style={{ background: 'var(--ant-color-primary-bg)', color: G.accentPressed, border: 'none' }}><FilePdfOutlined /> {d.popFile}</Tag> : null}
              </Space>
              {err('popFile')}
            </Col>
          </Row>
        </Card>

        <Card title={`${isAgent ? '4' : '3'}. The problem`}>
          <Row gutter={[12, 14]}>
            <Col xs={24}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Fault description *</div>
              <Input.TextArea rows={3} value={d.faultDescription} onChange={(e) => set({ faultDescription: e.target.value })} placeholder="What happens, when, and what you already tried" status={errors.faultDescription ? 'error' : ''} />
              {err('faultDescription')}
            </Col>
            <Col xs={24}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Product condition *</div>
              <Radio.Group value={d.condition} onChange={(e) => set({ condition: e.target.value })} optionType="button" buttonStyle="solid"
                options={CONDITIONS.map((c) => ({ value: c, label: c }))} />
              {d.condition !== 'Like New' ? (
                <>
                  <Input style={{ marginTop: 8 }} value={d.conditionComment} onChange={(e) => set({ conditionComment: e.target.value })} placeholder={`Comment required for ${d.condition}`} status={errors.conditionComment ? 'error' : ''} />
                  {err('conditionComment')}
                </>
              ) : null}
            </Col>
            <Col xs={24} md={10}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Sold as *</div>
              <Segmented value={d.soldAs} onChange={(v) => set({ soldAs: v })} options={SOLD_AS} />
            </Col>
            <Col xs={24} md={14}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Work order requested *</div>
              <Select style={{ width: '100%' }} value={d.workOrder}
                onChange={(v) => set({ workOrder: v })} options={workOrders.map((w) => ({ value: w, label: w }))} />
              <div className="muted small" style={{ marginTop: 4 }}>
                {warranty.inWarranty === false ? 'Out of warranty by purchase or build date - repair on estimate only.' : 'Options follow the purchase date and serial validation.'}
                {pf ? ' Credit is not available for PROFORMA contacts.' : ''}
              </div>
            </Col>
            <Col xs={24}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Accessories provided *</div>
              {product ? (
                <div className="small" style={{ marginBottom: 8, color: G.ink2 }}><InfoCircleOutlined style={{ color: G.accent }} /> In the box from new: {product.accessories.join(', ')}</div>
              ) : null}
              <Checkbox.Group value={d.accessories} onChange={(v) => set({ accessories: v })} style={{ width: '100%' }}>
                <Row gutter={[8, 6]}>
                  {RETURN_ACCESSORIES.map((a) => <Col xs={24} sm={12} key={a}><Checkbox value={a}>{a}</Checkbox></Col>)}
                </Row>
              </Checkbox.Group>
              {err('accessories')}
            </Col>
            <Col xs={24}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Media - photos or videos of the unit or issue</div>
              <Space wrap align="start">
                <Upload multiple accept="image/*,video/*" showUploadList={false} beforeUpload={(f) => { setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, media: [...x.media, f.name] } : x))); return false; }}>
                  <Button icon={<UploadOutlined />}>Add media</Button>
                </Upload>
                <MediaStrip items={d.media} emptyText="" />
              </Space>
            </Col>
            <Col xs={24}>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Other notes</div>
              <Input.TextArea rows={2} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Anything else the service team should know" />
            </Col>
          </Row>
        </Card>

        <Card title={<span><ThunderboltOutlined /> Live rules check</span>} extra={<PhaseTag phase="Auto" />}>
          <div className="panel" style={{
            background: outcome === 'approved' ? 'var(--ant-color-success-bg)' : outcome === 'denied' ? 'var(--ant-color-error-bg)' : 'var(--ant-color-warning-bg)',
            color: outcome === 'approved' ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : outcome === 'denied' ? G.negPressed : 'var(--ant-color-text-heading)', marginBottom: 12,
          }}>
            <div style={{ fontWeight: 900, fontSize: 15 }}>
              {outcome === 'approved' ? <><CheckCircleFilled /> Will be auto-approved</> : outcome === 'denied' ? <><StopOutlined /> Request denied</> : <><ClockCircleOutlined /> Goes to Pending Approval</>}
            </div>
            <div className="small" style={{ marginTop: 2 }}>
              {outcome === 'approved' ? 'RMA number, PDF and label are issued the moment you submit.' : outcome === 'denied' ? evaluation.reasons[0] : 'A CX agent reviews it - usually the same working day.'}
            </div>
          </div>
          <Row gutter={[24, 8]}>
            {evaluation.checks.map((c) => (
              <Col xs={24} md={12} key={c.id}>
                <div style={{ display: 'flex', gap: 8, fontSize: 13 }}>
                  <span style={{ marginTop: 2 }}>{checkIcon(c.pass)}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{c.label}</div>
                    <div className="small" style={{ color: G.ink2 }}>{c.detail}</div>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
          <div className="small" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, borderTop: '1px solid var(--ant-color-fill-tertiary)', paddingTop: 10, marginTop: 12, color: G.ink2 }}>
            {product ? (
              <Space>
                <ProductThumb product={product} size={40} />
                <div><b>{product.name}</b><div className="muted">{product.brand} · {product.category}</div></div>
              </Space>
            ) : null}
            <div>
              <div><b>Warranty status:</b> {evaluation.warranty || '-'}</div>
              <div><b>Ship-to:</b> {shipTo?.name}</div>
            </div>
          </div>
        </Card>

        <Card title="On submit">
          <ul className="small" style={{ margin: '0 0 16px', paddingLeft: 18, color: G.ink2 }}>
            <li>Freshdesk ticket {d.ticketNo ? `#${d.ticketNo} updated` : 'created'} with RMA number, product and serial</li>
            <li>Approved: RMA number per unit, PDF with QR code and barcode</li>
            <li>{account?.labelEligible ? `Courier label (${shipTo?.courier}) - inMusic-paid collection` : 'No prepaid label for this account'}</li>
            <li>"RMA Approved" email with the documents attached</li>
          </ul>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button icon={<PlusOutlined />} onClick={addUnit}>Add another unit (keeps contact and ship-to)</Button>
            <div style={{ flex: 1 }} />
            {drafts.length > 1 ? <Button onClick={() => submit(drafts.map((x) => x.key))}>Submit all {drafts.length} units</Button> : null}
            <Tooltip title={outcome === 'denied' ? `Cannot be submitted: ${evaluation.reasons[0]}` : null}>
              <Button type="primary" size="large" icon={<SendOutlined />} onClick={() => submit([d.key])} disabled={outcome === 'denied'}>Submit this unit</Button>
            </Tooltip>
          </div>
        </Card>
      </Flex>

      <Modal
        open={!!results}
        onCancel={() => setResults(null)}
        width={680}
        title="Request submitted"
        footer={[
          <Button key="a" onClick={() => setResults(null)} icon={<PlusOutlined />}>Raise another (keep contact)</Button>,
          <Button key="g" type="primary" onClick={() => nav('/rmas')}>Go to {isAgent ? 'RMA lookup' : 'My RMAs'}</Button>,
        ]}
      >
        {results?.out.map(({ draft, rma, evaluation: ev }) => {
          const acc = rma?.accountId ? accountById(rma.accountId) : null;
          if (!rma) {
            return <Alert key={draft.key} type="error" showIcon title="Request denied" description={ev.reasons.join('; ')} style={{ marginBottom: 10 }} />;
          }
          if (rma.rmaNo) {
            return (
              <div key={draft.key} className="panel" style={{ marginBottom: 10, background: G.bg2, border: `1px solid ${G.posMuted}` }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <CheckCircleFilled style={{ color: G.posText, fontSize: 22 }} />
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 900, fontSize: 17, color: G.accentPressed }}>{rma.rmaNo}</div>
                    <div className="small">{rma.productName} · auto-approved · ship to {centreById(rma.serviceCentreId)?.name}</div>
                  </div>
                  <Space wrap>
                    <Button icon={<FilePdfOutlined />} onClick={() => setDoc({ rma, kind: 'rma' })}>View RMA PDF</Button>
                    {acc?.labelEligible ? <Button icon={<PrinterOutlined />} onClick={() => setDoc({ rma, kind: 'label' })}>Return label</Button> : null}
                  </Space>
                </div>
                <div className="small" style={{ marginTop: 8, color: G.ink2 }}>
                  "RMA Approved" email sent to {rma.email} with the PDF{acc?.labelEligible ? ' and label' : ''} attached · Freshdesk ticket #{rma.ticketNo}
                </div>
              </div>
            );
          }
          return (
            <div key={draft.key} className="panel" style={{ marginBottom: 10, background: G.bg2, border: `1px solid ${G.warnMuted}` }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <ClockCircleOutlined style={{ color: G.warnPressed, fontSize: 22 }} />
                <div>
                  <div style={{ fontWeight: 900, fontSize: 17 }}>{rma.reqNo} <span className="small" style={{ fontWeight: 700, color: 'var(--ant-color-text-heading)' }}>Pending Approval</span></div>
                  <div className="small">{rma.productName} · Freshdesk ticket #{rma.ticketNo}</div>
                </div>
              </div>
              <ul className="small" style={{ margin: '8px 0 0', paddingLeft: 20, color: G.ink2 }}>
                {ev.reasons.map((r) => <li key={r}>{r}</li>)}
              </ul>
              <div className="small muted">An inMusic CX agent will approve or decline it. You will get an email either way.</div>
            </div>
          );
        })}
      </Modal>

      <RmaDocumentModal rma={doc?.rma} open={!!doc} onClose={() => setDoc(null)} kind={doc?.kind || 'rma'} />
    </div>
  );
}
