import { useState, type ReactNode } from 'react';
import { Button, Drawer, Flex, Grid } from 'antd';
import { FilterOutlined } from '@ant-design/icons';

// One "Filter" button that opens the secondary filters in a drawer (references/ux-layout.md UX10): a list shows
// its main tabs and one search; every other filter goes in here. The button shows how many filters are on.

type FilterDrawerProps = {
  children: ReactNode;
  /** Number of filters that are on; the button then reads "Filter · 2". */
  activeCount?: number;
  /** Applies the drawer's values; the drawer closes after it. Omit when the filters apply at once. */
  onApply?: () => void;
  /** Clears every filter in the drawer. */
  onReset?: () => void;
  title?: ReactNode;
  /** Drawer width in px on larger screens; on a phone it takes the full width (UX16). */
  size?: number;
};

export default function FilterDrawer({ children, activeCount = 0, onApply, onReset, title = 'Filters', size = 380 }: FilterDrawerProps) {
  const [open, setOpen] = useState(false);
  const phone = Grid.useBreakpoint().sm === false;
  const close = () => setOpen(false);
  const footer =
    onApply || onReset ? (
      <Flex justify="space-between" gap={8}>
        {onReset ? <Button onClick={onReset}>Reset</Button> : <span />}
        {onApply ? (
          <Button
            type="primary"
            onClick={() => {
              onApply();
              close();
            }}
          >
            Apply
          </Button>
        ) : null}
      </Flex>
    ) : null;
  return (
    <>
      <Button icon={<FilterOutlined />} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
        {activeCount > 0 ? `Filter · ${activeCount}` : 'Filter'}
      </Button>
      <Drawer open={open} onClose={close} title={title} size={phone ? '100%' : size} footer={footer}>
        <Flex vertical gap={16}>
          {children}
        </Flex>
      </Drawer>
    </>
  );
}
