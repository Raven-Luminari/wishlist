import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  HardDrive,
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
import { GiftDetailView } from './components/GiftDetailView';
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

const HERO_IMAGE_URL = '/src/assets/images/hero_home_gifting_1797162044143.jpg';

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
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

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
    setSelectedItemId(null);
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
    setSelectedItemId(null);
    setSelectedCategory('all');
    setAvailabilityFilter('all');
    setSearchQuery('');
    setActiveTab('mylist');
  };

  const handleAuthSuccess = async (user: AuthUser) => {
    setCurrentUser(user);
    setAuthModalMode(null);
    setSelectedItemId(null);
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
      if (selectedItemId === confirmDeleteItem.id) {
        setSelectedItemId(null);
      }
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
      <div className="min-h-screen flex items-center justify-center bg-[#0E1113] text-sm text-[#8896A4]">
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
  const selectedItem =
    selectedItemId && wishlist
      ? wishlist.items.find((i) => i.id === selectedItemId) ?? null
      : null;
  const canOpenItemModal =
    itemModalOpen &&
    wishlist &&
    (wishlist.isOwner || (Boolean(currentUser?.isAdmin) && Boolean(editingItem)));

  return (
    <div className="min-h-screen flex flex-col bg-[#0E1113] text-[#F3F5F7]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="bg-[#14191D] border-b border-[#242D35]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(null);
              setActiveTab('wishlists');
            }}
            className="text-xl font-semibold tracking-tight text-[#F3F5F7] whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Wishlist
          </button>

          {/* Zone 2: 4–5 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A3B0BC]"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedItemId(null);
                setActiveTab('wishlists');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'wishlists'
                  ? 'text-[#F3F5F7] border-[#D99B43]'
                  : 'border-transparent hover:text-[#F3F5F7]'
              }`}
            >
              Wishlists
            </button>
            <button
              type="button"
              onClick={handleOpenMyList}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'mylist'
                  ? 'text-[#F3F5F7] border-[#D99B43]'
                  : 'border-transparent hover:text-[#F3F5F7]'
              }`}
            >
              My List
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedItemId(null);
                setActiveTab('shopping');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'shopping'
                  ? 'text-[#F3F5F7] border-[#D99B43]'
                  : 'border-transparent hover:text-[#F3F5F7]'
              }`}
            >
              Shopping List
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedItemId(null);
                setActiveTab('people');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'people'
                  ? 'text-[#F3F5F7] border-[#D99B43]'
                  : 'border-transparent hover:text-[#F3F5F7]'
              }`}
            >
              People
            </button>
            {currentUser?.isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setSelectedItemId(null);
                  setActiveTab('admin');
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  activeTab === 'admin'
                    ? 'text-[#F3F5F7] border-[#D99B43]'
                    : 'border-transparent hover:text-[#F3F5F7]'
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
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F3F5F7] bg-[#1C2329] hover:bg-[#252E36] border border-[#2D3842] rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[180px]"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#E5AE5D] shrink-0" aria-hidden="true" />
                <span className="truncate">{currentUser.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="px-4 py-2 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden px-5 pb-3 flex items-center gap-5 overflow-x-auto text-xs font-medium text-[#A3B0BC] border-t border-[#1E252B] pt-2.5"
        >
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(null);
              setActiveTab('wishlists');
            }}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'wishlists' ? 'text-[#E5AE5D] font-semibold' : ''}`}
          >
            Wishlists
          </button>
          <button
            type="button"
            onClick={handleOpenMyList}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'mylist' ? 'text-[#E5AE5D] font-semibold' : ''}`}
          >
            My List
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(null);
              setActiveTab('shopping');
            }}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'shopping' ? 'text-[#E5AE5D] font-semibold' : ''}`}
          >
            Shopping List
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(null);
              setActiveTab('people');
            }}
            className={`whitespace-nowrap shrink-0 ${activeTab === 'people' ? 'text-[#E5AE5D] font-semibold' : ''}`}
          >
            People
          </button>
          {currentUser?.isAdmin && (
            <button
              type="button"
              onClick={() => {
                setSelectedItemId(null);
                setActiveTab('admin');
              }}
              className={`whitespace-nowrap shrink-0 ${activeTab === 'admin' ? 'text-[#E5AE5D] font-semibold' : ''}`}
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
            className="px-4 py-3 text-sm font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-xl flex items-center justify-between gap-4"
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

        {/* Gift Details Page */}
        {isViewingWishlistWorkspace && selectedItem && wishlist && (
          <GiftDetailView
            key={`${selectedItem.id}:${selectedItem.imageUrl}`}
            item={selectedItem}
            owner={wishlist.owner}
            isOwner={wishlist.isOwner}
            isAdmin={Boolean(currentUser?.isAdmin)}
            spoilerShieldActive={wishlist.spoilerShieldActive}
            busy={actionBusyId === selectedItem.id}
            onBack={() => setSelectedItemId(null)}
            onClaim={(target) => setClaimingItem(target)}
            onUnclaim={handleUnclaim}
            onEdit={(target) => {
              setEditingItem(target);
              setItemModalOpen(true);
            }}
            onDelete={(target) => setConfirmDeleteItem(target)}
          />
        )}

        {/* Warm Personal Intro Split (Shown on Wishlists home) */}
        {activeTab === 'wishlists' && !selectedItem && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pb-8 border-b border-[#242D35]">
            <div className="lg:col-span-5 flex flex-col justify-center space-y-5 py-2">
              <p className="text-xs font-medium text-[#E5AE5D] tracking-wide">
                Private to Friends &amp; Family · Local Home Server
              </p>
              <h1
                className="text-4xl sm:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-[#F3F5F7]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Gift ideas for the people we care about.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#A3B0BC] max-w-md">
                Our shared home spot for birthdays, anniversaries, holidays, and thoughtful
                surprises. Pick someone&apos;s list, claim an item so nobody buys a duplicate, or
                keep your own PIN-protected list updated whenever an idea comes to mind.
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
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add Gift to My List
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalMode('register')}
                    className="px-5 py-2.5 text-sm font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Add Your Own List
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab('people')}
                  className="text-sm font-medium text-[#C3CDD6] hover:text-[#E5AE5D] underline underline-offset-4 decoration-[#3B4754] hover:decoration-[#E5AE5D] whitespace-nowrap"
                >
                  Everyone&apos;s lists ({users.length})
                </button>
              </div>

              <div className="pt-3 border-t border-[#1E252B] flex items-start gap-2.5 text-xs text-[#8896A4] leading-relaxed">
                <HardDrive className="w-4 h-4 text-[#E5AE5D] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Saved privately on our local server — not hosted on the public internet or shared
                  with any third-party service.
                </span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="aspect-[16/9] lg:aspect-auto lg:h-full min-h-[260px] max-h-[390px] w-full rounded-2xl overflow-hidden bg-[#161B1F] border border-[#273038]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt="Thoughtfully wrapped gift boxes in matte charcoal and oatmeal linen beside a warm candle on a dark oak table"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-[#1C2329] to-[#12161A]">
                    <p
                      className="text-2xl text-[#E5AE5D]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Friends &amp; Family Wishlists
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Main Wishlist Catalog & Management View */}
        {isViewingWishlistWorkspace && !selectedItem && (
          <section className="space-y-7">
            {/* Person Selector Bar (when browsing Wishlists) */}
            {activeTab === 'wishlists' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-[#8896A4]">Choose someone&apos;s list</span>
                  {loadingUsers && <span className="text-xs text-[#647382]">Updating...</span>}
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
                            ? 'bg-[#D99B43] text-[#0E1113] border-[#D99B43] font-semibold'
                            : 'bg-[#161B1F] text-[#C3CDD6] border-[#273038] hover:border-[#3A4754] hover:text-[#F3F5F7]'
                        }`}
                      >
                        {person.displayName}
                        <span
                          className={`ml-2 font-mono text-xs tabular-nums ${
                            active ? 'text-[#0E1113]/75' : 'text-[#8896A4]'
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
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#242D35]">
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#8896A4]">
                      <span className="font-mono">@{wishlist.owner.username}</span>
                      <span aria-hidden="true" className="text-[#414F5C]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {wishlist.owner.itemCount}{' '}
                        {wishlist.owner.itemCount === 1 ? 'item' : 'items'}
                      </span>
                      {!wishlist.spoilerShieldActive && (
                        <>
                          <span aria-hidden="true" className="text-[#414F5C]">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[#6EE7B7] font-medium">
                            {wishlist.owner.availableCount} available
                          </span>
                          <span aria-hidden="true" className="text-[#414F5C]">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            {wishlist.owner.claimedCount} claimed
                          </span>
                        </>
                      )}
                      {wishlist.owner.wishlistPrivate && (
                        <>
                          <span aria-hidden="true" className="text-[#414F5C]">
                            ·
                          </span>
                          <span className="font-medium text-[#F28B82]">Private draft</span>
                        </>
                      )}
                    </div>

                    <h2
                      className="text-3xl font-semibold text-[#F3F5F7]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {wishlist.isOwner
                        ? 'Your Wishlist'
                        : `${wishlist.owner.displayName}'s Wishlist`}
                    </h2>

                    {wishlist.owner.bio && (
                      <p className="text-sm text-[#A3B0BC] leading-relaxed">{wishlist.owner.bio}</p>
                    )}
                  </div>

                  {wishlist.isOwner && (
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRevealOwnClaims((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E2E8EE] bg-[#161B1F] border border-[#2D3842] hover:bg-[#1E252B] rounded-lg transition-colors whitespace-nowrap"
                        title="Toggle visibility of claimed items on your own list"
                      >
                        {wishlist.spoilerShieldActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
                            Spoilers Hidden
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 text-[#F28B82]" aria-hidden="true" />
                            Showing Claims
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E2E8EE] bg-[#161B1F] border border-[#2D3842] hover:bg-[#1E252B] rounded-lg transition-colors whitespace-nowrap"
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
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap"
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
                  <div className="flex items-center gap-1.5 p-1 bg-[#14191D] border border-[#242D35] rounded-lg overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === 'all'
                          ? 'bg-[#222B33] text-[#F3F5F7]'
                          : 'text-[#8896A4] hover:text-[#F3F5F7]'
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
                            ? 'bg-[#222B33] text-[#F3F5F7]'
                            : 'text-[#8896A4] hover:text-[#F3F5F7]'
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
                            ? 'bg-[#222B33] text-[#F3F5F7]'
                            : 'text-[#8896A4] hover:text-[#F3F5F7]'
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
                        className="w-3.5 h-3.5 text-[#647382] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter gifts or stores..."
                        aria-label="Filter gifts or stores"
                        className="w-full sm:w-48 pl-8 pr-3 py-2 text-xs bg-[#161B1F] border border-[#273038] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
                      />
                    </div>

                    {!wishlist.spoilerShieldActive && (
                      <div className="flex items-center gap-1 p-1 bg-[#14191D] border border-[#242D35] rounded-lg">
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
                                ? 'bg-[#222B33] text-[#F3F5F7]'
                                : 'text-[#8896A4] hover:text-[#F3F5F7]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="relative inline-flex items-center">
                      <SlidersHorizontal
                        className="w-3.5 h-3.5 text-[#8896A4] absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      />
                      <select
                        aria-label="Sort gifts"
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as SortMode)}
                        className="pl-8 pr-7 py-2 text-xs font-medium bg-[#161B1F] border border-[#273038] rounded-lg text-[#E2E8EE] focus:border-[#D99B43]"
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
                        className="h-96 bg-[#161B1F] border border-[#273038] rounded-xl animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-16 px-6 text-center bg-[#161B1F] border border-[#273038] rounded-xl space-y-3">
                    {wishlist.items.length === 0 ? (
                      <>
                        <p className="text-base font-semibold text-[#F3F5F7]">
                          {wishlist.isOwner
                            ? 'Your wishlist is ready for its first idea'
                            : `${wishlist.owner.displayName} hasn't added any gift ideas yet`}
                        </p>
                        <p className="text-sm text-[#8896A4] max-w-md mx-auto">
                          {wishlist.isOwner
                            ? 'Add items with store links, approximate GBP prices, categories, and priority ratings so friends and family always know what you would enjoy.'
                            : 'Check back soon or pick someone else from the list above.'}
                        </p>
                        {wishlist.isOwner && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(null);
                                setItemModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              Add First Gift
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-base font-semibold text-[#F3F5F7]">
                          No gifts match your current filters
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory('all');
                            setAvailabilityFilter('all');
                            setSearchQuery('');
                          }}
                          className="text-xs font-medium text-[#E5AE5D] hover:underline"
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
                        onOpenDetails={(target) => {
                          setSelectedItemId(target.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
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
              <div className="py-16 text-center text-sm text-[#8896A4]">
                {loadingWishlist || loadingUsers
                  ? 'Loading wishlists...'
                  : 'Select a person above or add your own wishlist to get started.'}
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

      {/* Quiet Personal Footer */}
      <footer className="mt-auto border-t border-[#242D35] bg-[#14191D]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8896A4]">
          <p>Wishlist · Private to friends &amp; family</p>
          <p className="inline-flex items-center gap-2">
            <HardDrive className="w-3.5 h-3.5 text-[#E5AE5D] shrink-0" aria-hidden="true" />
            <span>Saved on our local server · Never on the public internet · GBP (£)</span>
          </p>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className="w-full max-w-sm bg-[#161B1F] border border-[#273038] rounded-2xl shadow-2xl p-6 space-y-4">
            <h2
              id="delete-confirm-title"
              className="text-lg font-semibold text-[#F3F5F7]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Remove gift idea?
            </h2>
            <p className="text-sm text-[#A3B0BC] leading-relaxed">
              &ldquo;{confirmDeleteItem.title}&rdquo; will be removed from this wishlist. This
              cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 text-xs font-medium text-[#A3B0BC] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusyId === confirmDeleteItem.id}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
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
