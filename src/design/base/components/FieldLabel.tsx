import type { ReactNode } from 'react';
import { Grid } from 'antd';
import ClampText from './ClampText';

// Field head (references/ux-layout.md UX21): the label, its required or optional mark, and one line of description
// under it, above the input. Every field has a description, so fields that share a row keep their inputs on one
// line. The description is cut to one line ("...", full text on hover); on a phone, where fields stack in one
// column, it wraps instead.
//   Standalone:    <FieldLabel required hint="Your order or ticket number.">Customer ref</FieldLabel><Input />
//   In a Form:     <Form layout="vertical" requiredMark={false}>
//                    <Form.Item name="ref" rules={[...]} label={<FieldLabel required hint="...">Customer ref</FieldLabel>}>
//   (the label draws the required mark, so the Form turns antd's own mark off).

type FieldLabelProps = {
  children: ReactNode;
  /** What to enter, an example, or what happens with the value. One short line; required on every field. */
  hint: ReactNode;
  required?: boolean;
  optional?: boolean;
  /** Links a standalone label to its input's id. Leave it out inside Form.Item, which links its own label. */
  htmlFor?: string;
};

export default function FieldLabel({ children, hint, required, optional, htmlFor }: FieldLabelProps) {
  const stacked = Grid.useBreakpoint().sm === false;
  const Label = htmlFor ? 'label' : 'span';
  return (
    <span className="field-head">
      <Label className="field-head-label" htmlFor={htmlFor}>
        {children}
        {required ? <span className="field-head-req" aria-hidden="true"> *</span> : null}
        {optional ? <span className="field-head-opt"> (optional)</span> : null}
      </Label>
      {stacked ? <span className="field-head-hint">{hint}</span> : <ClampText className="field-head-hint">{hint}</ClampText>}
    </span>
  );
}
