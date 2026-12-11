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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#EEF1F4]">
          <h2
            id="claim-modal-title"
            className="text-xl font-semibold text-[#111827]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Reserve this gift
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg"
            >
              {error}
            </div>
          )}

          <div className="pb-4 border-b border-[#F1F5F9] space-y-1.5">
            <p className="text-xs text-[#64748B]">For {recipientName}</p>
            <p className="text-base font-semibold text-[#111827]">{item.title}</p>
            <div className="flex items-center gap-2 text-xs text-[#525C6A]">
              <span className="font-mono tabular-nums font-medium text-[#111827]">
                {formatPrice(item.priceCents, item.currency)}
              </span>
              {item.storeName && (
                <>
                  <span aria-hidden="true">·</span>
                  {safeStoreUrl ? (
                    <a
                      href={safeStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#14533C] hover:underline"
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
            <p className="text-xs text-[#525C6A] leading-relaxed">
              Claiming as <span className="font-semibold text-[#111827]">{currentUser.displayName}</span>.
              Other shoppers will see this gift is taken so nobody buys duplicates. {recipientName}&apos;s
              spoiler shield keeps their surprise hidden.
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="guest-claimer-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Your Name
                </label>
                <input
                  id="guest-claimer-name"
                  type="text"
                  required
                  value={claimerName}
                  onChange={(e) => setClaimerName(e.target.value)}
                  placeholder="e.g. Aunt Sarah"
                  maxLength={50}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C]"
                />
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Want to track all your claimed gifts in one Shopping List?{' '}
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="font-medium text-[#14533C] hover:underline"
                >
                  Sign in or create an account
                </button>
                .
              </p>
            </div>
          )}

          {currentUser && (
            <div>
              <label htmlFor="claim-private-note" className="block text-xs font-medium text-[#374151] mb-1.5">
                Private Shopping Note (only visible to you)
              </label>
              <input
                id="claim-private-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Ordered Dec 10, hiding in hall closet"
                maxLength={200}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C]"
              />
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-[#525C6A] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {submitting ? 'Reserving...' : 'Confirm Claim'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
