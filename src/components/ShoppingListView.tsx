import { useState } from 'react';
import { Check, ExternalLink, Package, ShoppingBag, Undo2 } from 'lucide-react';
import type { AuthUser, ShoppingClaimItem } from '../types';
import { api, formatPrice, isSafeHttpUrl, priorityLabel } from '../lib/api';

interface ShoppingListViewProps {
  currentUser: AuthUser | null;
  claims: ShoppingClaimItem[];
  loading: boolean;
  onRefresh: () => void;
  onOpenAuth: () => void;
  onViewRecipient: (username: string) => void;
}

export function ShoppingListView({
  currentUser,
  claims,
  loading,
  onRefresh,
  onOpenAuth,
  onViewRecipient,
}: ShoppingListViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (!currentUser) {
    return (
      <section className="max-w-2xl mx-auto py-16 text-center space-y-5">
        <h2
          className="text-3xl font-semibold text-[#111827]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Keep track of every gift you&apos;ve claimed
        </h2>
        <p className="text-sm text-[#525C6A] leading-relaxed max-w-md mx-auto">
          Sign in with your PIN to see a private shopping checklist of all the gifts you have
          reserved across friends and family, track what is purchased and wrapped, and tally your
          total holiday budget.
        </p>
        <div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap"
          >
            Sign In or Create Account
          </button>
        </div>
      </section>
    );
  }

  const totalCents = claims.reduce((sum, item) => sum + (item.priceCents ?? 0), 0);
  const purchasedCount = claims.filter((c) => c.purchased).length;
  const wrappedCount = claims.filter((c) => c.wrapped).length;

  const toggleFlag = async (item: ShoppingClaimItem, field: 'purchased' | 'wrapped') => {
    setError('');
    setBusyId(item.id);
    try {
      await api.updateClaim(item.id, { [field]: !item[field] });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update checklist.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnclaim = async (item: ShoppingClaimItem) => {
    setError('');
    setBusyId(item.id);
    try {
      await api.unclaimItem(item.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not release claim.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div className="space-y-1">
          <h2
            className="text-3xl font-semibold text-[#111827]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Your Shopping List
          </h2>
          <p className="text-sm text-[#525C6A]">
            Private to you — check off gifts as you purchase and wrap them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="block text-xs text-[#64748B]">Claimed</span>
            <span className="font-mono tabular-nums font-medium text-[#111827]">{claims.length}</span>
          </div>
          <div>
            <span className="block text-xs text-[#64748B]">Purchased</span>
            <span className="font-mono tabular-nums font-medium text-[#111827]">
              {purchasedCount}/{claims.length}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#64748B]">Wrapped</span>
            <span className="font-mono tabular-nums font-medium text-[#111827]">
              {wrappedCount}/{claims.length}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#64748B]">Estimated Total</span>
            <span className="font-mono tabular-nums font-semibold text-[#14533C]">
              {formatPrice(totalCents)}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading your claimed gifts...</div>
      ) : claims.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#E4E7EC] rounded-xl space-y-2">
          <ShoppingBag className="w-7 h-7 text-[#94A3B8] mx-auto" strokeWidth={1.5} />
          <p className="text-base font-medium text-[#111827]">No gifts claimed yet</p>
          <p className="text-sm text-[#64748B] max-w-sm mx-auto">
            Browse friends and family wishlists and click &ldquo;Claim Gift&rdquo; on anything you
            plan to buy.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#EEF1F4]">
          {claims.map((item) => {
            const safeUrl = isSafeHttpUrl(item.storeUrl) ? item.storeUrl : '';
            const busy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#525C6A]">
                    <button
                      type="button"
                      onClick={() => onViewRecipient(item.recipientUsername)}
                      className="font-semibold text-[#14533C] hover:underline"
                    >
                      For {item.recipientDisplayName}
                    </button>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span>{item.categoryName}</span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span>{priorityLabel(item.priority)}</span>
                    {item.storeName && (
                      <>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#374151] hover:text-[#14533C] underline underline-offset-2"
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

                  <h3
                    className={`text-base font-semibold text-[#111827] ${
                      item.purchased && item.wrapped ? 'line-through text-[#64748B]' : ''
                    }`}
                  >
                    {item.title}
                  </h3>

                  {item.claimNote && (
                    <p className="text-xs text-[#525C6A]">Note: {item.claimNote}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-medium text-[#111827] mr-2">
                    {formatPrice(item.priceCents, item.currency)}
                  </span>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFlag(item, 'purchased')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      item.purchased
                        ? 'bg-[#14533C] text-white border-[#14533C]'
                        : 'bg-white text-[#374151] border-[#D8DEE6] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Purchased
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFlag(item, 'wrapped')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      item.wrapped
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-[#374151] border-[#D8DEE6] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" aria-hidden="true" />
                    Wrapped
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUnclaim(item)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#64748B] hover:text-[#9F1D35] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Release
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
