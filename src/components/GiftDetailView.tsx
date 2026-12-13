import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Gift,
  Pencil,
  ShoppingCart,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { PublicUser, WishlistItem } from '../types';
import {
  formatPrice,
  hasGuestClaimToken,
  isSafeHttpUrl,
  isSafeImageSrc,
  priorityLabel,
} from '../lib/api';

interface GiftDetailViewProps {
  item: WishlistItem;
  owner: PublicUser;
  isOwner: boolean;
  isAdmin?: boolean;
  spoilerShieldActive: boolean;
  busy?: boolean;
  onBack: () => void;
  onClaim: (item: WishlistItem) => void;
  onUnclaim: (item: WishlistItem) => void;
  onEdit: (item: WishlistItem) => void;
  onDelete: (item: WishlistItem) => void;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function formatAddedDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function GiftDetailView({
  item,
  owner,
  isOwner,
  isAdmin = false,
  spoilerShieldActive,
  busy = false,
  onBack,
  onClaim,
  onUnclaim,
  onEdit,
  onDelete,
}: GiftDetailViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showImage = Boolean(item.imageUrl && isSafeImageSrc(item.imageUrl) && !imgFailed);
  const safeStoreUrl = isSafeHttpUrl(item.storeUrl) ? item.storeUrl : '';
  const storeHostname = safeStoreUrl ? getHostname(safeStoreUrl) : '';
  const addedDate = formatAddedDate(item.createdAt);

  const canGuestUnclaim = !isOwner && item.isClaimed && hasGuestClaimToken(item.id);
  const canUnclaim =
    item.claimedByMe ||
    canGuestUnclaim ||
    (isOwner && item.isClaimed && !spoilerShieldActive) ||
    (isAdmin && item.isClaimed && !spoilerShieldActive);

  return (
    <section className="space-y-6">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#A3B0BC] hover:text-[#F3F5F7] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Back to {isOwner ? 'Your Wishlist' : `${owner.displayName}'s Wishlist`}</span>
        </button>

        {addedDate && (
          <span className="text-xs text-[#647382] font-mono tabular-nums whitespace-nowrap">
            Added {addedDate}
          </span>
        )}
      </div>

      {/* Two-Column Product Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Product Image / Warm Editorial Plate */}
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#161B1F] border border-[#273038]">
            {showImage ? (
              <img
                src={item.imageUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={`w-full h-full object-cover ${
                  item.isClaimed && !isOwner ? 'opacity-65 grayscale-[25%]' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex flex-col justify-between p-8 bg-gradient-to-br from-[#1C2329] via-[#171D22] to-[#12161A]">
                <div className="flex items-center justify-between text-[#8896A4]">
                  <span className="text-xs font-medium tracking-wide">{item.categoryName}</span>
                  <Gift className="w-5 h-5 text-[#5D6B78]" strokeWidth={1.6} />
                </div>
                <div className="space-y-2">
                  <p
                    className="text-2xl sm:text-3xl leading-snug text-[#ECEFF2]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {item.title}
                  </p>
                  {item.storeName && (
                    <p className="text-sm text-[#8896A4]">From {item.storeName}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Contiguous Details & Action Module */}
        <div className="lg:col-span-6 bg-[#161B1F] border border-[#273038] rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Quiet Unboxed Metadata */}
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
            <span aria-hidden="true" className="text-[#414F5C]">
              ·
            </span>
            <span>For {owner.displayName}</span>
          </div>

          {/* Title & Price */}
          <div className="space-y-3">
            <h1
              className="text-2xl sm:text-3xl font-semibold leading-tight text-[#F3F5F7] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {item.title}
            </h1>
            <div className="font-mono tabular-nums text-2xl font-semibold text-[#E5AE5D]">
              {formatPrice(item.priceCents, item.currency)}
            </div>
          </div>

          {/* Full Description / Notes */}
          <div className="pt-5 border-t border-[#242D35] space-y-2">
            <h2 className="text-xs font-medium text-[#8896A4]">Notes &amp; Details</h2>
            {item.description ? (
              <p className="text-[15px] leading-relaxed text-[#C3CDD6] whitespace-pre-line">
                {item.description}
              </p>
            ) : (
              <p className="text-sm text-[#647382]">No extra sizing, colour, or gift notes added.</p>
            )}
          </div>

          {/* Store / Website Details */}
          {(item.storeName || safeStoreUrl) && (
            <div className="pt-5 border-t border-[#242D35] flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-0.5">
                <span className="block text-xs text-[#8896A4]">Store / Website</span>
                <span className="block text-sm font-medium text-[#F3F5F7] truncate">
                  {item.storeName || storeHostname}
                </span>
                {storeHostname && item.storeName && (
                  <span className="block text-xs font-mono text-[#647382] truncate">
                    {storeHostname}
                  </span>
                )}
              </div>

              {safeStoreUrl && (
                <a
                  href={safeStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5AE5D] hover:underline whitespace-nowrap shrink-0"
                >
                  Open link
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {/* Claim Status */}
          {!isOwner && item.isClaimed && (
            <div className="pt-5 border-t border-[#242D35] flex items-start gap-2.5 text-sm text-[#C3CDD6]">
              <Check className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium text-[#F3F5F7]">
                  {item.claimedByMe || canGuestUnclaim
                    ? 'Claimed by you — reserved so nobody buys a duplicate'
                    : `Claimed by ${item.claimedByName ?? 'a friend'}`}
                </p>
                {item.claimedByMe && item.claimNote && (
                  <p className="text-xs text-[#8896A4]">Your note: {item.claimNote}</p>
                )}
              </div>
            </div>
          )}

          {isOwner && !spoilerShieldActive && item.isClaimed && (
            <div className="pt-5 border-t border-[#242D35] flex items-center gap-2 text-sm font-medium text-[#6EE7B7]">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Claimed by {item.claimedByName ?? 'someone'}</span>
            </div>
          )}

          {/* Primary Actions */}
          <div className="pt-5 border-t border-[#242D35] flex flex-wrap items-center gap-3">
            {safeStoreUrl && (
              <a
                href={safeStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  isOwner || item.isClaimed
                    ? 'text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59]'
                    : 'text-[#F3F5F7] bg-[#1E252B] hover:bg-[#273038] border border-[#2D3842]'
                }`}
              >
                <ShoppingCart className="w-4 h-4 text-current shrink-0" aria-hidden="true" />
                <span>{item.storeName ? `Buy at ${item.storeName}` : 'Go to Product'}</span>
              </a>
            )}

            {!isOwner &&
              (item.isClaimed ? (
                canUnclaim ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUnclaim(item)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#E2E8EE] border border-[#34404A] bg-[#0E1113] hover:bg-[#1E252B] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Undo2 className="w-4 h-4" aria-hidden="true" />
                    {item.claimedByMe || canGuestUnclaim ? 'Unclaim Gift' : 'Clear Claim'}
                  </button>
                ) : (
                  <span className="text-sm font-medium text-[#8896A4] whitespace-nowrap">
                    Already reserved
                  </span>
                )
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onClaim(item)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  Claim Gift
                </button>
              ))}

            {isOwner && canUnclaim && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onUnclaim(item)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#A3B0BC] hover:text-[#F3F5F7] hover:bg-[#1E252B] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Undo2 className="w-4 h-4" aria-hidden="true" />
                Clear Claim
              </button>
            )}

            {(isOwner || isAdmin) && (
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E2E8EE] bg-[#1E252B] hover:bg-[#273038] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#2B1418] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
