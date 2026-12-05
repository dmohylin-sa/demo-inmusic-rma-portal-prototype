import type { ReactNode } from 'react';
import { Card, type CardProps } from 'antd';
import ClampText from './ClampText';

// A card for one standalone object in a grid of its kind (references/ux-layout.md UX14, UX20). Every card in the
// row has one skeleton: identity in the head, status in `extra`, the same fields in the body, every control in the
// footer. The footer is pinned to the bottom of the card, and cards in a row are as tall as the tallest one, so
// the footers line up across the row however long each body is. Crop the body with ClampText and ClampList rather
// than let one card grow. Clicks and keys on the footer controls do not reach a clickable card's own onClick.

type EntityCardProps = Omit<CardProps, 'actions'> & {
  /** The card's controls, right-aligned, primary (if any) last. Same controls in the same order on every card. */
  footer?: ReactNode;
  /** A short note on the left of the footer: a date, a count, or why a control is missing ("No files yet"). */
  note?: ReactNode;
};

export default function EntityCard({ footer, note, children, className, ...rest }: EntityCardProps) {
  return (
    <Card {...rest} className={['entity-card', className].filter(Boolean).join(' ')}>
      <div className="entity-card-body">{children}</div>
      {footer || note ? (
        <div className="entity-card-footer">
          {note ? (
            <div className="entity-card-note">{typeof note === 'string' ? <ClampText>{note}</ClampText> : note}</div>
          ) : null}
          {footer ? (
            <div className="entity-card-actions" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              {footer}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
