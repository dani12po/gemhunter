// Root not-found renders outside any layout (must include <html>/<body>).
// next/link cannot be used here — plain <a> is intentional.
export default function RootNotFound() {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background: '#1a1a1a',
          color: '#e8e8e8',
          fontFamily: 'system-ui, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
        }}
      >
        <div style={{ textAlign: 'center', padding: '0 24px' }}>
          <h1 style={{ fontSize: 64, fontWeight: 700, color: '#f5a623', margin: 0 }}>404</h1>
          <h2 style={{ fontSize: 24, fontWeight: 600, margin: '12px 0 8px' }}>Page not found</h2>
          <p style={{ color: '#aaaaaa', marginBottom: 24 }}>
            This page does not exist or was moved.
          </p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            style={{
              background: '#f5a623',
              color: '#1a1a1a',
              padding: '10px 24px',
              borderRadius: 8,
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            Go Home
          </a>
        </div>
      </body>
    </html>
  );
}
