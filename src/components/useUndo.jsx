// Routine, reversible changes run at once and offer Undo for 5 s instead of a confirm dialog
// (skill references/ux-behaviour.md B1, B5). The message names the object and the outcome.
import { Button, App as AntdApp } from 'antd';
import { useStore } from '../store/StoreContext.jsx';

let seq = 0;

export function useUndo() {
  const { snapshot, restore } = useStore();
  const { message } = AntdApp.useApp();
  return (text, run) => {
    const snap = snapshot();
    const result = run();
    const key = `undo-${++seq}`;
    message.success({
      key,
      duration: 5,
      content: (
        <span>
          {text}{' '}
          <Button type="link" size="small" style={{ padding: '0 4px', height: 'auto' }}
            onClick={() => { restore(snap); message.destroy(key); message.info(`Undone: ${text}`); }}>
            Undo
          </Button>
        </span>
      ),
    });
    return result;
  };
}
