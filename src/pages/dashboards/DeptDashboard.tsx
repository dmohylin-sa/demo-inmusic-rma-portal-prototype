// Department Admin home. Service (and CX, Warehouse): the operation at a glance, the department's reports and its
// product files. Compliance and Product: embargoes, recalls and the latest file changes.
import type { KeyboardEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Col, Flex, Row, Tag, theme } from 'antd';
import {
  AlertOutlined, ArrowRightOutlined, AuditOutlined, BarChartOutlined, CheckCircleOutlined, ClockCircleOutlined,
  DollarOutlined, ExportOutlined, FileTextOutlined, PauseCircleOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { isEmbargoed } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import ClampText from '../../design/base/components/ClampText';
import StatusCount from '../../design/base/components/StatusCount';
import MetricCard from '../../design/base/components/MetricCard';
import ParkedWork from '../../components/ParkedWork';
import { EmptyState, InScope, PageHeader, PhasePill, ProductCell } from '../../components/common';
import { LABOUR_RATE_USD, OPEN_STATUSES, REPAIR_COST_LIMIT, TECH_OPEN } from '../../data/constants';
import type { Product, ProductFile, StatusKey } from '../../data/types';
import { territoryOf } from '../../lib/rules';
import { daysSince, fmtAgo, fmtDate, fmtHours, plural } from '../../lib/format';

export default function DeptDashboard() {
  const { me } = useStore();
  if (!me) return null;
  return me.dept === 'Compliance' || me.dept === 'Product' ? <ComplianceHome /> : <ServiceHome />;
}

/** A card that opens a page: whole card clickable, keyboard too, with the arrow as its sign. */
function LinkCard({ title, icon, figure, text, to, phase }: { title: string; icon: ReactNode; figure: ReactNode; text: ReactNode; to: string; phase?: boolean }) {
  const nav = useNavigate();
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav(to); } };
  return (
    <Card hoverable role="link" tabIndex={0} onClick={() => nav(to)} onKeyDown={onKey} style={{ height: '100%' }}
      title={<span>{icon} {title} {phase ? <PhasePill phase="Phase 2" /> : null}</span>} extra={<ArrowRightOutlined aria-hidden="true" />}>
      <div style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.3 }}>{figure}</div>
      <ClampText lines={2} className="muted" style={{ marginTop: 4 }}>{text}</ClampText>
    </Card>
  );
}

