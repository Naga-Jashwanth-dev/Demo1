'use client';

import { useEffect, useState } from 'react';
import LZString from 'lz-string';

export default function PublicStatelessAppPage() {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) {
      setError(true);
      return;
    }
    const decompressed = LZString.decompressFromEncodedURIComponent(hash);
    if (!decompressed) {
      setError(true);
      return;
    }
    setHtml(decompressed);
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm">
        Invalid or empty public app link.
      </div>
    );
  }

  if (!html) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-300 text-sm">
        Loading INFINITY CODERS AI App...
      </div>
    );
  }

  return (
    <iframe
      srcDoc={html}
      title="INFINITY CODERS AI Live App"
      sandbox="allow-scripts allow-forms allow-popups allow-modals"
      className="w-screen h-screen border-0 block"
    />
  );
}
