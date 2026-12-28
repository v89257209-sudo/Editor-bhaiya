import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Studio ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#09090F] p-6 text-[#F4F5FA]">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#11131E] p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-semibold">Something interrupted your studio</h1>
            <p className="mt-2 text-sm text-[#A1A8C0]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                if (/does not provide an export|dynamically imported module|Loading chunk|SyntaxError/i.test(this.state.message)) {
                  window.location.reload();
                } else {
                  this.setState({ hasError: false, message: '' });
                }
              }}
              className="vision-gradient-btn mt-6 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
