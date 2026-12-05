import { cloneElement, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { Drawer, Grid, Popover } from 'antd';

// A panel (notifications, a quick view) that fits a phone (references/ux-layout.md UX16): a Popover on larger
// screens, a bottom sheet on a phone, so it is never wider or taller than the screen.

type ResponsivePopoverProps = {
  content: ReactNode;
  children: ReactElement<{ onClick?: (e: MouseEvent) => void }>;
  /** Title of the bottom sheet on a phone (the popover shows `content` only). */
  title?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: 'bottomRight' | 'bottomLeft' | 'bottom';
};

export default function ResponsivePopover({ content, children, title, open, onOpenChange, placement = 'bottomRight' }: ResponsivePopoverProps) {
  const phone = Grid.useBreakpoint().md === false;
  const [inner, setInner] = useState(false);
  const isOpen = open ?? inner;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setInner(o));
  if (!phone) {
    return (
      <Popover content={content} trigger="click" placement={placement} open={isOpen} onOpenChange={setOpen}>
        {children}
      </Popover>
    );
  }
  return (
    <>
      {cloneElement(children, { onClick: () => setOpen(!isOpen) })}
      <Drawer placement="bottom" open={isOpen} onClose={() => setOpen(false)} title={title} size="auto" rootClassName="ds-sheet">
        {content}
      </Drawer>
    </>
  );
}