function ServiceHome() {
  const { me, db, rmas, productById, centreById } = useStore();
  const { gap } = useDesign();
  const nav = useNavigate();
  const rows = rmas();
  const n = (keys: StatusKey[]) => rows.filter((r) => keys.includes(r.status)).length;
  const stages = [
    { key: 'req', label: 'Pending approval', value: n(['PENDING']), tone: 'warning' as const, hint: 'Requests waiting for a CX decision' },
    { key: 'app', label: 'Awaiting delivery', value: n(['APPROVED']), tone: 'processing' as const, hint: 'Approved, not yet at the service centre' },
    { key: 'rec', label: 'Received, not started', value: n(['RECEIVED']), tone: 'processing' as const, hint: 'On the shelf, waiting for a technician' },
    { key: 'tech', label: 'In repair', value: n(['WITH_TECH', 'ISO_SPARES', 'ISO_INFO', 'ESTIMATE', 'AWAIT_CUST']), tone: 'processing' as const, hint: 'With a technician, in isolation, estimate sent or awaiting the customer' },
  ];
  const timed = rows.filter((r) => r.status === 'COMPLETE' && r.repairSeconds > 0);
  const avgRepair = timed.length ? timed.reduce((s, r) => s + r.repairSeconds, 0) / timed.length : null;
  const done30 = rows.filter((r) => r.status === 'COMPLETE' && r.dateCompleted && daysSince(r.dateCompleted) <= 30).length;
  const spares = n(['ISO_SPARES']);
  const info = n(['ISO_INFO']);

  const open = rows.filter((r) => OPEN_STATUSES.includes(r.status));
  const oldestDays = open.length ? Math.max(...open.map((r) => daysSince(r.createdAt))) : 0;

  // The same sums as Repair or credit: parts at spare-part cost plus labour at the territory rate, against trade price.
  const overLimit = rows
    .filter((r) => r.kind === 'customer' && (TECH_OPEN.includes(r.status) || (r.status === 'COMPLETE' && !!r.dateCompleted && daysSince(r.dateCompleted) <= 60)))
    .filter((r) => {
      const p = productById(r.productId);
      if (!p?.sap.tradePrice) return false;
      const parts = [...r.service.partsUsed, ...r.service.partsNeeded].reduce((s, l) => s + l.qty * (p.parts.find((x) => x.sku === l.sku)?.cost || 0), 0);
      const mins = r.service.labourMins || Math.round(r.repairSeconds / 60);
      const rate = LABOUR_RATE_USD[territoryOf(centreById(r.serviceCentreId)?.country || r.country)];
      return (parts + (mins / 60) * rate) / p.sap.tradePrice > REPAIR_COST_LIMIT;
    }).length;

  const mine: { f: ProductFile; p: Product }[] = db.products.flatMap((p) => p.files.filter((f) => f.dept === me?.dept).map((f) => ({ f, p })));
  const latest = [...mine].sort((a, b) => b.f.updatedAt.localeCompare(a.f.updatedAt)).slice(0, 5);

  return (
    <div>
      <PageHeader title={`${me?.dept || 'Service'} department`}
        desc="Your operation at a glance: where RMAs wait, how fast repairs finish, and your department's reports and files." />
      <Flex vertical gap={24}>
        <ParkedWork />
        <Row gutter={[gap, gap]}>
          {stages.map((s) => (
            <Col xs={24} sm={12} lg={6} key={s.key}>
              <StatusCount label={s.label} value={s.value} tone={s.tone} hint={`${s.hint}. Opens Operations.`} onClick={() => nav('/reports')} />
            </Col>
          ))}
        </Row>
        <Row gutter={[gap, gap]}>
          <Col xs={24} md={8}>
            <MetricCard label="Average repair time" value={avgRepair === null ? '-' : fmtHours(avgRepair)} icon={<ClockCircleOutlined />}
              sub={`Repair clock, ${plural(timed.length, 'completed repair')}`} />
          </Col>
          <Col xs={24} md={8}>
            <MetricCard label="Completed in 30 days" value={done30} icon={<CheckCircleOutlined />} sub="Units finished in the last 30 days" />
          </Col>
          <Col xs={24} md={8}>
            <MetricCard label="Units in isolation" value={spares + info} icon={<PauseCircleOutlined />} sub={`${spares} awaiting spares · ${info} awaiting information`} />
          </Col>
        </Row>
        <Row gutter={[gap, gap]}>
          <Col xs={24} lg={8}>
            <LinkCard to="/reports" icon={<BarChartOutlined />} title="Operations" figure={plural(open.length, 'open RMA')}
              text={open.length ? `Oldest open for ${plural(oldestDays, 'day')}. RMAs by status, oldest units and parts needed.` : 'RMAs by status, oldest units and parts needed.'} />
          </Col>
          <Col xs={24} lg={8}>
            <LinkCard to="/reports/margin" icon={<DollarOutlined />} title="Repair or credit" figure={plural(overLimit, 'job')}
              text={`Over ${Math.round(REPAIR_COST_LIMIT * 100)}% of the trade price, where a credit costs less than the repair.`} />
          </Col>
          <Col xs={24} lg={8}>
            <LinkCard to="/reports/export" icon={<ExportOutlined />} title="Report export" figure="CSV or Excel"
              text="Your own fields and criteria, and the preset for 3P invoice validation." />
          </Col>
        </Row>
        <Card title="Your department's files"
          extra={<Button type="link" onClick={() => nav('/products')}>Product database <ArrowRightOutlined /></Button>}>
          {mine.length ? (
            <Flex vertical gap={12}>
              <span className="muted">{plural(mine.length, `${(me?.dept || '').toLowerCase()} file`)} across {plural(new Set(mine.map((m) => m.p.id)).size, 'product')}. Latest changes:</span>
              <FileRows items={latest} />
            </Flex>
          ) : (
            <EmptyState text="Your department has no product files." action={<Button onClick={() => nav('/products')}>Open the product database</Button>} />
          )}
        </Card>
      </Flex>
    </div>
  );
}

function FileRows({ items }: { items: { f: ProductFile; p: Product }[] }) {
  const nav = useNavigate();
  return (
    <Flex vertical gap={2}>
      {items.map(({ f, p }) => (
        <Flex key={`${p.id}-${f.id}`} justify="space-between" align="center" gap={12} wrap className="clickable-row"
          role="link" tabIndex={0} onClick={() => nav(`/products/${p.id}`)}
          onKeyDown={(e) => { if (e.key === 'Enter') nav(`/products/${p.id}`); }}>
          <span style={{ minWidth: 0, flex: '1 1 320px' }}>
            <FileTextOutlined /> <b>{f.name}</b>
            <span className="muted small"> · {f.kind} · {p.name}</span>
          </span>
          <Flex gap={8} align="center">
            {isEmbargoed(f.embargoDate) ? <Tag color="warning">Embargoed until {fmtDate(f.embargoDate)}</Tag> : null}
            <span className="muted small nowrap">{f.dept} · {fmtAgo(f.updatedAt)}</span>
          </Flex>
        </Flex>
      ))}
    </Flex>
  );
}

