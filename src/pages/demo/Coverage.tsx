// WBS coverage (Demo menu): every story of the Dec 2 v2 WBS and where the demo shows it. A demo tool, not a client screen.
import { Card, Segmented } from 'antd';
import { STORIES, type Story } from '../../data/wbs';
import { PageHeader, PhasePill, PhoneTable } from '../../components/common';
import { useViewState } from '../../store/useViewState';

export default function Coverage() {
  const [phase, setPhase] = useViewState<'All' | 'MVP' | 'Phase 2' | 'Future'>('coverage.phase', 'All');
  const rows = STORIES.filter((s) => phase === 'All' || s.phase === phase);
  const count = (p: string) => STORIES.filter((s) => s.phase === p).length;
  return (
    <div>
      <PageHeader eyebrow="Demo tool" title="WBS coverage"
        desc="Every story on the 'WBS & Development Efforts' sheet of the Dec 2 v2 workbook, and where this demo shows it. Phase 2 screens appear with the header switch on MVP + Phase 2; Future items only as marked previews." />
      <Card title={<Segmented value={phase} onChange={setPhase} options={[`All`, 'MVP', 'Phase 2', 'Future'].map((p) => ({ value: p as 'All', label: p === 'All' ? `All (${STORIES.length})` : `${p} (${count(p)})` }))} />}>
        <PhoneTable<Story> keep={['title', 'where']} rowKey="row" dataSource={rows} pagination={false} size="middle" scroll={{ x: 'max-content' }}
          columns={[
            { title: 'Row', dataIndex: 'row', width: 64 },
            { title: 'Story', dataIndex: 'title', width: 300, render: (v: string) => <b>{v}</b> },
            { title: 'Epic', dataIndex: 'epic', width: 240, responsive: ['xl'] },
            { title: 'Phase', dataIndex: 'phase', width: 100, render: (p: Story['phase']) => (p === 'MVP' ? 'MVP' : <PhasePill phase={p} />) },
            { title: 'Where in the demo', dataIndex: 'where', width: 360 },
          ]} />
      </Card>
    </div>
  );
}
