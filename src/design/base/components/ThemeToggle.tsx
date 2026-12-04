import { Button, Tooltip } from 'antd';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { useDesign } from './DesignProvider';

// Light / dark switch for the header. Place it inside <ConfigProvider theme={headerTheme}>
// (from useDesign()) so it stays readable on the header in both modes.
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
