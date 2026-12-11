import { useState } from 'react';
import { Check, ExternalLink, Gift, Pencil, Star, Trash2, Undo2 } from 'lucide-react';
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
      className={`group flex flex-col bg-white border border-[#E4E7EC] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
        item.isClaimed && !isOwner ? 'bg-[#FBFCFD]' : ''
      }`}
    >
      {/* 4:3 Visual Frame — Photo or Refined Editorial Category Plate */}
      <div className="relative aspect-[4/3] w-full bg-[#F1F3F5] overflow-hidden border-b border-[#ECEFF2]">
        {showImage ? (
          <img
            src={item.imageUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
              item.isClaimed && !isOwner ? 'opacity-65 grayscale-[25%]' : ''
            }`}
          />
        ) : (
          <div
            className={`w-full h-full flex flex-col justify-between p-6 bg-gradient-to-br from-[#F4F6F8] via-[#EEF1F4] to-[#E6EAEF] ${
              item.isClaimed && !isOwner ? 'opacity-65' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[#525C6A]">
              <span className="text-xs font-medium tracking-wide">{item.categoryName}</span>
              <Gift className="w-4 h-4 text-[#8C96A5]" strokeWidth={1.6} />
            </div>
            <div className="space-y-1.5">
              <p
                className="text-xl leading-snug text-[#1F2937] line-clamp-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {item.title}
              </p>
              {item.storeName && (
                <p className="text-xs text-[#64748B]">Available at {item.storeName}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Card Body — Strict Field Order & Zero-Pill Metadata */}
      <div className="flex flex-1 flex-col p-5 gap-3">
        {/* Line 1: Quiet Unboxed Metadata */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#525C6A]">
          <span className="font-medium text-[#374151]">{item.categoryName}</span>
          <span aria-hidden="true" className="text-[#CBD5E1]">
            ·
          </span>
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              item.priority === 3
                ? 'text-[#9F1D35]'
                : item.priority === 2
                  ? 'text-[#14533C]'
                  : 'text-[#64748B]'
            }`}
          >
            {item.priority === 3 && <Star className="w-3 h-3 fill-current" aria-hidden="true" />}
            {priorityLabel(item.priority)}
          </span>
          {item.storeName && (
            <>
              <span aria-hidden="true" className="text-[#CBD5E1]">
                ·
              </span>
              {safeStoreUrl ? (
                <a
                  href={safeStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#374151] hover:text-[#14533C] underline underline-offset-2 decoration-[#CBD5E1] hover:decoration-[#14533C]"
                >
                  <span className="truncate max-w-[140px]">{item.storeName}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <span className="truncate max-w-[140px]">{item.storeName}</span>
              )}
            </>
          )}
        </div>

        {/* Line 2: Primary Title */}
        <h3 className="text-base font-semibold leading-snug text-[#111827]">{item.title}</h3>

        {/* Line 3: Description / Sizing Notes */}
        {item.description ? (
          <p className="text-sm leading-relaxed text-[#525C6A] line-clamp-3">{item.description}</p>
        ) : (
          <p className="text-sm text-[#94A3B8]">No additional notes provided.</p>
        )}

        {/* Claim Status Line (Non-Pill, Explicit Text + Icon for Accessibility) */}
        {!isOwner && item.isClaimed && (
          <div className="pt-1 text-xs font-medium text-[#525C6A] flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#14533C] shrink-0" aria-hidden="true" />
            <span>
              {item.claimedByMe || canGuestUnclaim
                ? 'Claimed by you — reserved so no duplicates are bought'
                : `Claimed by ${item.claimedByName ?? 'a friend'}`}
            </span>
          </div>
        )}

        {isOwner && !spoilerShieldActive && item.isClaimed && (
          <div className="pt-1 text-xs font-medium text-[#14533C] flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Claimed by {item.claimedByName ?? 'someone'}</span>
          </div>
        )}

        {/* Footer Baseline: Price + Action */}
        <div className="mt-auto pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
          <div className="font-mono tabular-nums text-[15px] font-medium text-[#111827]">
            {formatPrice(item.priceCents, item.currency)}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner ? (
              <>
                {canUnclaim && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUnclaim(item)}
                    className="px-2.5 py-2 text-xs font-medium text-[#525C6A] hover:text-[#111827] rounded-lg hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    title="Clear claim"
                  >
                    Clear claim
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] bg-[#F4F6F8] hover:bg-[#E8ECEF] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.title}`}
                  className="inline-flex items-center justify-center p-2 text-[#64748B] hover:text-[#9F1D35] hover:bg-[#FEF2F2] rounded-lg transition-colors shrink-0 disabled:opacity-50"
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
                      className="inline-flex items-center justify-center p-2 text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] rounded-lg transition-colors shrink-0 disabled:opacity-50"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDelete(item)}
                      aria-label={`Delete ${item.title}`}
                      title="Admin delete item"
                      className="inline-flex items-center justify-center p-2 text-[#64748B] hover:text-[#9F1D35] hover:bg-[#FEF2F2] rounded-lg transition-colors shrink-0 disabled:opacity-50"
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] border border-[#D8DEE6] bg-white hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {item.claimedByMe || canGuestUnclaim ? 'Unclaim' : 'Clear claim'}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#64748B] whitespace-nowrap shrink-0">
                      Reserved
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onClaim(item)}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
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
