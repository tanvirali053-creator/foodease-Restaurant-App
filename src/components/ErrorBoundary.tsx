import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('FoodEase ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F3E9] px-6 py-12 text-[#252525]">
          <div className="max-w-lg rounded-2xl border border-[#174C3C]/15 bg-white p-8 shadow-sm">
            <p className="text-xs font-medium text-[#174C3C]">Application Notice</p>
            <h1 className="mt-2 font-display text-2xl font-semibold text-[#252525]">
              Something interrupted your session
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#252525]/75">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-[#174C3C] px-5 py-2.5 text-sm font-medium text-[#F7F3E9] transition-colors hover:bg-[#10372B]"
            >
              Reload FoodEase
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
