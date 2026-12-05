// A screen that fails keeps the app around it and says what to do (ux-behaviour B10), instead of a blank page.
import { Component, type ReactNode } from 'react';
import { Button, Result } from 'antd';

interface Props { children: ReactNode; resetKey: string }
interface State { failed: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidUpdate(prev: Props) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Result status="warning" title="This screen could not load"
        subTitle="Try again. If it keeps failing, Reset demo data in the Demo menu restores the sample data."
        extra={[
          <Button key="retry" type="primary" onClick={() => this.setState({ failed: false })}>Try again</Button>,
          <Button key="home" href="#/dashboard">Back to your dashboard</Button>,
        ]} />
    );
  }
}
