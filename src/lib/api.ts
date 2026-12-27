import type {
  AdminUserSummary,
  AuthUser,
  Category,
  PriorityLevel,
  PublicUser,
  ShoppingClaimItem,
  WishlistResponse,
} from '../types';

// Bearer session token and guest unclaim tokens stay strictly in JS memory.
let authToken: string | null = null;
const guestClaimTokens = new Map<string, string>();

export function setSessionToken(token: string | null): void {
  authToken = token;
}

export function hasGuestClaimToken(itemId: string): boolean {
  return guestClaimTokens.has(itemId);
}

export function setGuestClaimToken(itemId: string, token: string): void {
  guestClaimTokens.set(itemId, token);
}

export function clearGuestClaimToken(itemId: string): void {
  guestClaimTokens.delete(itemId);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  extraHeaders: Record<string, string> = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Request failed.');
  }
  return data as T;
}

export function formatPrice(priceCents: number | null, _currency = 'GBP'): string {
  if (priceCents === null || priceCents === undefined) return 'Price varies';
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
      minimumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(priceCents / 100);
  } catch {
    return `£${(priceCents / 100).toFixed(2)}`;
  }
}

export function priorityLabel(priority: PriorityLevel): string {
  if (priority === 3) return 'Top Wish';
  if (priority === 1) return 'Nice to Have';
  return 'Really Want';
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageSrc(url: string): boolean {
  if (!url) return false;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/.test(url)) {
    return true;
  }
  return isSafeHttpUrl(url);
}

export const api = {
  async getSetupStatus(): Promise<{ needsAdminSetup: boolean }> {
    return request('/api/setup/status');
  },

  async setupAdmin(payload: {
    displayName: string;
    username?: string;
    pin: string;
    bio?: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/setup/admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async register(payload: {
    displayName: string;
    username?: string;
    pin: string;
    bio?: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async login(payload: {
    name?: string;
    username?: string;
    pin: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<void> {
    await request('/api/auth/logout', { method: 'POST' });
    setSessionToken(null);
  },

  async updateProfile(payload: {
    displayName?: string;
    bio?: string;
    spoilerShield?: boolean;
    wishlistPrivate?: boolean;
  }): Promise<{ user: AuthUser }> {
    return request('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async changePin(payload: { currentPin: string; newPin: string }): Promise<{ ok: boolean }> {
    return request('/api/auth/pin', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async adminListUsers(): Promise<{ users: AdminUserSummary[] }> {
    return request('/api/admin/users');
  },

  async adminCreateUser(payload: {
    displayName: string;
    username: string;
    pin: string;
    bio: string;
    isAdmin: boolean;
  }): Promise<{ user: AuthUser }> {
    return request('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async adminUpdateUser(
    id: string,
    payload: {
      displayName?: string;
      username?: string;
      bio?: string;
      spoilerShield?: boolean;
      wishlistPrivate?: boolean;
      isAdmin?: boolean;
    }
  ): Promise<{ ok: boolean }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async adminResetPin(id: string, newPin: string): Promise<{ ok: boolean }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}/pin`, {
      method: 'PATCH',
      body: JSON.stringify({ newPin }),
    });
  },

  async adminDeleteUser(id: string): Promise<{ ok: boolean }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async adminGetStorage(): Promise<{ dataDir: string; dbPath: string; sizeBytes: number }> {
    return request('/api/admin/storage');
  },

  async adminDownloadBackup(): Promise<string> {
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetch('/api/admin/backup', { headers });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(typeof data?.error === 'string' ? data.error : 'Could not download backup.');
    }

    const blob = await res.blob();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `wishlist-backup-${dateStamp}.db`;
    const objectUrl = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
    return filename;
  },

  async listUsers(): Promise<{ users: PublicUser[] }> {
    return request('/api/users');
  },

  async getWishlist(username: string, reveal = false): Promise<WishlistResponse> {
    const query = reveal ? '?reveal=true' : '';
    return request(`/api/users/${encodeURIComponent(username)}/wishlist${query}`);
  },

  async createCategory(name: string): Promise<{ category: Category }> {
    return request('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  async renameCategory(id: string, name: string): Promise<{ category: Category }> {
    return request(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
  },

  async deleteCategory(id: string): Promise<{ ok: boolean }> {
    return request(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async createItem(payload: {
    title: string;
    categoryId?: string | null;
    description: string;
    priceCents: number | null;
    storeName?: string;
    storeUrl: string;
    imageUrl: string;
    priority: PriorityLevel;
  }): Promise<{ id: string }> {
    return request('/api/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateItem(
    id: string,
    payload: {
      title?: string;
      categoryId?: string | null;
      description?: string;
      priceCents?: number | null;
      storeName?: string;
      storeUrl?: string;
      imageUrl?: string;
      priority?: PriorityLevel;
    }
  ): Promise<{ ok: boolean }> {
    return request(`/api/items/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteItem(id: string): Promise<{ ok: boolean }> {
    return request(`/api/items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async claimItem(
    id: string,
    payload: { claimerName?: string; note?: string }
  ): Promise<{ ok: boolean; claimedByName: string; guestClaimToken: string | null }> {
    const res = await request<{
      ok: boolean;
      claimedByName: string;
      guestClaimToken: string | null;
    }>(`/api/items/${encodeURIComponent(id)}/claim`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.guestClaimToken) {
      setGuestClaimToken(id, res.guestClaimToken);
    }
    return res;
  },

  async unclaimItem(id: string): Promise<{ ok: boolean }> {
    const guestToken = guestClaimTokens.get(id);
    const headers: Record<string, string> = {};
    if (guestToken) {
      headers['X-Claim-Token'] = guestToken;
    }
    const res = await request<{ ok: boolean }>(
      `/api/items/${encodeURIComponent(id)}/claim`,
      { method: 'DELETE' },
      headers
    );
    clearGuestClaimToken(id);
    return res;
  },

  async listMyClaims(): Promise<{ claims: ShoppingClaimItem[] }> {
    return request('/api/claims');
  },

  async updateClaim(
    id: string,
    payload: { purchased?: boolean; wrapped?: boolean; claimNote?: string }
  ): Promise<{ ok: boolean }> {
    return request(`/api/claims/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
