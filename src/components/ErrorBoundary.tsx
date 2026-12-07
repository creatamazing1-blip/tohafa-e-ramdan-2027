import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught ErrorBoundary error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFBF9] text-[#111D18] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DCE5DF] rounded-2xl p-8 text-center shadow-sm">
            <p className="text-xs font-medium tracking-wider text-[#B45309] mb-2">
              TOHAFA E RAMDAN 2027
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#064E3B] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#4A5D53] mb-6 leading-relaxed">
              Unable to load the live fundraising ledger right now. Please reload the page to reconnect.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#064E3B] rounded-lg hover:bg-[#047857] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
