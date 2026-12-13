import { useState } from 'react';
import { Check, ExternalLink, Package, ShoppingBag, ShoppingCart, Undo2 } from 'lucide-react';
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
          className="text-3xl font-semibold text-[#F3F5F7]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Keep track of every gift you&apos;ve claimed
        </h2>
        <p className="text-sm text-[#A3B0BC] leading-relaxed max-w-md mx-auto">
          Sign in with your PIN to see a private checklist of all the gifts you have reserved
          across friends and family, tick off what is bought and wrapped, and see your total spend.
        </p>
        <div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 text-sm font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap"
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#242D35]">
        <div className="space-y-1">
          <h2
            className="text-3xl font-semibold text-[#F3F5F7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Your Shopping List
          </h2>
          <p className="text-sm text-[#A3B0BC]">
            Private to you — tick off gifts as you buy and wrap them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="block text-xs text-[#8896A4]">Claimed</span>
            <span className="font-mono tabular-nums font-medium text-[#F3F5F7]">{claims.length}</span>
          </div>
          <div>
            <span className="block text-xs text-[#8896A4]">Purchased</span>
            <span className="font-mono tabular-nums font-medium text-[#F3F5F7]">
              {purchasedCount}/{claims.length}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#8896A4]">Wrapped</span>
            <span className="font-mono tabular-nums font-medium text-[#F3F5F7]">
              {wrappedCount}/{claims.length}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#8896A4]">Estimated Total</span>
            <span className="font-mono tabular-nums font-semibold text-[#E5AE5D]">
              {formatPrice(totalCents)}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#8896A4]">Loading your claimed gifts...</div>
      ) : claims.length === 0 ? (
        <div className="py-16 text-center bg-[#161B1F] border border-[#273038] rounded-xl space-y-2">
          <ShoppingBag className="w-7 h-7 text-[#647382] mx-auto" strokeWidth={1.5} />
          <p className="text-base font-medium text-[#F3F5F7]">No gifts claimed yet</p>
          <p className="text-sm text-[#8896A4] max-w-sm mx-auto">
            Browse friends and family wishlists and click &ldquo;Claim Gift&rdquo; on anything you
            plan to buy.
          </p>
        </div>
      ) : (
        <div className="bg-[#161B1F] border border-[#273038] rounded-xl divide-y divide-[#242D35]">
          {claims.map((item) => {
            const safeUrl = isSafeHttpUrl(item.storeUrl) ? item.storeUrl : '';
            const busy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#8896A4]">
                    <button
                      type="button"
                      onClick={() => onViewRecipient(item.recipientUsername)}
                      className="font-semibold text-[#E5AE5D] hover:underline"
                    >
                      For {item.recipientDisplayName}
                    </button>
                    <span aria-hidden="true" className="text-[#414F5C]">
                      ·
                    </span>
                    <span>{item.categoryName}</span>
                    <span aria-hidden="true" className="text-[#414F5C]">
                      ·
                    </span>
                    <span>{priorityLabel(item.priority)}</span>
                    {item.storeName && (
                      <>
                        <span aria-hidden="true" className="text-[#414F5C]">
                          ·
                        </span>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#C3CDD6] hover:text-[#E5AE5D] underline underline-offset-2"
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
                    className={`text-base font-semibold text-[#F3F5F7] ${
                      item.purchased && item.wrapped ? 'line-through text-[#8896A4]' : ''
                    }`}
                  >
                    {item.title}
                  </h3>

                  {item.claimNote && (
                    <p className="text-xs text-[#A3B0BC]">Note: {item.claimNote}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-medium text-[#F3F5F7] mr-1">
                    {formatPrice(item.priceCents, item.currency)}
                  </span>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={
                        item.storeName
                          ? `Go to product at ${item.storeName}`
                          : `Go to product page for ${item.title}`
                      }
                      title={item.storeName ? `Go to ${item.storeName}` : 'Go to product URL'}
                      className="inline-flex items-center justify-center p-2 text-[#E5AE5D] bg-[#1C2329] hover:bg-[#273038] border border-[#2D3842] rounded-lg transition-colors shrink-0"
                    >
                      <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFlag(item, 'purchased')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      item.purchased
                        ? 'bg-[#1F4A3A] text-[#A7F3D0] border-[#2C6B53]'
                        : 'bg-[#0E1113] text-[#C3CDD6] border-[#2D3842] hover:bg-[#1E252B]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Purchased
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFlag(item, 'wrapped')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      item.wrapped
                        ? 'bg-[#D99B43] text-[#0E1113] border-[#D99B43]'
                        : 'bg-[#0E1113] text-[#C3CDD6] border-[#2D3842] hover:bg-[#1E252B]'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" aria-hidden="true" />
                    Wrapped
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUnclaim(item)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#8896A4] hover:text-[#FCA5A5] hover:bg-[#2B1418] rounded-lg transition-colors whitespace-nowrap"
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
