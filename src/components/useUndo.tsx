// A routine, reversible change runs at once and offers Undo for 5 s instead of a confirm dialog
// (ux-behaviour B1, B5). The message names the object and the outcome.
import { App, Button } from 'antd';
import { useStore } from '../store/StoreContext';

let seq = 0;

export function useUndo() {
  const { snapshot, restore } = useStore();
  const { message } = App.useApp();
  return <T,>(text: string, run: () => T): T => {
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
