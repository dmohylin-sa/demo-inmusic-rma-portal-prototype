// Service centres: where returns are received and repaired, internal or partner-run (3P). Each keeps the warehouse
// locations goods-in picks from when it books a unit in.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Col, Flex, Input, Row, Space, Tag, Tooltip } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUndo } from '../../components/useUndo';
import { EmptyState, FieldError, Kv, PageHeader } from '../../components/common';
import { useDesign } from '../../design/base/components/DesignProvider';
import { OPEN_STATUSES } from '../../data/constants';
import type { ServiceCentre } from '../../data/types';
import { plural } from '../../lib/format';

const COUNTRY: Record<string, string> = {
  US: 'United States', CA: 'Canada', UK: 'United Kingdom', IE: 'Ireland', DE: 'Germany', AT: 'Austria', CH: 'Switzerland',
  NL: 'Netherlands', BE: 'Belgium', LU: 'Luxembourg', ES: 'Spain', PT: 'Portugal', SE: 'Sweden', JP: 'Japan', AU: 'Australia',
};
const countryName = (c: string) => COUNTRY[c] || c;

export default function Centres() {
  const { db } = useStore();
  const { gap } = useDesign();
  return (
    <>
      <PageHeader
        title="Service centres"
        desc="Where returns are received and repaired. Goods-in picks one of a centre's warehouse locations when it books a unit in."
      />
      {db.centres.length ? (
        <Row gutter={[gap, gap]}>
          {db.centres.map((c) => (
            <Col xs={24} xl={12} key={c.id}>
              <CentreCard centre={c} />
            </Col>
          ))}
        </Row>
      ) : (
        <Card><EmptyState text="No service centres are set up yet." /></Card>
      )}
    </>
  );
}

function CentreCard({ centre: c }: { centre: ServiceCentre }) {
  const { db, orgById, updateCentre } = useStore();
  const undo = useUndo();
  const nav = useNavigate();
  const [draft, setDraft] = useState('');
  const [tried, setTried] = useState(false);

  const org = c.orgId ? orgById(c.orgId) : undefined;
  const openAt = db.rmas.filter((r) => r.serviceCentreId === c.id && OPEN_STATUSES.includes(r.status));
  const unitsAt = (loc: string) => openAt.filter((r) => r.location === loc).length;

  const value = draft.trim();
  const dup = value ? c.locations.find((l) => l.toLowerCase() === value.toLowerCase()) : undefined;
  const error = dup ? `${dup} is already on this centre's list.` : tried && !value ? 'Type a location, for example A-01-03.' : null;

  const add = () => {
    setTried(true);
    if (!value || dup) return;
    undo(`Location ${value} added to ${c.name}`, () => updateCentre(c.id, { locations: [...c.locations, value] }, `Location ${value} added`));
    setDraft('');
    setTried(false);
  };
  const remove = (loc: string) => {
    undo(`Location ${loc} removed from ${c.name}`, () => updateCentre(c.id, { locations: c.locations.filter((l) => l !== loc) }, `Location ${loc} removed`));
  };

  return (
    <Card
      style={{ height: '100%' }}
      title={
        <Flex gap={8} align="center" wrap>
          <span className="ellipsis">{c.name}</span>
          <Tag variant="filled">{c.type === '3P' ? 'Partner-run (3P)' : 'Internal'}</Tag>
        </Flex>
      }
    >
      <Flex vertical gap={18}>
        <Kv columns={1} rows={[
          ['Run by', org
            ? <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => nav(`/admin/orgs/${org.id}`)}>{org.name}</Button>
            : c.type === '3P' ? 'Partner organisation' : 'inMusic'],
          ['Address', c.address],
          ['Countries served', c.regions.map(countryName).join(', ')],
          ['Courier', c.courier],
          ['Open units', plural(openAt.length, 'unit')],
        ]} />

        <div>
          <div className="field-label">Warehouse locations <span className="muted opt">({c.locations.length})</span></div>
          {c.locations.length ? (
            <Flex gap={6} wrap style={{ marginBottom: 12 }}>
              {c.locations.map((loc) => {
                const n = unitsAt(loc);
                return n ? (
                  <Tooltip key={loc} title={`${plural(n, 'unit')} booked here - move them before removing this location`}>
                    <Tag className="mono">{loc} · {n}</Tag>
                  </Tooltip>
                ) : (
                  <Tag key={loc} className="mono" closable={{ 'aria-label': `Remove location ${loc}` }} onClose={(e) => { e.preventDefault(); remove(loc); }}>
                    {loc}
                  </Tag>
                );
              })}
            </Flex>
          ) : (
            <p className="muted small" style={{ margin: '0 0 12px' }}>No locations yet. Goods-in cannot book units in here until you add one.</p>
          )}
          <Space.Compact style={{ width: '100%', maxWidth: 360 }}>
            <Input value={draft} placeholder="New location, for example A-01-03" status={error ? 'error' : undefined}
              aria-label={`New warehouse location for ${c.name}`}
              onChange={(e) => setDraft(e.target.value)} onPressEnter={add} />
            <Button icon={<PlusOutlined />} onClick={add}>Add location</Button>
          </Space.Compact>
          <FieldError show={!!error} text={error} />
        </div>
      </Flex>
    </Card>
  );
}
