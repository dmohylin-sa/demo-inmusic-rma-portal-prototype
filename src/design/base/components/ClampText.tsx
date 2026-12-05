import type { CSSProperties, ReactNode } from 'react';
import { Typography } from 'antd';

// Text cut to a fixed number of lines (references/ux-layout.md UX18, UX20). Cut text ends in "..." and shows in
// full in a tooltip on hover or focus. The tooltip appears only when the text was cut: text that fits gets no popup.
// Use it for every title, value, note and description in a card or tile that shares a row, so one long text never
// makes the row uneven. One line keeps a span (inline in a label); more lines render a block.

type ClampTextProps = {
  children: ReactNode;
  /** Lines to keep: 1 for titles, values and notes (the default), 2 for a description. */
  lines?: number;
  /** What the tooltip shows when the text is cut. Defaults to the text itself. */
  full?: ReactNode;
  className?: string;
  style?: CSSProperties;
  strong?: boolean;
};

export default function ClampText({ children, lines = 1, full, className, style, strong }: ClampTextProps) {
  const tooltip = { title: full ?? children, placement: 'topLeft' as const };
  const cls = ['clamp-text', className].filter(Boolean).join(' ');
  if (lines <= 1) {
    return (
      <Typography.Text className={cls} style={style} strong={strong} ellipsis={{ tooltip }}>
        {children}
      </Typography.Text>
    );
  }
  return (
    <Typography.Paragraph className={cls} style={style} strong={strong} ellipsis={{ rows: lines, tooltip }}>
      {children}
    </Typography.Paragraph>
  );
}
