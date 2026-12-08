// Root not-found renders outside any layout (must include <html>/<body>).
// next/link cannot be used here — plain <a> is intentional.
export default function RootNotFound() {
  return (
    <html lang="en">
      <body className="m-0 flex min-h-screen items-center justify-center bg-gh-bg text-gh-text">
        <div className="px-6 text-center">
          <h1 className="m-0 text-6xl font-bold text-accent">404</h1>
          <h2 className="mt-3 text-2xl font-semibold">Page not found</h2>
          <p className="mb-6 text-gh-muted">This page does not exist or was moved.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            className="rounded-md bg-accent px-6 py-2.5 text-sm font-semibold no-underline text-gh-bg hover:bg-accent-dim"
          >
            Go Home
          </a>
        </div>
      </body>
    </html>
  );
}
