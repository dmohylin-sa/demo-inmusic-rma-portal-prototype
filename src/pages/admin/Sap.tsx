// SAP data. First release: a mocked, read-only SAP source (product and SKU, cost, price, stock, spare parts) that
// can be refreshed from a CSV export. With Phase 2 in scope: the live SAP Business One sync, the orders it creates
// automatically and a spare-parts forecast from the RMA data.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, App, Button, Card, Flex, Tooltip, Upload, type TableColumnsType } from 'antd';
import { DownloadOutlined, InfoCircleOutlined, SyncOutlined, UploadOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUndo } from '../../components/useUndo';
import { EmptyState, InScope, Kv, PageHeader, PhasePill, ProductCell, PhoneTable } from '../../components/common';
import type { Product, Rma, SparePart } from '../../data/types';
import { OPEN_STATUSES } from '../../data/constants';
import { dayjs, fmtAgo, fmtDateTime, money, nowIso, plural } from '../../lib/format';
import { downloadText, parseCsv, toCsv } from '../../lib/csv';

const num = { fontVariantNumeric: 'tabular-nums' } as const;
const totalStock = (parts: SparePart[]) => parts.reduce((s, p) => s + Object.values(p.stock).reduce((a, b) => a + b, 0), 0);

interface CsvRow { sku: string; cost?: number; tradePrice?: number; msrp?: number }

