import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  User as UserIcon,
} from 'lucide-react';
import type {
  AuthUser,
  Category,
  PublicUser,
  ShoppingClaimItem,
  WishlistItem,
  WishlistResponse,
} from './types';
import { api } from './lib/api';
import { GiftCard } from './components/GiftCard';
import { AuthModal } from './components/AuthModal';
import { ItemFormModal } from './components/ItemFormModal';
import { ClaimModal } from './components/ClaimModal';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { ShoppingListView } from './components/ShoppingListView';
import { PeopleDirectoryView } from './components/PeopleDirectoryView';
import { AdminSetupView } from './components/AdminSetupView';
import { AdminPanelView } from './components/AdminPanelView';

type ActiveTab = 'wishlists' | 'mylist' | 'shopping' | 'people' | 'admin';
type AvailabilityFilter = 'all' | 'available' | 'claimed';
type SortMode = 'priority' | 'price_asc' | 'price_desc' | 'newest';

const HERO_IMAGE_URL = '/src/assets/images/hero_winter_gifting_1797001339235.jpg';

export default function App() {
  const [setupChecking, setSetupChecking] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('wishlists');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [selectedUsername, setSelectedUsername] = useState<string>('');
  const [wishlist, setWishlist] = useState<WishlistResponse | null>(null);
  const [myCategories, setMyCategories] = useState<Category[]>([]);
  const [myClaims, setMyClaims] = useState<ShoppingClaimItem[]>([]);

  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingWishlist, setLoadingWishlist] = useState(false);
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Filters & sorting
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('priority');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealOwnClaims, setRevealOwnClaims] = useState(false);

  // Modals
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null);
  const [claimingItem, setClaimingItem] = useState<WishlistItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<WishlistItem | null>(null);

  const loadUsers = useCallback(async (): Promise<PublicUser[]> => {
    setLoadingUsers(true);
    try {
      const res = await api.listUsers();
      setUsers(res.users);
      return res.users;
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load wishlists.');
      return [];
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const loadWishlist = useCallback(async (username: string, reveal = false) => {
    if (!username) {
      setWishlist(null);
      return;
    }
    setLoadingWishlist(true);
    setBannerError('');
    try {
      const data = await api.getWishlist(username, reveal);
      setWishlist(data);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not load wishlist.');
      setWishlist(null);
    } finally {
      setLoadingWishlist(false);
    }
  }, []);

  const loadMyClaims = useCallback(async () => {
    if (!currentUser) {
      setMyClaims([]);
      setMyCategories([]);
      return;
    }
    setLoadingClaims(true);
    try {
      const [claimsRes, myListRes] = await Promise.all([
        api.listMyClaims(),
        api.getWishlist(currentUser.username, false),
      ]);
      setMyClaims(claimsRes.claims);
      setMyCategories(myListRes.categories);
    } catch {
      // Quietly handle if session expired
    } finally {
      setLoadingClaims(false);
    }
  }, [currentUser]);

  // Initial boot: check if fresh install needs admin setup first
  useEffect(() => {
    let cancelled = false;
    api
      .getSetupStatus()
      .then(async (status) => {
        if (cancelled) return;
        setNeedsAdminSetup(status.needsAdminSetup);
        if (!status.needsAdminSetup) {
          const loaded = await loadUsers();
          if (!cancelled && loaded.length > 0) {
            setSelectedUsername((prev) => prev || loaded[0].username);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setBannerError(err instanceof Error ? err.message : 'Could not connect to server.');
        }
      })
      .finally(() => {
        if (!cancelled) setSetupChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadUsers]);

  // Fetch active wishlist whenever selected username, auth user, or reveal changes
  useEffect(() => {
    if (!needsAdminSetup && selectedUsername) {
      const isOwn = currentUser?.username === selectedUsername;
      loadWishlist(selectedUsername, isOwn ? revealOwnClaims : false);
    }
  }, [needsAdminSetup, selectedUsername, currentUser, revealOwnClaims, loadWishlist]);

  // Fetch shopping claims & own categories when signed in
  useEffect(() => {
    if (!needsAdminSetup && currentUser) {
      loadMyClaims();
    } else if (!currentUser) {
      setMyClaims([]);
      setMyCategories([]);
    }
  }, [needsAdminSetup, currentUser, loadMyClaims]);

  const refreshAll = useCallback(async () => {
    const loadedUsers = await loadUsers();
    let targetUsername = selectedUsername;
    if (targetUsername && !loadedUsers.some((u) => u.username === targetUsername)) {
      targetUsername = loadedUsers[0]?.username ?? '';
      setSelectedUsername(targetUsername);
    }
    if (targetUsername) {
      const isOwn = currentUser?.username === targetUsername;
      await loadWishlist(targetUsername, isOwn ? revealOwnClaims : false);
    } else {
      setWishlist(null);
    }
    if (currentUser) {
      await loadMyClaims();
    }
  }, [loadUsers, loadWishlist, loadMyClaims, selectedUsername, currentUser, revealOwnClaims]);

  const handleAdminSetupComplete = async (adminUser: AuthUser) => {
    setCurrentUser(adminUser);
    setNeedsAdminSetup(false);
    await loadUsers();
    setSelectedUsername(adminUser.username);
    setActiveTab('mylist');
  };

  const handleSelectPerson = (username: string, goToTab: ActiveTab = 'wishlists') => {
    setSelectedUsername(username);
    setSelectedCategory('all');
    setAvailabilityFilter('all');
    setSearchQuery('');
    setRevealOwnClaims(false);
    setActiveTab(goToTab);
  };

  const handleOpenMyList = () => {
    if (!currentUser) {
      setAuthModalMode('login');
      return;
    }
    setSelectedUsername(currentUser.username);
    setSelectedCategory('all');
    setAvailabilityFilter('all');
    setSearchQuery('');
    setActiveTab('mylist');
  };

  const handleAuthSuccess = async (user: AuthUser) => {
    setCurrentUser(user);
    setAuthModalMode(null);
    await loadUsers();
    setSelectedUsername(user.username);
    setSelectedCategory('all');
    setAvailabilityFilter('all');
    setActiveTab('mylist');
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setCurrentUser(null);
    setSettingsOpen(false);
    setRevealOwnClaims(false);
    const refreshed = await loadUsers();
    if (activeTab === 'mylist' || activeTab === 'shopping' || activeTab === 'admin') {
      setActiveTab('wishlists');
    }
    if (refreshed.length > 0 && !refreshed.some((u) => u.username === selectedUsername)) {
      setSelectedUsername(refreshed[0].username);
    }
  };

  const handleUnclaim = async (item: WishlistItem) => {
    setBannerError('');
    setActionBusyId(item.id);
    try {
      await api.unclaimItem(item.id);
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not unclaim gift.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setBannerError('');
    setActionBusyId(confirmDeleteItem.id);
    try {
      await api.deleteItem(confirmDeleteItem.id);
      setConfirmDeleteItem(null);
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not delete item.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCategoryCreated = (newCategory: Category) => {
    setWishlist((prev) =>
      prev ? { ...prev, categories: [...prev.categories, newCategory] } : prev
    );
    setMyCategories((prev) => [...prev, newCategory]);
  };

  const filteredItems = useMemo(() => {
    if (!wishlist) return [];
    const q = searchQuery.trim().toLowerCase();

    const matches = wishlist.items.filter((item) => {
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'uncategorized') {
          if (item.categoryId !== null) return false;
        } else if (item.categoryId !== selectedCategory) {
          return false;
        }
      }

      if (!wishlist.spoilerShieldActive) {
        if (availabilityFilter === 'available' && item.isClaimed) return false;
        if (availabilityFilter === 'claimed' && !item.isClaimed) return false;
      }

      if (q) {
        const hay = `${item.title} ${item.description} ${item.storeName} ${item.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortMode === 'priority') {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (sortMode === 'price_asc') {
        const pa = a.priceCents ?? Number.MAX_SAFE_INTEGER;
        const pb = b.priceCents ?? Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }
      if (sortMode === 'price_desc') {
        const pa = a.priceCents ?? -1;
        const pb = b.priceCents ?? -1;
        return pb - pa;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [wishlist, selectedCategory, availabilityFilter, searchQuery, sortMode]);

  const hasUncategorized = useMemo(
    () => Boolean(wishlist?.items.some((i) => i.categoryId === null)),
    [wishlist]
  );

  if (setupChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] text-sm text-[#64748B]">
        Loading Wishlist...
      </div>
    );
  }

  if (needsAdminSetup) {
    return (
      <AdminSetupView
        heroImageUrl={HERO_IMAGE_URL}
        onCompleted={handleAdminSetupComplete}
      />
    );
  }

  const isViewingWishlistWorkspace = activeTab === 'wishlists' || activeTab === 'mylist';
  const canOpenItemModal =
    itemModalOpen &&
    wishlist &&
    (wishlist.isOwner || (Boolean(currentUser?.isAdmin) && Boolean(editingItem)));

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-[#E4E7EC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('wishlists')}
            className="text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Wishlist
          </button>

          {/* Zone 2: 4–5 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525C6A]"
          >
            <button
              type="button"
              onClick={() => setActiveTab('wishlists')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'wishlists'
                  ? 'text-[#111827] border-[#14533C]'
                  : 'border-transparent hover:text-[#111827]'
              }`}
            >
              Wishlists
            </button>
            <button
              type="button"
              onClick={handleOpenMyList}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'mylist'
                  ? 'text-[#111827] border-[#14533C]'
                  : 'border-transparent hover:text-[#111827]'
              }`}
            >
              My List
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shopping')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'shopping'
                  ? 'text-[#111827] border-[#14533C]'
                  : 'border-transparent hover:text-[#111827]'
              }`}
            >
              Shopping List
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('people')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'people'
                  ? 'text-[#111827] border-[#14533C]'
                  : 'border-transparent hover:text-[#111827]'
              }`}
            >
              People
            </button>
            {currentUser?.isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  activeTab === 'admin'
                    ? 'text-[#111827] border-[#14533C]'
                    : 'border-transparent hover:text-[#111827]'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#111827] bg-[#F4F6F8] hover:bg-[#E8ECEF] border border-[#E4E7EC] rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[180px]"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#14533C] shrink-0" aria-hidden="true" />
                <span className="truncate">{currentUser.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="px-4 py-2 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden px-5 pb-3 flex items-center gap-5 overflow-x-auto text-xs font-medium text-[#525C6A] border-t border-[#F1F5F9] pt-2.5"
        >
          <button
            type="button"
            onClick={() => setActiveTab('wishlists')}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'wishlists' ? 'text-[#14533C] font-semibold' : ''}`}
          >
            Wishlists
          </button>
          <button
            type="button"
            onClick={handleOpenMyList}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'mylist' ? 'text-[#14533C] font-semibold' : ''}`}
          >
            My List
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shopping')}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'shopping' ? 'text-[#14533C] font-semibold' : ''}`}
          >
            Shopping List
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('people')}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'people' ? 'text-[#14533C] font-semibold' : ''}`}
          >
            People
          </button>
          {currentUser?.isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`whitespace-nowrap shrink-0 ${activeTab === 'admin' ? 'text-[#14533C] font-semibold' : ''}`}
            >
              Admin
            </button>
          )}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-12">
        {bannerError && (
          <div
            role="alert"
            className="px-4 py-3 text-sm font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-xl flex items-center justify-between gap-4"
          >
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError('')}
              className="text-xs underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Editorial Split Hero (Shown on Wishlists home) */}
        {activeTab === 'wishlists' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pb-4 border-b border-[#E4E7EC]">
            <div className="lg:col-span-5 flex flex-col justify-center space-y-5 py-2">
              <p className="text-xs font-medium text-[#14533C] tracking-wide">
                Christmas Gift Registry · Friends &amp; Family
              </p>
              <h1
                className="text-4xl sm:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-[#111827]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Thoughtful gifting, without a single duplicate.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#525C6A] max-w-md">
                Browse everyone&apos;s holiday wishlists in one shared place, claim gifts privately
                so no two people buy the same thing, and create your own PIN-protected list in
                seconds.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-4">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenMyList();
                      setEditingItem(null);
                      setItemModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add Gift to My List
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalMode('register')}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Create Your Wishlist
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab('people')}
                  className="text-sm font-medium text-[#374151] hover:text-[#14533C] underline underline-offset-4 decoration-[#CBD5E1] hover:decoration-[#14533C] whitespace-nowrap"
                >
                  View all {users.length} {users.length === 1 ? 'wishlist' : 'wishlists'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="aspect-[16/9] lg:aspect-auto lg:h-full min-h-[260px] max-h-[380px] w-full rounded-2xl overflow-hidden bg-[#EAECEF] border border-[#E4E7EC]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt="Minimalist linen and charcoal wrapped Christmas gifts tied with spruce sprigs on a limestone table"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-[#EEF2F0] to-[#E3E8E5]">
                    <p
                      className="text-2xl text-[#14533C]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Winter Gift Collection
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Main Wishlist Catalog & Management View */}
        {isViewingWishlistWorkspace && (
          <section className="space-y-7">
            {/* Person Selector Bar (when browsing Wishlists) */}
            {activeTab === 'wishlists' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-[#64748B]">Select a wishlist</span>
                  {loadingUsers && <span className="text-xs text-[#94A3B8]">Updating...</span>}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {users.map((person) => {
                    const active = person.username === selectedUsername;
                    return (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => handleSelectPerson(person.username, 'wishlists')}
                        className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#111827] text-white border-[#111827]'
                            : 'bg-white text-[#374151] border-[#E4E7EC] hover:border-[#CBD5E1] hover:text-[#111827]'
                        }`}
                      >
                        {person.displayName}
                        <span
                          className={`ml-2 font-mono text-xs tabular-nums ${
                            active ? 'text-white/75' : 'text-[#64748B]'
                          }`}
                        >
                          {person.itemCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selected Wishlist Header */}
            {wishlist ? (
              <>
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#E4E7EC]">
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#525C6A]">
                      <span className="font-mono">@{wishlist.owner.username}</span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {wishlist.owner.itemCount}{' '}
                        {wishlist.owner.itemCount === 1 ? 'item' : 'items'}
                      </span>
                      {!wishlist.spoilerShieldActive && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1]">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[#14533C] font-medium">
                            {wishlist.owner.availableCount} available
                          </span>
                          <span aria-hidden="true" className="text-[#CBD5E1]">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            {wishlist.owner.claimedCount} claimed
                          </span>
                        </>
                      )}
                      {wishlist.owner.wishlistPrivate && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1]">
                            ·
                          </span>
                          <span className="font-medium text-[#9F1D35]">Private draft</span>
                        </>
                      )}
                    </div>

                    <h2
                      className="text-3xl font-semibold text-[#111827]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {wishlist.isOwner
                        ? 'Your Christmas Wishlist'
                        : `${wishlist.owner.displayName}'s Wishlist`}
                    </h2>

                    {wishlist.owner.bio && (
                      <p className="text-sm text-[#525C6A] leading-relaxed">{wishlist.owner.bio}</p>
                    )}
                  </div>

                  {wishlist.isOwner && (
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRevealOwnClaims((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D8DEE6] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap"
                        title="Toggle visibility of claimed items on your own list"
                      >
                        {wishlist.spoilerShieldActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-[#14533C]" aria-hidden="true" />
                            Spoilers Hidden
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 text-[#9F1D35]" aria-hidden="true" />
                            Showing Claims
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D8DEE6] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                        Settings
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(null);
                          setItemModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add Gift
                      </button>
                    </div>
                  )}
                </div>

                {/* Filter, Search & Sort Toolbar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Category Tabs */}
                  <div className="flex items-center gap-1.5 p-1 bg-[#EEF1F4] rounded-lg overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === 'all'
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-[#525C6A] hover:text-[#111827]'
                      }`}
                    >
                      All Categories
                    </button>
                    {wishlist.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          selectedCategory === cat.id
                            ? 'bg-white text-[#111827] shadow-xs'
                            : 'text-[#525C6A] hover:text-[#111827]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                    {hasUncategorized && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('uncategorized')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          selectedCategory === 'uncategorized'
                            ? 'bg-white text-[#111827] shadow-xs'
                            : 'text-[#525C6A] hover:text-[#111827]'
                        }`}
                      >
                        Uncategorized
                      </button>
                    )}
                  </div>

                  {/* Right Controls: Search, Availability, Sort */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 sm:flex-initial">
                      <Search
                        className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter gifts or stores..."
                        aria-label="Filter gifts or stores"
                        className="w-full sm:w-48 pl-8 pr-3 py-2 text-xs bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C]"
                      />
                    </div>

                    {!wishlist.spoilerShieldActive && (
                      <div className="flex items-center gap-1 p-1 bg-[#EEF1F4] rounded-lg">
                        {(
                          [
                            ['all', 'All'],
                            ['available', 'Available'],
                            ['claimed', 'Claimed'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setAvailabilityFilter(val)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              availabilityFilter === val
                                ? 'bg-white text-[#111827] shadow-xs'
                                : 'text-[#525C6A] hover:text-[#111827]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="relative inline-flex items-center">
                      <SlidersHorizontal
                        className="w-3.5 h-3.5 text-[#64748B] absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      />
                      <select
                        aria-label="Sort gifts"
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as SortMode)}
                        className="pl-8 pr-7 py-2 text-xs font-medium bg-white border border-[#D8DEE6] rounded-lg text-[#374151] focus:border-[#14533C]"
                      >
                        <option value="priority">Sort: Highest Priority</option>
                        <option value="price_asc">Sort: Price Low to High</option>
                        <option value="price_desc">Sort: Price High to Low</option>
                        <option value="newest">Sort: Newest Added</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Gift Grid */}
                {loadingWishlist ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="h-96 bg-white border border-[#E4E7EC] rounded-xl animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-16 px-6 text-center bg-white border border-[#E4E7EC] rounded-xl space-y-3">
                    {wishlist.items.length === 0 ? (
                      <>
                        <p className="text-base font-semibold text-[#111827]">
                          {wishlist.isOwner
                            ? 'Your wishlist is ready for its first gift idea'
                            : `${wishlist.owner.displayName} hasn't added any gifts yet`}
                        </p>
                        <p className="text-sm text-[#64748B] max-w-md mx-auto">
                          {wishlist.isOwner
                            ? 'Add items with store links, approximate GBP prices, categories, and priority ratings so friends and family know exactly what you would love.'
                            : 'Check back soon or browse another family member’s list.'}
                        </p>
                        {wishlist.isOwner && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(null);
                                setItemModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              Add First Gift
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-base font-semibold text-[#111827]">
                          No gifts match your current filters
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory('all');
                            setAvailabilityFilter('all');
                            setSearchQuery('');
                          }}
                          className="text-xs font-medium text-[#14533C] hover:underline"
                        >
                          Clear all filters
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredItems.map((item) => (
                      <GiftCard
                        key={item.id}
                        item={item}
                        isOwner={wishlist.isOwner}
                        isAdmin={Boolean(currentUser?.isAdmin)}
                        spoilerShieldActive={wishlist.spoilerShieldActive}
                        busy={actionBusyId === item.id}
                        onClaim={(target) => setClaimingItem(target)}
                        onUnclaim={handleUnclaim}
                        onEdit={(target) => {
                          setEditingItem(target);
                          setItemModalOpen(true);
                        }}
                        onDelete={(target) => setConfirmDeleteItem(target)}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="py-16 text-center text-sm text-[#64748B]">
                {loadingWishlist || loadingUsers
                  ? 'Loading wishlists...'
                  : 'Select a person above or create your own wishlist to get started.'}
              </div>
            )}
          </section>
        )}

        {/* Shopping List View */}
        {activeTab === 'shopping' && (
          <ShoppingListView
            currentUser={currentUser}
            claims={myClaims}
            loading={loadingClaims}
            onRefresh={refreshAll}
            onOpenAuth={() => setAuthModalMode('login')}
            onViewRecipient={(username) => handleSelectPerson(username, 'wishlists')}
          />
        )}

        {/* People Directory View */}
        {activeTab === 'people' && (
          <PeopleDirectoryView
            users={users}
            currentUser={currentUser}
            onSelectUser={(username) => handleSelectPerson(username, 'wishlists')}
            onCreateAccount={() => setAuthModalMode('register')}
          />
        )}

        {/* Admin Panel View */}
        {activeTab === 'admin' && currentUser?.isAdmin && (
          <AdminPanelView
            currentUser={currentUser}
            onDataChanged={refreshAll}
            onSelectWishlist={(username) => handleSelectPerson(username, 'wishlists')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-auto border-t border-[#E4E7EC] bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <p>Wishlist · Private Christmas Wishlists for Friends &amp; Family</p>
          <p>Self-hosted SQLite persistence · PIN-protected accounts · GBP (£)</p>
        </div>
      </footer>

      {/* Modals */}
      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {canOpenItemModal && wishlist && (
        <ItemFormModal
          categories={wishlist.categories}
          editingItem={editingItem}
          allowCreateCategory={wishlist.isOwner}
          onClose={() => {
            setItemModalOpen(false);
            setEditingItem(null);
          }}
          onSaved={async () => {
            setItemModalOpen(false);
            setEditingItem(null);
            await refreshAll();
          }}
          onCategoryCreated={handleCategoryCreated}
        />
      )}

      {claimingItem && wishlist && (
        <ClaimModal
          item={claimingItem}
          recipientName={wishlist.owner.displayName}
          currentUser={currentUser}
          onClose={() => setClaimingItem(null)}
          onClaimed={async () => {
            setClaimingItem(null);
            await refreshAll();
          }}
          onOpenAuth={() => {
            setClaimingItem(null);
            setAuthModalMode('login');
          }}
        />
      )}

      {settingsOpen && currentUser && (
        <AccountSettingsModal
          user={currentUser}
          categories={myCategories}
          onClose={() => setSettingsOpen(false)}
          onUserUpdated={async (updated) => {
            setCurrentUser(updated);
            await refreshAll();
          }}
          onCategoriesChanged={refreshAll}
          onLogout={handleLogout}
        />
      )}

      {/* Confirm Delete Item Dialog */}
      {confirmDeleteItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className="w-full max-w-sm bg-white border border-[#E4E7EC] rounded-2xl shadow-xl p-6 space-y-4">
            <h2
              id="delete-confirm-title"
              className="text-lg font-semibold text-[#111827]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Remove gift idea?
            </h2>
            <p className="text-sm text-[#525C6A] leading-relaxed">
              &ldquo;{confirmDeleteItem.title}&rdquo; will be removed from this wishlist. This
              cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 text-xs font-medium text-[#525C6A] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8] transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusyId === confirmDeleteItem.id}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-medium text-white bg-[#9F1D35] hover:bg-[#82162A] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {actionBusyId === confirmDeleteItem.id ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
