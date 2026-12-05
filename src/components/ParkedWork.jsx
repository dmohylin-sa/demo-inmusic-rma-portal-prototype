// "Pick up where you left off": the unfinished New RMA request and the RMAs this person starred,
// in one easy-to-find spot on their first screen (ux-behaviour B11, B12). Hidden when there is nothing.
import { useNavigate } from 'react-router';
import { Card, Button, Flex } from 'antd';
import { EditOutlined, StarFilled, ArrowRightOutlined } from '@ant-design/icons';
import { useStore } from '../store/StoreContext.jsx';
import { readDraft } from '../store/rmaDraft.js';
import { StatusTag } from './common.jsx';
import { fmtAgo } from '../lib/format.js';

export default function ParkedWork() {
  const { state, me } = useStore();
  const nav = useNavigate();
  const draft = readDraft(me.id);
  const followed = state.rmas.filter((r) => (r.followBy || []).includes(me.id));
  if (!draft && !followed.length) return null;

  const units = draft?.drafts?.length || 0;
  const refs = (draft?.drafts || []).map((x) => x.customerRef.trim()).filter(Boolean);

  return (
    <Card title="Pick up where you left off">
      <Flex vertical gap={12}>
        {draft ? (
          <Flex justify="space-between" align="center" gap={12} wrap>
            <span>
              <EditOutlined /> <b>Unfinished RMA request</b>
              <span className="muted small"> · {units} unit{units === 1 ? '' : 's'}{refs.length ? ` · ${refs.join(', ')}` : ''} · saved {fmtAgo(draft.at)}</span>
            </span>
            <Button type="primary" onClick={() => nav('/rma/new')}>Continue your request</Button>
          </Flex>
        ) : null}
        {followed.length ? (
          <Flex vertical gap={8}>
            <Flex justify="space-between" align="center" gap={12} wrap>
              <span><StarFilled style={{ color: 'var(--ant-color-warning)' }} /> <b>Your follow-ups</b> <span className="muted small">· {followed.length}</span></span>
              <Button type="link" onClick={() => nav('/rmas?view=follow')}>See all <ArrowRightOutlined /></Button>
            </Flex>
            {followed.slice(0, 4).map((r) => (
              <Flex key={r.id} justify="space-between" align="center" gap={12} wrap className="is-clickable" onClick={() => nav(`/rmas/${r.id}`)} style={{ cursor: 'pointer' }}>
                <span><b>{r.rmaNo || r.reqNo}</b> <span className="muted small">· {r.productName} · {r.accountName}</span></span>
                <StatusTag status={r.status} b2b={me.role === 'retailer'} />
              </Flex>
            ))}
          </Flex>
        ) : null}
      </Flex>
    </Card>
  );
}
