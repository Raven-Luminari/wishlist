export type PriorityLevel = 1 | 2 | 3;

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  spoilerShield: boolean;
  wishlistPrivate: boolean;
  isAdmin: boolean;
  itemCount: number;
  availableCount: number;
  claimedCount: number;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  spoilerShield: boolean;
  wishlistPrivate: boolean;
  isAdmin: boolean;
  createdAt: string;
}

export interface AdminUserSummary extends PublicUser {
  claimsMadeCount: number;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  sortOrder: number;
}

export interface WishlistItem {
  id: string;
  userId: string;
  categoryId: string | null;
  categoryName: string;
  title: string;
  description: string;
  priceCents: number | null;
  currency: string;
  storeName: string;
  storeUrl: string;
  imageUrl: string;
  priority: PriorityLevel;
  isClaimed: boolean;
  claimedByName: string | null;
  claimedByMe: boolean;
  claimNote: string | null;
  claimedAt: string | null;
  purchased: boolean;
  wrapped: boolean;
  claimHiddenBySpoilerShield?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WishlistResponse {
  owner: PublicUser;
  isOwner: boolean;
  spoilerShieldActive: boolean;
  categories: Category[];
  items: WishlistItem[];
}

export interface ShoppingClaimItem {
  id: string;
  title: string;
  description: string;
  priceCents: number | null;
  currency: string;
  storeName: string;
  storeUrl: string;
  imageUrl: string;
  priority: PriorityLevel;
  categoryName: string;
  recipientUsername: string;
  recipientDisplayName: string;
  claimNote: string;
  claimedAt: string;
  purchased: boolean;
  wrapped: boolean;
}
