import { useState, type ReactNode } from 'react';
import { Button, Drawer, Flex } from 'antd';
import { FilterOutlined } from '@ant-design/icons';

// One "Filter" button that opens the secondary filters in a drawer (references/ux-layout.md UX10).
// A list shows only its main tabs and one search field; every other filter goes in here, never as
// a row of dropdowns or chips over the list. The button says how many filters are on.
//
//   <Flex justify="space-between" align="center" gap={12} wrap>
//     <Segmented options={['All', 'Open', 'Closed']} />
//     <Flex gap={8}>
//       <Input.Search placeholder="Search cases" style={{ width: 240 }} />
//       <FilterDrawer activeCount={active} onReset={reset} onApply={apply}>
//         <Form layout="vertical">...Select, DatePicker, Checkbox.Group...</Form>
//       </FilterDrawer>
//     </Flex>
//   </Flex>

type FilterDrawerProps = {
  children: ReactNode;
  /** Number of filters that are on; the button then reads "Filter · 2". */
  activeCount?: number;
  /** Applies the drawer's values; the drawer closes after it. Omit when the filters apply at once. */
  onApply?: () => void;
  /** Clears every filter in the drawer. */
  onReset?: () => void;
  title?: ReactNode;
  /** Drawer width in px. */
  size?: number;
};

export default function FilterDrawer({ children, activeCount = 0, onApply, onReset, title = 'Filters', size = 380 }: FilterDrawerProps) {
  const [open, setOpen] = useState(false);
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
      <Drawer open={open} onClose={close} title={title} size={size} footer={footer}>
        <Flex vertical gap={16}>
          {children}
        </Flex>
      </Drawer>
    </>
  );
}