export default function Sap() {
  const { db, updateProduct } = useStore();
  const { message } = App.useApp();
  const undo = useUndo();
  const [csvError, setCsvError] = useState<string | null>(null);

  const products = db.products;

  /** Applies a refresh in one step, so one Undo puts every product back. */
  const applyRefresh = (rows: CsvRow[], source: string) => {
    const bySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
    const matched = rows.filter((r) => bySku.has(r.sku.toUpperCase()));
    const skipped = rows.length - matched.length;
    if (!matched.length) {
      setCsvError(`None of the ${plural(rows.length, 'row')} in ${source} matches a product SKU in the portal. Check the sku column against the sample export.`);
      return;
    }
    setCsvError(null);
    const at = nowIso();
    undo(`${plural(matched.length, 'product')} refreshed from ${source}${skipped ? ` - ${plural(skipped, 'row')} skipped: SKU not in the portal` : ''}`, () => {
      matched.forEach((r) => {
        const p = bySku.get(r.sku.toUpperCase());
        if (!p) return;
        updateProduct(p.id, {
          sap: { ...p.sap, cost: r.cost ?? p.sap.cost, tradePrice: r.tradePrice ?? p.sap.tradePrice, msrp: r.msrp ?? p.sap.msrp, lastSync: at },
        }, `SAP data refreshed from ${source}`);
      });
    });
  };

  const sampleRows = (): CsvRow[] => products.map((p) => ({ sku: p.sku, cost: p.sap.cost, tradePrice: p.sap.tradePrice, msrp: p.sap.msrp }));
  const downloadSample = () => {
    downloadText('sap-product-export-sample.csv', toCsv(products, [
      { label: 'sku', get: (p) => p.sku },
      { label: 'name', get: (p) => p.name },
      { label: 'cost', get: (p) => p.sap.cost },
      { label: 'trade_price', get: (p) => p.sap.tradePrice },
      { label: 'msrp', get: (p) => p.sap.msrp },
    ]));
    message.success(`Sample SAP export downloaded - ${plural(products.length, 'product')}`);
  };

  const readFile = async (file: File) => {
    const text = await file.text();
    const parsed = parseCsv(text);
    if (!parsed.length) { setCsvError(`${file.name} has no rows. Export the product list from SAP again, or use the sample export.`); return; }
    const key = (row: Record<string, string>, ...names: string[]) => {
      const k = Object.keys(row).find((h) => names.includes(h.trim().toLowerCase()));
      return k ? row[k] : undefined;
    };
    if (key(parsed[0], 'sku', 'item code', 'itemcode') === undefined) {
      setCsvError(`${file.name} has no sku column. The file needs the columns sku, cost, trade_price and msrp - download the sample export to see them.`);
      return;
    }
    const n = (v?: string) => { if (v === undefined || v.trim() === '') return undefined; const x = Number(v.replace(/[^0-9.-]/g, '')); return Number.isFinite(x) ? x : undefined; };
    applyRefresh(parsed.map((r) => ({
      sku: key(r, 'sku', 'item code', 'itemcode') || '',
      cost: n(key(r, 'cost')), tradePrice: n(key(r, 'trade_price', 'trade price', 'price')), msrp: n(key(r, 'msrp')),
    })).filter((r) => r.sku), file.name);
  };

  const lastRefresh = products.reduce((m, p) => (p.sap.lastSync > m ? p.sap.lastSync : m), '');

  const columns: TableColumnsType<Product> = [
    { title: 'SKU', key: 'sku', width: 150, render: (_, p) => <span className="mono nowrap">{p.sku}</span>, sorter: (a, b) => a.sku.localeCompare(b.sku) },
    { title: 'Product', key: 'name', width: 240, render: (_, p) => <ProductCell product={p} />, sorter: (a, b) => a.name.localeCompare(b.name), defaultSortOrder: 'ascend' },
    { title: 'Cost', key: 'cost', width: 110, align: 'right', render: (_, p) => <span style={num}>{money(p.sap.cost)}</span>, sorter: (a, b) => a.sap.cost - b.sap.cost },
    { title: 'Trade price', key: 'trade', width: 120, align: 'right', render: (_, p) => <span style={num}>{money(p.sap.tradePrice)}</span> },
    {
      title: <Tooltip title="Spare parts in stock across every service centre">Total stock</Tooltip>, key: 'stock', width: 140, align: 'right',
      render: (_, p) => <span style={num}>{totalStock(p.parts)}</span>, sorter: (a, b) => totalStock(a.parts) - totalStock(b.parts),
    },
    { title: 'Spare parts', key: 'parts', width: 120, align: 'right', render: (_, p) => <span style={num}>{p.parts.length}</span> },
    {
      title: 'Last refresh', key: 'sync', width: 140,
      render: (_, p) => <Tooltip title={fmtDateTime(p.sap.lastSync)}><span className="small nowrap">{fmtAgo(p.sap.lastSync)}</span></Tooltip>,
    },
  ];

  return (
    <>
      <PageHeader
        title="SAP data"
        desc="The product, cost, price, stock and spare-parts data the portal reads from SAP Business One. Partners never see costs or prices."
      />
      <Flex vertical gap={24}>
        <Card
          title="Mocked SAP data source"
          extra={
            <Flex gap={8} wrap>
              <Upload accept=".csv,text/csv" showUploadList={false} beforeUpload={(file) => { void readFile(file); return Upload.LIST_IGNORE; }}>
                <Button icon={<UploadOutlined />}>Refresh from CSV</Button>
              </Upload>
              <Button onClick={() => applyRefresh(sampleRows(), 'the sample SAP export')}>Use the sample export</Button>
            </Flex>
          }
        >
          <Flex vertical gap={16}>
            <Flex justify="space-between" align="center" gap={12} wrap>
              <span className="muted small">
                <InfoCircleOutlined /> Read only: the portal never writes back to SAP. Credits, replacements and service orders stay a manual hand-off.
                {lastRefresh ? ` Last refresh ${fmtAgo(lastRefresh)}.` : ''}
              </span>
              <Button type="link" size="small" icon={<DownloadOutlined />} onClick={downloadSample}>Download the sample export</Button>
            </Flex>
            {csvError ? <Alert type="error" showIcon title={csvError} closable={{ onClose: () => setCsvError(null) }} /> : null}
            <PhoneTable<Product> keep={['name', 'cost', 'parts']}
              rowKey="id"
              size="middle"
              columns={columns}
              dataSource={products}
              pagination={products.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
              scroll={{ x: 'max-content' }}
              expandable={{ expandedRowRender: (p) => <PartsTable product={p} />, rowExpandable: (p) => p.parts.length > 0 }}
              locale={{ emptyText: <EmptyState text="No products yet. Refresh from a CSV export to load them." /> }}
            />
          </Flex>
        </Card>

        <InScope phase="Phase 2">
          <LiveSap />
        </InScope>
      </Flex>
    </>
  );
}

function PartsTable({ product }: { product: Product }) {
  const { db } = useStore();
  const centres = db.centres.filter((c) => product.parts.some((p) => c.id in p.stock));
  const columns: TableColumnsType<SparePart> = [
    { title: 'Part', key: 'sku', width: 150, render: (_, p) => <span className="mono nowrap">{p.sku}</span> },
    { title: 'Description', key: 'desc', width: 220, render: (_, p) => <div className="ellipsis" style={{ maxWidth: 200 }}>{p.desc}</div> },
    { title: 'Cost', key: 'cost', width: 90, align: 'right', render: (_, p) => <span style={num}>{money(p.cost)}</span> },
    ...centres.map((c) => ({
      title: <Tooltip title={c.name}>{c.code}</Tooltip>, key: c.id, width: 64, align: 'right' as const,
      render: (_: unknown, p: SparePart) => <span className={p.stock[c.id] ? undefined : 'muted'} style={num}>{p.stock[c.id] ?? 0}</span>,
    })),
  ];
  return (
    <div style={{ padding: '4px 0' }}>
      <div className="small muted" style={{ marginBottom: 6 }}>Spare parts and stock by service centre</div>
      <PhoneTable<SparePart> keep={['desc', 'cost']} rowKey="sku" size="small" columns={columns} dataSource={product.parts} pagination={false} scroll={{ x: 'max-content' }} />
    </div>
  );
}

interface ForecastRow { sku: string; desc: string; product: string; needed: number; used90: number; next30: number; stock: number; gap: number }

function LiveSap() {
  const { db, sapSyncNow, productById } = useStore();
  const { message } = App.useApp();
  const nav = useNavigate();
  const [syncing, setSyncing] = useState(false);

  const sync = () => {
    setSyncing(true);
    window.setTimeout(() => {
      sapSyncNow();
      setSyncing(false);
      const completed = db.rmas.filter((r) => r.status === 'COMPLETE').length;
      message.success(`SAP Business One sync complete - ${plural(db.products.length, 'product')} updated, ${plural(completed, 'equipment card')} updated`);
    }, 900);
  };

  const orders = db.rmas.filter((r) => r.handoff?.sapOrder).sort((a, b) => (b.handoff?.processedAt || b.handoff?.at || '').localeCompare(a.handoff?.processedAt || a.handoff?.at || ''));

  const forecast = useMemo<ForecastRow[]>(() => {
    const part = new Map<string, { desc: string; product: string; stock: number }>();
    db.products.forEach((p) => p.parts.forEach((sp) => part.set(sp.sku, { desc: sp.desc, product: p.name, stock: Object.values(sp.stock).reduce((a, b) => a + b, 0) })));
    const needed = new Map<string, number>();
    const used = new Map<string, number>();
    const since = dayjs().subtract(90, 'day').toISOString();
    db.rmas.forEach((r) => {
      if (OPEN_STATUSES.includes(r.status)) r.service.partsNeeded.forEach((x) => needed.set(x.sku, (needed.get(x.sku) || 0) + x.qty));
      if (r.status === 'COMPLETE' && r.dateCompleted && r.dateCompleted >= since) r.service.partsUsed.forEach((x) => used.set(x.sku, (used.get(x.sku) || 0) + x.qty));
    });
    return [...new Set([...needed.keys(), ...used.keys()])].map((sku) => {
      const info = part.get(sku);
      const n = needed.get(sku) || 0;
      const u = used.get(sku) || 0;
      const next30 = Math.ceil((u * 30) / 90);
      const stock = info?.stock ?? 0;
      return { sku, desc: info?.desc || 'Part not in the product data', product: info?.product || '-', needed: n, used90: u, next30, stock, gap: Math.max(0, n + next30 - stock) };
    }).sort((a, b) => b.gap - a.gap || b.needed - a.needed || b.next30 - a.next30);
  }, [db.products, db.rmas]);

  const orderColumns: TableColumnsType<Rma> = [
    { title: 'RMA', key: 'rma', width: 170, render: (_, r) => <span className="rma-ref">{r.rmaNo || r.reqNo}</span> },
    { title: 'Product', key: 'product', width: 240, render: (_, r) => <ProductCell product={productById(r.productId)} sub={r.orgName} /> },
    { title: 'Outcome', key: 'type', width: 130, render: (_, r) => r.handoff?.type },
    { title: 'SAP order', key: 'order', width: 150, render: (_, r) => <span className="mono nowrap">{r.handoff?.sapOrder}</span> },
    { title: 'Created', key: 'at', width: 150, render: (_, r) => <span className="small nowrap">{fmtDateTime(r.handoff?.processedAt || r.handoff?.at)}</span> },
  ];

  const forecastColumns: TableColumnsType<ForecastRow> = [
    {
      title: 'Part', key: 'part', width: 300,
      render: (_, f) => (
        <div style={{ lineHeight: 1.3, minWidth: 0 }}>
          <div><span className="mono">{f.sku}</span> <span className="small">{f.desc}</span></div>
          <div className="muted small ellipsis" style={{ maxWidth: 280 }}>{f.product}</div>
        </div>
      ),
    },
    { title: <Tooltip title="Marked as needed on units that are still open">Needed now</Tooltip>, key: 'needed', width: 120, align: 'right', render: (_, f) => <span style={num}>{f.needed}</span> },
    { title: <Tooltip title="Used in repairs completed in the last 90 days">Used, 90 days</Tooltip>, key: 'used', width: 140, align: 'right', render: (_, f) => <span style={num}>{f.used90}</span> },
    { title: <Tooltip title="The last 90 days' use, scaled to 30 days">Next 30 days</Tooltip>, key: 'next', width: 140, align: 'right', render: (_, f) => <span style={num}>{f.next30}</span> },
    { title: 'In stock', key: 'stock', width: 110, align: 'right', render: (_, f) => <span style={num}>{f.stock}</span> },
    {
      title: 'To order', key: 'gap', width: 150,
      render: (_, f) => (f.gap
        ? <span className="nowrap" style={{ color: 'var(--ant-color-warning-text)', fontWeight: 600 }}>Short by {f.gap}</span>
        : <span className="muted nowrap">Covered</span>),
    },
  ];

  return (
    <Flex vertical gap={24}>
      <Card
        title={<Flex gap={10} align="center" wrap>Live SAP Business One <PhasePill phase="Phase 2" /></Flex>}
        extra={<Button type="primary" icon={<SyncOutlined />} loading={syncing} onClick={sync}>Sync now</Button>}
      >
        <Flex vertical gap={16}>
          <Kv rows={[
            ['Last sync', db.sapSync ? `${fmtDateTime(db.sapSync.at)} (${fmtAgo(db.sapSync.at)})` : 'Not synced yet'],
            ['Products updated', db.sapSync ? db.sapSync.products : '-'],
            ['Equipment cards updated', db.sapSync ? db.sapSync.equipmentCards : '-'],
            ['Orders created automatically', orders.length],
          ]} />
          <span className="muted small copy">
            <InfoCircleOutlined /> Each sync pulls products, SKUs, costs and stock from SAP, and writes service history, fault categories and repair
            dates to the equipment card of every completed unit. Replacements and credits create their SAP order as the RMA closes.
          </span>
        </Flex>
      </Card>

      <Card title={<Flex gap={10} align="center" wrap>Orders created automatically <PhasePill phase="Phase 2" /></Flex>}>
        <PhoneTable<Rma> keep={['rma', 'type', 'order']}
          rowKey="id"
          columns={orderColumns}
          dataSource={orders}
          rowClassName={() => 'is-clickable'}
          onRow={(r) => ({ onClick: () => nav(`/rmas/${r.id}`) })}
          pagination={orders.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <EmptyState text="No orders yet. They appear when an RMA closes as a replacement or a credit." /> }}
        />
      </Card>

      <Card title={<Flex gap={10} align="center" wrap>Spare parts forecast <PhasePill phase="Phase 2" /></Flex>}>
        <PhoneTable<ForecastRow> keep={['part', 'stock', 'gap']}
          rowKey="sku"
          columns={forecastColumns}
          dataSource={forecast}
          pagination={forecast.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <EmptyState text="No parts needed on open units and none used in the last 90 days." /> }}
        />
      </Card>
    </Flex>
  );
}
