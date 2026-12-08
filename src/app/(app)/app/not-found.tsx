import Link from 'next/link';

export default function AppNotFound() {
  return (
    <div className="flex items-center justify-center min-h-[60vh] p-6">
      <div className="text-center space-y-4 max-w-md">
        <h1 className="text-4xl font-bold text-gh-amber">404</h1>
        <h2 className="text-xl font-semibold text-gh-text">Page not found</h2>
        <p className="text-gh-muted text-sm">
          This page does not exist. It may have been moved or removed.
        </p>
        <div className="flex gap-3 justify-center">
          <Link
            href="/app/scanner"
            className="bg-gh-amber text-gh-bg px-4 py-2 rounded-md text-sm font-semibold hover:bg-gh-amber-dim transition-colors no-underline"
          >
            Go to Scanner
          </Link>
          <Link
            href="/app"
            className="bg-gh-raised border border-gh-border text-gh-muted px-4 py-2 rounded-md text-sm font-medium hover:text-gh-text transition-colors no-underline"
          >
            Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
