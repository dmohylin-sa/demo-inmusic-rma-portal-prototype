// Sign-in log: every sign-in attempt, success or failure, with time, person, method, IP and the reason for a
// failure. Staff sign in with company SSO, partners with a password and a 2FA code.
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { App, Button, Card, Col, Flex, Input, Row, Segmented, Tooltip, type TableColumnsType } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, DownloadOutlined, SearchOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { EmptyState, PageHeader, PhoneTable } from '../../components/common';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import type { LoginEvent } from '../../data/types';
import { dayjs, fmtAgo, fmtDateTime } from '../../lib/format';
import { downloadText, toCsv } from '../../lib/csv';

type Tab = 'all' | 'failed';
const METHOD: Record<LoginEvent['method'], string> = {
  'SSO (Entra ID)': 'Company SSO',
  'Password + 2FA': 'Password + 2FA',
  Password: 'Password',
};

export default function SignIns() {
  const { db, userById } = useStore();
  const { gap } = useDesign();
  const { message } = App.useApp();
  const [params] = useSearchParams();
  const view = params.get('view') === 'failed' ? 'failed' : null;
  const [tab, setTab] = useViewState<Tab>('admin-signins-tab', 'all', view);
  const [q, setQ] = useViewState('admin-signins-q', '', view ? '' : null);

  const sorted = useMemo(() => [...db.logins].sort((a, b) => b.at.localeCompare(a.at)), [db.logins]);
  const since = dayjs().subtract(24, 'hour').toISOString();
  const day = sorted.filter((l) => l.at >= since);
  const counts = {
    ok: day.filter((l) => l.ok).length,
    failed: day.filter((l) => !l.ok).length,
    twoFa: day.filter((l) => l.ok && l.method === 'Password + 2FA').length,
    sso: day.filter((l) => l.ok && l.method === 'SSO (Entra ID)').length,
  };

  const personOf = (l: LoginEvent) => userById(l.userId)?.name || null;
  const needle = q.trim().toLowerCase();
  const rows = sorted.filter((l) => {
    if (tab === 'failed' && l.ok) return false;
    if (needle && ![personOf(l) || '', l.email, l.ip].some((v) => v.toLowerCase().includes(needle))) return false;
    return true;
  });

  const exportCsv = () => {
    const csv = toCsv(rows, [
      { label: 'Time', get: (l) => fmtDateTime(l.at) },
      { label: 'Person', get: (l) => personOf(l) || 'No account' },
      { label: 'Email', get: (l) => l.email },
      { label: 'Method', get: (l) => METHOD[l.method] },
      { label: 'IP address', get: (l) => l.ip },
      { label: 'Result', get: (l) => (l.ok ? 'Signed in' : `Failed: ${l.reason || 'unknown reason'}`) },
    ]);
    downloadText(`sign-in-log-${dayjs().format('YYYY-MM-DD')}.csv`, csv);
    message.success(`Sign-in log exported - ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}${tab === 'failed' ? ', failed only' : ''}`);
  };

  const columns: TableColumnsType<LoginEvent> = [
    {
      title: 'Time', key: 'at', width: 180,
      render: (_, l) => <Tooltip title={fmtAgo(l.at)}><span className="nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtDateTime(l.at)}</span></Tooltip>,
    },
    {
      title: 'Person', key: 'person', width: 280,
      render: (_, l) => {
        const name = personOf(l);
        return (
          <div style={{ lineHeight: 1.3, minWidth: 0 }}>
            <div className={`ellipsis${name ? '' : ' muted'}`} style={{ fontWeight: name ? 600 : 400, maxWidth: 260 }}>{name || 'No account with this email'}</div>
            <div className="muted small ellipsis" style={{ maxWidth: 260 }}>{l.email}</div>
          </div>
        );
      },
    },
    { title: 'Method', key: 'method', width: 160, render: (_, l) => <span className="nowrap">{METHOD[l.method]}</span> },
    { title: 'IP address', key: 'ip', width: 150, render: (_, l) => <span className="mono nowrap">{l.ip}</span> },
    {
      title: 'Result', key: 'result', width: 280,
      render: (_, l) => (l.ok ? (
        <span className="nowrap"><CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} /> Signed in</span>
      ) : (
        <div style={{ lineHeight: 1.3 }}>
          <span className="nowrap" style={{ fontWeight: 600 }}><CloseCircleFilled style={{ color: 'var(--ant-color-error)' }} /> Failed</span>
          <div className="muted small ellipsis" style={{ maxWidth: 260 }}>{l.reason || 'No reason recorded'}</div>
        </div>
      )),
    },
  ];

  return (
    <>
      <PageHeader
        title="Sign-in log"
        desc="Every sign-in attempt, successful or not, with its time, IP address and account. Staff sign in with company SSO; partners with a password and a 2FA code."
        extra={
          <Tooltip title={rows.length ? undefined : 'No sign-ins in this view to export'}>
            <span><Button icon={<DownloadOutlined />} onClick={exportCsv} disabled={!rows.length}>Export CSV</Button></span>
          </Tooltip>
        }
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Sign-ins (24 h)" value={counts.ok} tone="success" hint="Successful sign-ins in the last 24 hours" />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Failed (24 h)" value={counts.failed} tone="error" hint="Failed attempts in the last 24 hours - click to show failed only"
              active={tab === 'failed'} onClick={() => setTab(tab === 'failed' ? 'all' : 'failed')} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Partner 2FA (24 h)" value={counts.twoFa} tone="processing" hint="Partner sign-ins with a password and a 2FA code" />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Company SSO (24 h)" value={counts.sso} tone="default" hint="Staff sign-ins with their company account" />
          </Col>
        </Row>
        <Card
          title={
            <Segmented<Tab> value={tab} onChange={setTab}
              options={[{ value: 'all', label: `All ${sorted.length}` }, { value: 'failed', label: `Failed ${sorted.filter((l) => !l.ok).length}` }]} />
          }
          extra={<Input prefix={<SearchOutlined />} placeholder="Search person, email or IP" allowClear value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 260 }} />}
        >
          <PhoneTable<LoginEvent> keep={['at', 'person', 'result']}
            rowKey="id"
            columns={columns}
            dataSource={rows}
            pagination={rows.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <EmptyState text="No sign-ins match this view." action={<Button onClick={() => { setTab('all'); setQ(''); }}>Show all sign-ins</Button>} /> }}
          />
        </Card>
      </Flex>
    </>
  );
}
