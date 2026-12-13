import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5AE5D] bg-[#1C2329] hover:bg-[#252E36] border border-[#2D3842] rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5AE5D] bg-[#1C2329] hover:bg-[#252E36] border border-[#2D3842] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm bg-[#161B1F] border border-[#273038] rounded-2xl shadow-2xl p-6 space-y-4 text-left">
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="ios-install-title"
                  className="text-lg font-semibold text-[#F3F5F7]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Save Wishlist as an App
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close dialog"
                  className="p-1.5 text-[#8896A4] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[#C3CDD6] leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <span className="font-semibold text-[#F3F5F7]">Share</span> icon in your
                  Safari toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <span className="font-semibold text-[#F3F5F7]">Add to Home Screen</span>.
                </li>
                <li>
                  Tap <span className="font-semibold text-[#F3F5F7]">Add</span> to place Wishlist
                  with its icon on your home screen.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full px-4 py-2 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
