import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    let message = error.message || 'An unexpected error occurred while syncing your workspace.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (/permission|insufficient/i.test(parsed.error)) {
          message =
            'Cloud sync permission check failed for this operation. Please make sure you are signed in with a verified Google account and retry.';
        } else {
          message = parsed.error;
        }
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ArthaPilot ErrorBoundary caught:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#0B1220] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#172438] border border-slate-700/80 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-base font-bold text-[#F8FAFC]">
                  Workspace Interrupted
                </h1>
                <p className="text-xs text-[#94A3B8]">ArthaPilot safely paused to protect your ledger.</p>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-[#0B1220] border border-slate-800 rounded-xl p-3.5">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#19C37D] hover:bg-[#15ad6e] text-[#0B1220] flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload ArthaPilot
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
