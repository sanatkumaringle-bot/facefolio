import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('FaceFolio ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-background text-light-on-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-[24px] border border-light-outline-variant p-8 shadow-editorial-md text-center">
            <div className="w-12 h-12 rounded-2xl bg-blush-rose text-light-error flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-6 h-6 stroke-[1.75]" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-light-on-surface mb-2">
              Something went out of focus
            </h1>
            <p className="text-sm text-light-on-surface-variant leading-relaxed mb-6">
              {this.state.message}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-medium shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 stroke-[1.75]" />
                Reload Page
              </button>
              <a
                href="/"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface text-sm font-medium hover:bg-light-surface-container-low transition-colors"
              >
                <Home className="w-4 h-4 stroke-[1.75]" />
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
