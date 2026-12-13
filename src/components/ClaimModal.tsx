import { useState, type FormEvent } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { AuthUser, WishlistItem } from '../types';
import { api, formatPrice, isSafeHttpUrl } from '../lib/api';

interface ClaimModalProps {
  item: WishlistItem;
  recipientName: string;
  currentUser: AuthUser | null;
  onClose: () => void;
  onClaimed: () => void;
  onOpenAuth: () => void;
}

export function ClaimModal({
  item,
  recipientName,
  currentUser,
  onClose,
  onClaimed,
  onOpenAuth,
}: ClaimModalProps) {
  const [claimerName, setClaimerName] = useState(currentUser?.displayName ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const safeStoreUrl = isSafeHttpUrl(item.storeUrl) ? item.storeUrl : '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.claimItem(item.id, {
        claimerName: currentUser ? undefined : claimerName,
        note,
      });
      onClaimed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim gift.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
    >
      <div className="w-full max-w-md bg-[#161B1F] border border-[#273038] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#242D35]">
          <h2
            id="claim-modal-title"
            className="text-xl font-semibold text-[#F3F5F7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Reserve this gift
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#8896A4] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg"
            >
              {error}
            </div>
          )}

          <div className="pb-4 border-b border-[#242D35] space-y-1.5">
            <p className="text-xs text-[#8896A4]">For {recipientName}</p>
            <p className="text-base font-semibold text-[#F3F5F7]">{item.title}</p>
            <div className="flex items-center gap-2 text-xs text-[#A3B0BC]">
              <span className="font-mono tabular-nums font-medium text-[#F3F5F7]">
                {formatPrice(item.priceCents, item.currency)}
              </span>
              {item.storeName && (
                <>
                  <span aria-hidden="true" className="text-[#414F5C]">
                    ·
                  </span>
                  {safeStoreUrl ? (
                    <a
                      href={safeStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#E5AE5D] hover:underline"
                    >
                      {item.storeName}
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span>{item.storeName}</span>
                  )}
                </>
              )}
            </div>
          </div>

          {currentUser ? (
            <p className="text-xs text-[#A3B0BC] leading-relaxed">
              Claiming as <span className="font-semibold text-[#F3F5F7]">{currentUser.displayName}</span>.
              Everyone else will see this gift is taken so nobody buys a duplicate. {recipientName}&apos;s
              spoiler shield keeps the surprise hidden.
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="guest-claimer-name" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  Your Name
                </label>
                <input
                  id="guest-claimer-name"
                  type="text"
                  required
                  value={claimerName}
                  onChange={(e) => setClaimerName(e.target.value)}
                  placeholder="e.g. Sarah"
                  maxLength={50}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
                />
              </div>
              <p className="text-xs text-[#8896A4] leading-relaxed">
                Want to keep track of all your claimed gifts in one Shopping List?{' '}
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="font-medium text-[#E5AE5D] hover:underline"
                >
                  Sign in or create an account
                </button>
                .
              </p>
            </div>
          )}

          {currentUser && (
            <div>
              <label htmlFor="claim-private-note" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                Private Shopping Note (only visible to you)
              </label>
              <input
                id="claim-private-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Ordered online, tucked away in the spare room"
                maxLength={200}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
              />
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-[#A3B0BC] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {submitting ? 'Reserving...' : 'Confirm Claim'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
