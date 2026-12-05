import type { ReactNode } from 'react';
import { Grid, Popover } from 'antd';
import ClampText from './ClampText';

// A list cut to a fixed number of lines (references/ux-layout.md UX20): reasons, flags, files, people on a card.
// Each item is one line ("...", full text on hover). A longer list shows max - 1 items and a "+N more" line, so the
// list never takes more than `max` lines; pointing at (or focusing) "+N more" opens a popover with every item in full.
// A short list renders as it is, with no popup. On a phone, where cards stack in one column and no row needs evening
// out, the items wrap instead of being cut; the "+N more" limit stays.

type ClampListProps = {
  items: ReactNode[];
  /** Lines the list may take, the "+N more" line included. */
  max?: number;
  /** Shown before every item, e.g. a warning icon for reasons. */
  icon?: ReactNode;
  /** Heading of the popover with the whole list. */
  title?: ReactNode;
  className?: string;
};

export default function ClampList({ items, max = 3, icon, title, className }: ClampListProps) {
  const stacked = Grid.useBreakpoint().sm === false;
  const cut = items.length > max;
  const shown = cut ? items.slice(0, Math.max(1, max - 1)) : items;
  const rest = items.length - shown.length;
  const row = (item: ReactNode, i: number, clamp: boolean) => (
    <li key={i} className="clamp-list-item">
      {icon ? <span className="clamp-list-icon" aria-hidden="true">{icon}</span> : null}
      {clamp ? <ClampText>{item}</ClampText> : <span>{item}</span>}
    </li>
  );
  return (
    <ul className={['clamp-list', className].filter(Boolean).join(' ')}>
      {shown.map((item, i) => row(item, i, !stacked))}
      {cut ? (
        <li className="clamp-list-item">
          <Popover
            trigger={['hover', 'focus']}
            placement="topLeft"
            title={title}
            content={<ul className={['clamp-list clamp-list-full', className].filter(Boolean).join(' ')}>{items.map((item, i) => row(item, i, false))}</ul>}
          >
            <button
              type="button"
              className="clamp-more"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              +{rest} more
            </button>
          </Popover>
        </li>
      ) : null}
    </ul>
  );
}
