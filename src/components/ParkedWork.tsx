// "Pick up where you left off": the unfinished New RMA request and the RMAs this person starred, in one
// easy-to-find spot on their first screen (ux-behaviour B11, B12). Hidden when there is nothing.
import { useNavigate } from 'react-router';
import { Button, Card, Flex } from 'antd';
import { EditOutlined, StarFilled, ArrowRightOutlined } from '@ant-design/icons';
import { useStore } from '../store/StoreContext';
import { readDraft, type DraftUnitSummary } from '../store/rmaDraft';
import { RmaStatus } from './common';
import { fmtAgo, plural } from '../lib/format';

export default function ParkedWork() {
  const { db, me } = useStore();
  const nav = useNavigate();
  if (!me) return null;
  const draft = readDraft<DraftUnitSummary>(me.id);
  const followed = db.rmas.filter((r) => r.followBy.includes(me.id));
  if (!draft && !followed.length) return null;
  const refs = (draft?.units || []).map((u) => u.customerRef?.trim()).filter(Boolean);
  return (
    <Card title="Pick up where you left off">
      <Flex vertical gap={14}>
        {draft ? (
          <Flex justify="space-between" align="center" gap={12} wrap>
            <span>
              <EditOutlined /> <b>Unfinished RMA request</b>
              <span className="muted small"> · {plural(draft.units.length, 'unit')}{refs.length ? ` · ${refs.join(', ')}` : ''} · saved {fmtAgo(draft.at)}</span>
            </span>
            <Button type="primary" onClick={() => nav('/rma/new')}>Continue your request</Button>
          </Flex>
        ) : null}
        {followed.length ? (
          <Flex vertical gap={6}>
            <Flex justify="space-between" align="center" gap={12} wrap>
              <span><StarFilled className="follow-star" /> <b>Your follow-ups</b> <span className="muted small">· {followed.length}</span></span>
              <Button type="link" onClick={() => nav('/rmas?view=follow')}>See all <ArrowRightOutlined /></Button>
            </Flex>
            {followed.slice(0, 4).map((r) => (
              <Flex key={r.id} justify="space-between" align="center" gap={12} wrap className="clickable-row" onClick={() => nav(`/rmas/${r.id}`)}>
                <span><b>{r.rmaNo || r.reqNo}</b> <span className="muted small">· {r.productName} · {r.orgName}</span></span>
                <RmaStatus status={r.status} b2b={me.role === 'retailer'} />
              </Flex>
            ))}
          </Flex>
        ) : null}
      </Flex>
    </Card>
  );
}
