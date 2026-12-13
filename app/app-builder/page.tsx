'use client';

import { useState } from 'react';

export default function AppBuilderWorkspace() {
  const [prompt, setPrompt] = useState('');
  const [htmlCode, setHtmlCode] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);

  async function handleBuild(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setPublicUrl(null);

    try {
      const res = await fetch('/api/build-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (data.htmlCode) setHtmlCode(data.htmlCode);
    } finally {
      setLoading(false);
    }
  }

  async function handlePublish() {
    if (!htmlCode || publishing) return;
    setPublishing(true);

    try {
      const res = await fetch('/api/publish-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: prompt.slice(0, 40), htmlCode }),
      });
      const data = await res.json();
      if (data.publicUrl) setPublicUrl(data.publicUrl);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-4rem)] gap-4 p-4">
      <div className="w-full lg:w-1/3 flex flex-col gap-4 border border-zinc-800 rounded-2xl p-4 bg-zinc-900/50">
        <h2 className="text-lg font-semibold text-white">App Builder</h2>
        <form onSubmit={handleBuild} className="flex flex-col gap-3">
          <textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your app (e.g., A Pomodoro timer with task list and dark mode)..."
            className="w-full p-3 rounded-xl border border-zinc-700 bg-zinc-950 text-white text-sm"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50"
          >
            {loading ? 'Building App...' : 'Generate App'}
          </button>
        </form>

        {htmlCode && (
          <div className="pt-4 border-t border-zinc-800 space-y-3">
            <button
              onClick={handlePublish}
              disabled={publishing}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
            >
              {publishing ? 'Publishing...' : 'Publish Public Link'}
            </button>

            {publicUrl && (
              <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/30 text-xs space-y-1">
                <p className="text-emerald-400 font-medium">Live Public URL:</p>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-400 underline break-all"
                >
                  {publicUrl}
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 border border-zinc-800 rounded-2xl overflow-hidden bg-white relative">
        {loading && (
          <div className="absolute inset-0 bg-zinc-950/80 flex flex-col items-center justify-center text-white z-10">
            <div className="w-9 h-9 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm">Coding your app...</p>
          </div>
        )}

        {htmlCode ? (
          <iframe
            srcDoc={htmlCode}
            title="Live App Preview"
            sandbox="allow-scripts allow-forms"
            className="w-full h-full border-0"
          />
        ) : (
          <div className="w-full h-full bg-zinc-950 flex items-center justify-center text-zinc-500 text-sm">
            Your generated app preview will appear here
          </div>
        )}
      </div>
    </div>
  );
}
