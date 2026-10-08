import { useStore } from '../../store/StoreContext.jsx';
import B2BRmaView from './B2BRmaView.jsx';
import AgentRmaView from './AgentRmaView.jsx';

// /rmas/:id - retailers get the B2B view (own account, public fields only); inMusic staff get the agent view.
export default function RmaDetail() {
  const { me } = useStore();
  if (me.role === 'retailer') return <B2BRmaView />;
  return <AgentRmaView />;
}
