import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error'
    };
  }

  componentDidCatch(error: Error) {
    console.error('Chess Royale ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang =
      typeof document !== 'undefined' && document.documentElement.lang === 'ar'
        ? 'ar'
        : typeof document !== 'undefined' && document.documentElement.lang === 'fr'
        ? 'fr'
        : 'en';

    const copy =
      lang === 'ar'
        ? {
            title: 'حدث خطأ غير متوقع في الواجهة',
            sub: 'تم إيقاف العطل لحماية جلستك. يمكنك إعادة تحميل اللعبة فوراً.',
            reload: 'إعادة تحميل اللعبة'
          }
        : lang === 'fr'
        ? {
            title: 'Une erreur inattendue est survenue',
            sub: 'Votre session est protégée. Rechargez la page pour reprendre.',
            reload: 'Recharger le jeu'
          }
        : {
            title: 'An unexpected display error occurred',
            sub: 'Your session is safe. Reload the game to continue smoothly.',
            reload: 'Reload Game'
          };

    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        style={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          background: 'radial-gradient(circle at top, #181c28, #080a0f)',
          color: '#f0ece1',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          zIndex: 99999
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: '100%',
            padding: 24,
            borderRadius: 16,
            border: '1px solid rgba(212, 175, 55, 0.4)',
            background: 'rgba(14, 17, 25, 0.96)',
            textAlign: 'center',
            boxShadow: '0 20px 50px rgba(0,0,0,0.65)'
          }}
        >
          <div style={{ fontSize: '2rem', marginBottom: 10 }}>♔</div>
          <h2 style={{ fontSize: '1.15rem', color: '#f5d76e', marginBottom: 8 }}>{copy.title}</h2>
          <p style={{ fontSize: '0.88rem', color: '#b8bec8', marginBottom: 18, lineHeight: 1.5 }}>
            {copy.sub}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '12px 22px',
              borderRadius: 10,
              border: '1px solid #d4af37',
              background: 'linear-gradient(135deg, #d4af37, #a67c1e)',
              color: '#0b0d14',
              fontWeight: 700,
              fontSize: '0.92rem',
              cursor: 'pointer'
            }}
          >
            {copy.reload}
          </button>
        </div>
      </div>
    );
  }
}
