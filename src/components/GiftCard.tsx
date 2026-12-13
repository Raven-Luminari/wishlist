import { useState } from 'react';
import { Check, Gift, Pencil, ShoppingCart, Star, Trash2, Undo2 } from 'lucide-react';
import type { WishlistItem } from '../types';
import {
  formatPrice,
  hasGuestClaimToken,
  isSafeHttpUrl,
  isSafeImageSrc,
  priorityLabel,
} from '../lib/api';

interface GiftCardProps {
  item: WishlistItem;
  isOwner: boolean;
  isAdmin?: boolean;
  spoilerShieldActive: boolean;
  onOpenDetails: (item: WishlistItem) => void;
  onClaim: (item: WishlistItem) => void;
  onUnclaim: (item: WishlistItem) => void;
  onEdit: (item: WishlistItem) => void;
  onDelete: (item: WishlistItem) => void;
  busy?: boolean;
}

export function GiftCard({
  item,
  isOwner,
  isAdmin = false,
  spoilerShieldActive,
  onOpenDetails,
  onClaim,
  onUnclaim,
  onEdit,
  onDelete,
  busy = false,
}: GiftCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.imageUrl && isSafeImageSrc(item.imageUrl) && !imgFailed);
  const canGuestUnclaim = !isOwner && item.isClaimed && hasGuestClaimToken(item.id);
  const canUnclaim =
    item.claimedByMe ||
    canGuestUnclaim ||
    (isOwner && item.isClaimed && !spoilerShieldActive) ||
    (isAdmin && item.isClaimed && !spoilerShieldActive);
  const safeStoreUrl = isSafeHttpUrl(item.storeUrl) ? item.storeUrl : '';

  return (
    <article
      className={`group flex flex-col bg-[#161B1F] border border-[#273038] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#34404A] ${
        item.isClaimed && !isOwner ? 'bg-[#13171B]' : ''
      }`}
    >
      {/* Clickable 4:3 Visual Frame — Opens Details Page */}
      <button
        type="button"
        onClick={() => onOpenDetails(item)}
        aria-label={`View details for ${item.title}`}
        className="relative block aspect-[4/3] w-full bg-[#1C2329] overflow-hidden border-b border-[#242D35] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D99B43]"
      >
        {showImage ? (
          <img
            src={item.imageUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
              item.isClaimed && !isOwner ? 'opacity-50 grayscale-[35%]' : ''
            }`}
          />
        ) : (
          <div
            className={`w-full h-full flex flex-col justify-between p-6 bg-gradient-to-br from-[#1C2329] via-[#171D22] to-[#12161A] ${
              item.isClaimed && !isOwner ? 'opacity-55' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[#8896A4]">
              <span className="text-xs font-medium tracking-wide">{item.categoryName}</span>
              <Gift className="w-4 h-4 text-[#5D6B78]" strokeWidth={1.6} />
            </div>
            <div className="space-y-1.5">
              <p
                className="text-xl leading-snug text-[#ECEFF2] line-clamp-2 group-hover:text-[#E5AE5D] transition-colors"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {item.title}
              </p>
              {item.storeName && (
                <p className="text-xs text-[#8896A4]">From {item.storeName}</p>
              )}
            </div>
          </div>
        )}
      </button>

      {/* Card Body — Strict Field Order & Zero-Pill Metadata */}
      <div className="flex flex-1 flex-col p-5 gap-3">
        {/* Clickable Content Region (Metadata, Title, Description, Claim Status) — Opens Details Page */}
        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          className="flex flex-1 flex-col items-start text-left gap-3 w-full cursor-pointer group/details rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D99B43]"
        >
          {/* Line 1: Quiet Unboxed Metadata */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#8896A4]">
            <span className="font-medium text-[#C3CDD6]">{item.categoryName}</span>
            <span aria-hidden="true" className="text-[#414F5C]">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                item.priority === 3
                  ? 'text-[#F28B82]'
                  : item.priority === 2
                    ? 'text-[#E5AE5D]'
                    : 'text-[#8896A4]'
              }`}
            >
              {item.priority === 3 && <Star className="w-3 h-3 fill-current" aria-hidden="true" />}
              {priorityLabel(item.priority)}
            </span>
            {item.storeName && (
              <>
                <span aria-hidden="true" className="text-[#414F5C]">
                  ·
                </span>
                <span className="truncate max-w-[140px] text-[#C3CDD6]">{item.storeName}</span>
              </>
            )}
          </div>

          {/* Line 2: Primary Title */}
          <h3 className="text-base font-semibold leading-snug text-[#F3F5F7] group-hover/details:text-[#E5AE5D] transition-colors">
            {item.title}
          </h3>

          {/* Line 3: Description / Sizing Notes */}
          {item.description ? (
            <p className="text-sm leading-relaxed text-[#A3B0BC] line-clamp-3">
              {item.description}
            </p>
          ) : (
            <p className="text-sm text-[#647382]">No extra notes added.</p>
          )}

          {/* Claim Status Line (Non-Pill, Explicit Text + Icon for Accessibility) */}
          {!isOwner && item.isClaimed && (
            <div className="pt-1 text-xs font-medium text-[#A3B0BC] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0" aria-hidden="true" />
              <span>
                {item.claimedByMe || canGuestUnclaim
                  ? 'Claimed by you — reserved so nobody buys a duplicate'
                  : `Claimed by ${item.claimedByName ?? 'a friend'}`}
              </span>
            </div>
          )}

          {isOwner && !spoilerShieldActive && item.isClaimed && (
            <div className="pt-1 text-xs font-medium text-[#6EE7B7] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Claimed by {item.claimedByName ?? 'someone'}</span>
            </div>
          )}
        </button>

        {/* Footer Baseline: Price + Direct Cart Link + Action */}
        <div className="mt-auto pt-4 border-t border-[#222A31] flex items-center justify-between gap-2.5">
          <div className="font-mono tabular-nums text-[15px] font-medium text-[#F3F5F7] whitespace-nowrap">
            {formatPrice(item.priceCents, item.currency)}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {safeStoreUrl && (
              <a
                href={safeStoreUrl}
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

            {isOwner ? (
              <>
                {canUnclaim && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUnclaim(item)}
                    className="px-2.5 py-2 text-xs font-medium text-[#A3B0BC] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    title="Clear claim"
                  >
                    Clear claim
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8EE] bg-[#1E252B] hover:bg-[#273038] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.title}`}
                  className="inline-flex items-center justify-center p-2 text-[#8896A4] hover:text-[#FCA5A5] hover:bg-[#2B1418] rounded-lg transition-colors shrink-0 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      title="Admin edit item"
                      className="inline-flex items-center justify-center p-2 text-[#8896A4] hover:text-[#F3F5F7] hover:bg-[#1E252B] rounded-lg transition-colors shrink-0 disabled:opacity-50"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDelete(item)}
                      aria-label={`Delete ${item.title}`}
                      title="Admin delete item"
                      className="inline-flex items-center justify-center p-2 text-[#8896A4] hover:text-[#FCA5A5] hover:bg-[#2B1418] rounded-lg transition-colors shrink-0 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}

                {item.isClaimed ? (
                  canUnclaim ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUnclaim(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8EE] border border-[#34404A] bg-[#161B1F] hover:bg-[#1E252B] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {item.claimedByMe || canGuestUnclaim ? 'Unclaim' : 'Clear claim'}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#8896A4] whitespace-nowrap shrink-0">
                      Reserved
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onClaim(item)}
                    className="px-4 py-2 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    Claim Gift
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
