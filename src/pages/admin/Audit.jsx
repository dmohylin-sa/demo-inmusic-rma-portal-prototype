import { Card, Table, Tag, Input, Segmented, Row, Col, Button, Flex, App as AntdApp } from 'antd';
import { SearchOutlined, DownloadOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useViewState } from '../../store/useViewState.js';
import { PageHeader } from '../../components/common.jsx';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import { fmtDateTime, dayjs } from '../../lib/format.js';
import { toCsv, downloadText } from '../../lib/csv.js';

export default function Audit() {
  const { state } = useStore();
  const { message } = AntdApp.useApp();
  const { gap } = useDesign();
  const [q, setQ] = useViewState('audit.q', '');
  const [result, setResult] = useViewState('audit.result', 'All');

  const rows = state.audit
    .filter((a) => result === 'All' || (result === 'Success' ? a.ok : !a.ok))
    .filter((a) => !q || `${a.who} ${a.userId || ''} ${a.ip} ${a.detail}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const last24 = state.audit.filter((a) => dayjs().diff(dayjs(a.at), 'hour') < 24);

  const exportCsv = () => {
    downloadText('login-audit-log.csv', toCsv(rows, [
      { label: 'Timestamp', get: (a) => a.at }, { label: 'User', key: 'who' }, { label: 'User ID', get: (a) => a.userId || '' },
      { label: 'IP', key: 'ip' }, { label: 'Result', get: (a) => (a.ok ? 'Success' : 'Fail') }, { label: 'Detail', key: 'detail' },
    ]));
    message.success('Audit log exported as CSV');
  };

  return (
    <div>
      <PageHeader
        title="Login audit log"
        desc="Every sign-in attempt, successful or not, with timestamp, IP address and user ID. Failed attempts against unknown or deactivated accounts are logged too."
        wbs={['access', 'superAdmin']}
        extra={<Button icon={<DownloadOutlined />} onClick={exportCsv}>Export CSV</Button>}
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          <Col xs={12} lg={6}><StatusCount label="Attempts, last 24 h" value={last24.length} tone="processing" /></Col>
          <Col xs={12} lg={6}><StatusCount label="Successful" value={last24.filter((a) => a.ok).length} tone="success" /></Col>
          <Col xs={12} lg={6}><StatusCount label="Failed" hint="Wrong password, unknown or deactivated account" value={last24.filter((a) => !a.ok).length} tone="error" /></Col>
        </Row>
        <Card styles={{ body: { padding: 0 } }}>
          {/* List toolbar: the result tabs left, the one search right. */}
          <Flex style={{ padding: 14 }} justify="space-between" align="center" gap={10} wrap>
            <Segmented value={result} onChange={setResult} options={['All', 'Success', 'Fail']} />
            <Input prefix={<SearchOutlined />} placeholder="Search user, ID, IP or detail" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '0 1 320px' }} allowClear />
          </Flex>
          <Table
            rowKey="id"
            dataSource={rows}
            pagination={{ pageSize: 12, showSizeChanger: false }}
            scroll={{ x: 820 }}
            columns={[
              { title: 'Timestamp', key: 'at', render: (_, a) => <span className="small">{fmtDateTime(a.at)}</span> },
              { title: 'User', dataIndex: 'who', key: 'who', render: (v) => <b>{v}</b> },
              { title: 'User ID', key: 'uid', render: (_, a) => <span className="mono">{a.userId || '-'}</span> },
              { title: 'IP address', dataIndex: 'ip', key: 'ip', render: (v) => <span className="mono">{v}</span> },
              { title: 'Result', key: 'ok', render: (_, a) => <Tag style={{ border: 'none', background: a.ok ? 'var(--ant-color-success-bg)' : 'var(--ant-color-error-bg)', color: a.ok ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : 'var(--ant-color-error-text)' }}>{a.ok ? 'Success' : 'Fail'}</Tag> },
              { title: 'Detail', dataIndex: 'detail', key: 'd', render: (v) => <span className="small">{v}</span> },
            ]}
          />
        </Card>
      </Flex>
    </div>
  );
}
