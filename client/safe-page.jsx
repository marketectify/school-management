import React from 'react';

// After an update an open tab still asks for the old files. The page then opens again by itself, once.
// If it still fails, the person sees what to do instead of an empty screen.
export default class SafePage extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidMount() { addEventListener('hashchange', this.clear); }
  componentWillUnmount() { removeEventListener('hashchange', this.clear); }
  clear = () => this.state.failed && this.setState({ failed: false });
  componentDidCatch() {
    try { if (Date.now() - Number(sessionStorage.getItem('school-reopened') || 0) < 30000) return; sessionStorage.setItem('school-reopened', String(Date.now())); location.reload(); } catch { /* storage is off: the message below stays */ }
  }
  render() {
    return this.state.failed ? <main className="content" role="alert"><h1>This page did not open</h1><p>The software may have been updated. Your saved records are safe.</p><button type="button" className="primary" onClick={() => location.reload()}>Open again</button></main> : this.props.children;
  }
}
