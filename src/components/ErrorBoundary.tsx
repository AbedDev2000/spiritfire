import React, { type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { LOGO_URL } from '../lib/mediaAssets';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Erreur inattendue.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Spirit Fire ErrorBoundary]', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen bg-[#faf7f2] dark:bg-[#100e0d] text-[#1f1916] dark:text-[#f3ede6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#181513] border border-[#e6ddd2] dark:border-[#2a2420] rounded-2xl p-8 text-center space-y-5 shadow-xl">
          <img
            src={LOGO_URL}
            alt="Spirit Fire"
            className="w-16 h-16 mx-auto object-contain"
          />
          <div className="flex items-center justify-center gap-2 text-[#c62828] dark:text-[#ef5350] text-xs font-bold uppercase tracking-[0.14em]">
            <AlertTriangle className="w-4 h-4" />
            <span>Interruption temporaire</span>
          </div>
          <h2 className="font-headline text-2xl font-bold">
            Spirit Fire
          </h2>
          <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
            {this.state.message || 'La page a rencontré un problème d’affichage. Veuillez actualiser.'}
          </p>
          <button
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-semibold text-sm transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Actualiser la page</span>
          </button>
        </div>
      </div>
    );
  }
}
