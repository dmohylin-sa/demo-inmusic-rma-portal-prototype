import { Button, Tooltip } from 'antd';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { useDesign } from './DesignProvider';

// Light / dark switch for the header (one of its 3 controls, references/ux-layout.md UX9).
export default function ThemeToggle() {
  const { mode, toggleMode } = useDesign();
  const label = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <Tooltip title={label}>
      <Button
        type="text"
        shape="circle"
        className="theme-toggle"
        aria-label={label}
        icon={mode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
        onClick={toggleMode}
      />
    </Tooltip>
  );
}
