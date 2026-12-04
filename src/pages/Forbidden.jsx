import { Result, Button, Card } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router';
import { useStore } from '../store/StoreContext.jsx';
import { ROLES, DENY_REASON } from '../data/constants.js';
import { WbsChips } from '../components/common.jsx';

const PAGE_NAMES = {
  '/rma/new': 'RMA request form', '/rma/bulk': 'Bulk RMA upload', '/rmas': 'RMA lookup', '/queue': 'Approval queue',
  '/proforma': 'PROFORMA contacts', '/alerts': 'Alerts & hand-offs', '/goods-in': 'Goods-in station', '/jobs': 'Service jobs',
  '/knowledge': 'Engineering knowledge base', '/products': 'Product database', '/reports': 'Reports', '/partner-reports': 'Partner reports',
};

// Shown when a role opens a screen it has no access to - this is the RBAC rule made visible.
export default function Forbidden({ path }) {
  const { me } = useStore();
  const nav = useNavigate();
  const base = Object.keys(PAGE_NAMES).find((k) => path === k || path.startsWith(`${k}/`)) || path;
  const name = PAGE_NAMES[base] || (path.startsWith('/admin') ? 'Administration' : 'This screen');
  const wbs = me.role === 'distributor' ? ['rules', 'partnerAccess'] : me.role === 'goodsin' ? ['goodsInAccess'] : me.role === 'tech' ? ['techAccess'] : me.role === 'retailer' ? ['partnerAccess'] : me.role === 'cx' ? ['cxAccess'] : ['deptAdmin'];
  return (
    <Card>
      <Result
        icon={<LockOutlined style={{ color: 'var(--ant-color-primary)' }} />}
        title={`${name} is not available to the ${ROLES[me.role].label} role`}
        subTitle={<span style={{ maxWidth: 640, display: 'inline-block', color: 'var(--ant-color-text-secondary)' }}>{DENY_REASON[me.role]}</span>}
        extra={[
          <Button type="primary" key="d" onClick={() => nav('/dashboard')}>Back to my dashboard</Button>,
          <Button key="b" onClick={() => nav(-1)}>Go back</Button>,
        ]}
      >
        <div style={{ display: 'flex', justifyContent: 'center' }}><WbsChips keys={wbs} /></div>
      </Result>
    </Card>
  );
}
