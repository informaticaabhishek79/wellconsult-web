import { Component, type ReactNode } from 'react';

/** If a page crashes, show a friendly message with a way back instead of a blank screen. */
export default class PageErrorBoundary extends Component<{ children: ReactNode; onHome?: () => void }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[Page error]', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'Inter, system-ui, sans-serif' }}>
        <div style={{ maxWidth: 420, textAlign: 'center', background: '#fff', border: '1px solid #E7E9F3', borderRadius: 20, padding: '32px 26px', boxShadow: '0 10px 30px rgba(28,32,80,.06)' }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🩺</div>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: '#141B3D', margin: '0 0 6px' }}>Something went wrong on this page</h2>
          <p style={{ fontSize: 14, color: '#6E7491', lineHeight: 1.6, margin: '0 0 18px' }}>Nothing you entered was lost. Please go back and try again — if it keeps happening, contact us from Help &amp; complaints.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => { this.setState({ error: null }); this.props.onHome?.(); }} style={{ padding: '11px 18px', borderRadius: 12, border: 0, background: 'linear-gradient(120deg,#7C3AED,#4F46E5)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Go to home</button>
            <button onClick={() => window.location.reload()} style={{ padding: '11px 18px', borderRadius: 12, border: '1.5px solid #E7E9F3', background: '#fff', color: '#141B3D', fontWeight: 700, cursor: 'pointer' }}>Reload</button>
          </div>
        </div>
      </div>
    );
  }
}