function ComplianceHome() {
  const { me, db } = useStore();
  const { gap } = useDesign();
  const { token } = theme.useToken();
  const nav = useNavigate();
  const embargoed = db.products.filter((p) => isEmbargoed(p.embargoDate)).sort((a, b) => (a.embargoDate || '').localeCompare(b.embargoDate || ''));
  const recalls = db.products.filter((p) => p.recall).sort((a, b) => (b.recall?.since || '').localeCompare(a.recall?.since || ''));
  const files = db.products
    .flatMap((p) => p.files.filter((f) => f.area === 'compliance' || f.area === 'marketing').map((f) => ({ f, p })))
    .sort((a, b) => b.f.updatedAt.localeCompare(a.f.updatedAt));
  const recent = files.filter((x) => daysSince(x.f.updatedAt) <= 30);
  const embargoedFiles = files.filter((x) => isEmbargoed(x.f.embargoDate)).length;
  const compliance = me?.dept === 'Compliance';

  return (
    <div>
      <PageHeader title={`${me?.dept || 'Compliance'} department`}
        desc="What partners cannot see yet, the recalls inMusic staff must act on, and the latest changes to compliance and marketing files."
        extra={<Button type="primary" onClick={() => nav('/products')}>Open the product database</Button>} />
      <Flex vertical gap={24}>
        <ParkedWork />
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Embargoed products" value={embargoed.length} tone="warning" hint="Hidden from partners until their date" /></Col>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Embargoed files" value={embargoedFiles} tone="warning" hint="Marketing and compliance files hidden from partners" /></Col>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Active recalls" value={recalls.length} tone="error" hint="Shown to inMusic staff only" /></Col>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Files changed in 30 days" value={recent.length} hint="Compliance and marketing files" /></Col>
        </Row>
        <Flex vertical gap={gap}>
          <Card title="Embargoed products" extra={<span className="muted small">Earliest release first</span>}>
            {embargoed.length ? (
              <Flex vertical gap={2}>
                {embargoed.map((p) => (
                  <Flex key={p.id} justify="space-between" align="center" gap={12} wrap className="clickable-row" role="link" tabIndex={0}
                    onClick={() => nav(`/products/${p.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') nav(`/products/${p.id}`); }}>
                    <div style={{ minWidth: 0, flex: '1 1 280px' }}><ProductCell product={p} sub={`${p.brand} · ${p.sku}`} /></div>
                    <span className="nowrap">Until <b>{fmtDate(p.embargoDate)}</b> <span className="muted small">· {fmtAgo(p.embargoDate)}</span></span>
                  </Flex>
                ))}
              </Flex>
            ) : <EmptyState text="No product is under embargo. Set an embargo date on a product before its launch." />}
          </Card>
          <Card title="Active recalls" extra={<span className="muted small">Visible to inMusic staff only</span>}>
            {recalls.length ? (
              <Flex vertical gap={2}>
                {recalls.map((p) => (
                  <Flex key={p.id} justify="space-between" align="center" gap={12} wrap className="clickable-row" role="link" tabIndex={0}
                    onClick={() => nav(`/products/${p.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') nav(`/products/${p.id}`); }}>
                    <span style={{ minWidth: 0, flex: '1 1 320px' }}>
                      <AlertOutlined style={{ color: token.colorError }} /> <b>{p.name}</b>
                      <span className="muted small"> · {p.recall?.title}</span>
                    </span>
                    <span className="muted small nowrap">Since {fmtDate(p.recall?.since)}</span>
                  </Flex>
                ))}
              </Flex>
            ) : <EmptyState text="No active recall." />}
          </Card>
          <Card title="Recently changed compliance and marketing files">
            {files.length ? <FileRows items={files.slice(0, 8)} /> : <EmptyState text="No compliance or marketing files yet." />}
          </Card>
          {compliance ? (
            <InScope phase="Phase 2">
              <Row gutter={[gap, gap]}>
                <Col xs={24} lg={8}>
                  <LinkCard to="/admin/activity" icon={<AuditOutlined />} title="Activity log" phase figure="Who changed what"
                    text="Every product, embargo, recall and file change, with who made it and when." />
                </Col>
              </Row>
            </InScope>
          ) : null}
        </Flex>
      </Flex>
    </div>
  );
}
