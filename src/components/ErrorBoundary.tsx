import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error): void {
    // Keep lightweight diagnostics for real-user testing
    console.error('[LEXICON ErrorBoundary]', error);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#09080c] text-amber-50 p-6">
        <div className="lex-panel rounded-3xl max-w-md w-full p-6 text-center flex flex-col gap-4 border-amber-300/40">
          <h1 className="font-display font-black text-2xl tracking-[0.18em] text-amber-200 uppercase">
            Grimoire Interrupted
          </h1>
          <p className="text-sm text-amber-100/75 leading-relaxed">
            The 3D renderer encountered an unexpected issue on this device. Refresh to restore your saved progress.
          </p>
          <p className="text-[11px] font-mono-code text-rose-300/85 bg-black/45 rounded-lg p-2.5 break-words border border-rose-400/25">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mx-auto rounded-xl px-6 py-2.5 font-display font-bold uppercase tracking-[0.2em] text-xs text-[#1a1207] cursor-pointer"
            style={{
              background: 'linear-gradient(180deg, #fff1c2 0%, #f2c464 50%, #c98b27 100%)',
            }}
          >
            Reload Game
          </button>
        </div>
      </div>
    );
  }
}
