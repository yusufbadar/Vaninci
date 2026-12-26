import { Component, type ReactNode } from 'react'

const saved = () => { try { return !!localStorage.getItem('vaninci:drawing') } catch { return false } }

/** If a page breaks, visitors get a sentence and a way on instead of an empty window. */
export class Shield extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  override render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="page wrap quiet-page" role="alert">
        <h1 className="t-page">This page didn’t open.</h1>
        <p className="t-lead">{saved() ? 'Your drawing is safe in this browser. ' : ''}Load the page again to go on.</p>
        <p><button type="button" className="pill pill--lg" onClick={() => location.reload()}>Load again</button></p>
      </main>
    )
  }
}
