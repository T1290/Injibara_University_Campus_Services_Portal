import { Component } from 'react';
import { Link } from 'react-router-dom';

/**
 * Reusable rendering error boundary. Shows a friendly fallback with recovery
 * actions instead of a blank page. It does not touch authentication or data.
 */
export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Log only the message and component stack; never log user data or tokens.
    console.error('[ui] rendering error:', error?.message ?? 'unknown error');
    if (info?.componentStack) console.error(info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-4">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">INU CampServe</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Something went wrong</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            This page could not be displayed. Your session is still active and no data was changed.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button
              type="button"
              onClick={this.handleRetry}
              className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900"
            >
              Try again
            </button>
            <Link
              to="/workspace"
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Return to workspace
            </Link>
          </div>
        </section>
      </main>
    );
  }
}
