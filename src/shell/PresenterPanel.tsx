// Presenter notes (key P): the WBS stories behind the screen on show. Only here and on the coverage page,
// never on client screens (ux-behaviour B9). No hours.
import { Drawer, Flex } from 'antd';
import { matchPath, useLocation } from 'react-router';
import { SCREEN_ROWS, storyByRow } from '../data/wbs';
import { PhasePill } from '../components/common';
import { useUi } from '../store/UiContext';
import { useStore } from '../store/StoreContext';
import { ROLES } from '../data/constants';

export default function PresenterPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const loc = useLocation();
  const { scope } = useUi();
  const { me } = useStore();
  const pattern = Object.keys(SCREEN_ROWS).find((p) => matchPath(p, loc.pathname));
  const rows = pattern ? SCREEN_ROWS[pattern] : [];
  return (
    <Drawer open={open} onClose={onClose} title="Presenter notes" size={420} mask={false}>
      <p className="muted small" style={{ marginTop: 0 }}>
        WBS stories behind this screen (Dec 2 v2 WBS). Showing {scope === 'p2' ? 'MVP + Phase 2' : 'MVP only'}{me ? ` as ${ROLES[me.role].label}` : ''}. Press P to close.
      </p>
      {rows.length ? rows.map((row) => {
        const s = storyByRow(row);
        if (!s) return null;
        return (
          <div className="presenter-row" key={row}>
            <Flex justify="space-between" gap={8} align="center">
              <b>Row {row} · {s.title}</b>
              <PhasePill phase={s.phase} />
            </Flex>
            <div className="small muted">{s.epic}</div>
            <div className="small" style={{ marginTop: 4 }}>{s.where}</div>
          </div>
        );
      }) : <p className="muted">No stories mapped to this screen.</p>}
    </Drawer>
  );
}
