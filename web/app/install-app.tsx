'use client';

import { useEffect, useState } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'android' | 'desktop' | 'ios';

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  return 'desktop';
}

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  android: {
    title: 'Android: Chrome',
    steps: [
      'Open MarketLens in Chrome.',
      'Tap the three-dot menu at the top right.',
      'Choose Install app or Add to Home screen.',
      'Confirm. The MarketLens icon appears on your home screen.',
    ],
  },
  desktop: {
    title: 'Desktop: Chrome or Edge',
    steps: [
      'Open MarketLens in Chrome or Edge.',
      'Click the install icon in the address bar, or open the browser menu.',
      'Choose Install MarketLens / Install this site as an app.',
      'Confirm. It opens in its own window.',
    ],
  },
  ios: {
    title: 'iPhone / iPad: Safari',
    steps: [
      'Open MarketLens in Safari. On iOS, Chrome cannot install apps.',
      'Tap the Share button.',
      'Scroll and choose Add to Home Screen.',
      'Tap Add.',
    ],
  },
};

/**
 * The install affordance.
 *
 * Chrome fires beforeinstallprompt; we hold it so the button can trigger the
 * native prompt. Where the prompt is unavailable (iOS, or already dismissed) the
 * button opens written instructions instead of doing nothing.
 */
export function InstallApp() {
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  const [platform, setPlatform] = useState<Platform>('desktop');

  useEffect(() => {
    setPlatform(detectPlatform());
    setInstalled(window.matchMedia('(display-mode: standalone)').matches);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  async function install(): Promise<void> {
    if (!deferred) {
      setHelp(true);
      return;
    }
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setDeferred(null);
  }

  const guide = STEPS[platform];

  return (
    <>
      <button
        type="button"
        onClick={install}
        className="hidden rounded-full border border-brand-ink/30 bg-brand px-4 py-2.5 text-xs font-semibold text-on-brand shadow-lg transition hover:bg-brand-hover sm:inline-flex"
      >
        Install App
      </button>

      {help ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Install MarketLens"
          onClick={() => setHelp(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-line bg-card p-6 text-ink shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Install MarketLens</h2>
            <p className="mt-1 text-sm text-ink/60">
              Keep the app on your home screen and open it without a browser bar.
            </p>

            <div className="mt-4 rounded-lg border border-line bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/60">{guide.title}</p>
              <ol className="mt-2 ml-5 list-decimal space-y-1.5 text-sm">
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-ink/70">Other platforms</summary>
              <div className="mt-2 space-y-3">
                {(Object.keys(STEPS) as Platform[])
                  .filter((key) => key !== platform)
                  .map((key) => (
                    <div key={key}>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink/60">{STEPS[key].title}</p>
                      <ol className="mt-1 ml-5 list-decimal space-y-1 text-sm">
                        {STEPS[key].steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
              </div>
            </details>

            <p className="mt-4 text-xs text-ink/45">
              Installation needs a secure connection (HTTPS), or localhost while developing.
            </p>

            <button
              type="button"
              onClick={() => setHelp(false)}
              className="mt-4 w-full rounded-lg bg-brand px-3 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
