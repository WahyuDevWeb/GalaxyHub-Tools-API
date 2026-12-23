import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kesalahan pada tampilan.' };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#0A0A0A] flex items-center justify-center p-6">
          <div className="manga-panel bg-[#FFFFFF] max-w-md w-full p-8 text-center space-y-4">
            <span className="manga-stamp px-2.5 py-0.5 text-[10px]">SYSTEM NOTICE</span>
            <h1 className="font-display text-2xl text-[#0A0A0A]">Terjadi Kendala Tampilan</h1>
            <p className="text-sm text-[#52504A] font-medium break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="manga-btn-crimson px-5 py-2.5 text-sm cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
