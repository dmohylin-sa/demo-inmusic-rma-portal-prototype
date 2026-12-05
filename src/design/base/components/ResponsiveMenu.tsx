import { cloneElement, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { Drawer, Dropdown, Grid, Menu, type MenuProps } from 'antd';

// A header or toolbar menu that fits a phone (references/ux-layout.md UX16): a Dropdown on larger screens, a bottom
// sheet on a phone. The same `menu` serves both; submenus open inline in the sheet instead of cascading off the
// screen. Pass `open` / `onOpenChange` to control it (for example to close it after a role switch).
//
//   <ResponsiveMenu menu={{ items, onClick }} title="Demo">
//     <Button icon={<CompassOutlined />}>Demo</Button>
//   </ResponsiveMenu>

type ResponsiveMenuProps = {
  menu: MenuProps;
  children: ReactElement<{ onClick?: (e: MouseEvent) => void }>;
  /** Title of the bottom sheet on a phone. */
  title?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export default function ResponsiveMenu({ menu, children, title, open, onOpenChange }: ResponsiveMenuProps) {
  const phone = Grid.useBreakpoint().md === false;
  const [inner, setInner] = useState(false);
  const isOpen = open ?? inner;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setInner(o));
  if (!phone) {
    return (
      <Dropdown menu={menu} trigger={['click']} open={open} onOpenChange={onOpenChange}>
        {children}
      </Dropdown>
    );
  }
  return (
    <>
      {cloneElement(children, { onClick: () => setOpen(!isOpen) })}
      <Drawer placement="bottom" open={isOpen} onClose={() => setOpen(false)} title={title} size="auto" rootClassName="ds-sheet">
        <Menu
          mode="inline"
          selectable={false}
          items={menu.items}
          onClick={(info) => {
            menu.onClick?.(info);
            setOpen(false);
          }}
        />
      </Drawer>
    </>
  );
}
