import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, Pencil, Shield, Trash2, UserPlus, X } from 'lucide-react';
import type { AdminUserSummary, AuthUser } from '../types';
import { api } from '../lib/api';

interface AdminPanelViewProps {
  currentUser: AuthUser;
  onDataChanged: () => void;
  onSelectWishlist: (username: string) => void;
}

function suggestUsername(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

export function AdminPanelView({
  currentUser,
  onDataChanged,
  onSelectWishlist,
}: AdminPanelViewProps) {
  const [accounts, setAccounts] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create account modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newUsernameTouched, setNewUsernameTouched] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [newBio, setNewBio] = useState('');
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  // Edit account modal
  const [editingAccount, setEditingAccount] = useState<AdminUserSummary | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editSpoilerShield, setEditSpoilerShield] = useState(true);
  const [editWishlistPrivate, setEditWishlistPrivate] = useState(false);
  const [editIsAdmin, setEditIsAdmin] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');

  // Reset PIN modal
  const [pinAccount, setPinAccount] = useState<AdminUserSummary | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState('');

  // Delete confirmation modal
  const [deletingAccount, setDeletingAccount] = useState<AdminUserSummary | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminListUsers();
      setAccounts(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const openEditModal = (account: AdminUserSummary) => {
    setEditingAccount(account);
    setEditDisplayName(account.displayName);
    setEditUsername(account.username);
    setEditBio(account.bio);
    setEditSpoilerShield(account.spoilerShield);
    setEditWishlistPrivate(account.wishlistPrivate);
    setEditIsAdmin(account.isAdmin);
    setEditError('');
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreateBusy(true);
    try {
      await api.adminCreateUser({
        displayName: newDisplayName,
        username: newUsername,
        pin: newPin,
        bio: newBio,
        isAdmin: newIsAdmin,
      });
      setCreateOpen(false);
      setNewDisplayName('');
      setNewUsername('');
      setNewUsernameTouched(false);
      setNewPin('');
      setNewBio('');
      setNewIsAdmin(false);
      setNotice('Account created.');
      await loadAccounts();
      onDataChanged();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setCreateBusy(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    if (!editingAccount) return;
    e.preventDefault();
    setEditError('');
    setEditBusy(true);
    try {
      await api.adminUpdateUser(editingAccount.id, {
        displayName: editDisplayName,
        username: editUsername,
        bio: editBio,
        spoilerShield: editSpoilerShield,
        wishlistPrivate: editWishlistPrivate,
        isAdmin: editIsAdmin,
      });
      setEditingAccount(null);
      setNotice(`Updated ${editDisplayName}.`);
      await loadAccounts();
      onDataChanged();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not save account changes.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleResetPin = async (e: FormEvent) => {
    if (!pinAccount) return;
    e.preventDefault();
    setPinError('');
    setPinBusy(true);
    try {
      await api.adminResetPin(pinAccount.id, resetPinValue);
      setNotice(`PIN reset for ${pinAccount.displayName}. Existing sessions were signed out.`);
      setPinAccount(null);
      setResetPinValue('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Could not reset PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAccount) return;
    setError('');
    setDeleteBusy(true);
    try {
      await api.adminDeleteUser(deletingAccount.id);
      setNotice(`Deleted ${deletingAccount.displayName} and released any gifts they had claimed.`);
      setDeletingAccount(null);
      await loadAccounts();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
      setDeletingAccount(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const totalWishes = accounts.reduce((sum, a) => sum + a.itemCount, 0);
  const adminCount = accounts.filter((a) => a.isAdmin).length;

  return (
    <section className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div className="space-y-1">
          <h2
            className="text-3xl font-semibold text-[#111827]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Admin Account Management
          </h2>
          <p className="text-sm text-[#525C6A]">
            Add or delete accounts, reset forgotten PINs, or open any wishlist to edit items and
            clear accidental claims.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-5 text-sm">
            <div>
              <span className="block text-xs text-[#64748B]">Accounts</span>
              <span className="font-mono tabular-nums font-medium text-[#111827]">
                {accounts.length}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B]">Admins</span>
              <span className="font-mono tabular-nums font-medium text-[#111827]">
                {adminCount}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B]">Total Wishes</span>
              <span className="font-mono tabular-nums font-medium text-[#111827]">
                {totalWishes}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Account
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg flex items-center justify-between gap-4"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 text-xs font-medium text-[#14533C] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg flex items-center justify-between gap-4">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading accounts...</div>
      ) : (
        <div className="bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#EEF1F4]">
          {accounts.map((account) => {
            const isSelf = account.id === currentUser.id;
            return (
              <div
                key={account.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#525C6A]">
                    <span className="font-mono">@{account.username}</span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        account.isAdmin ? 'text-[#14533C]' : 'text-[#525C6A]'
                      }`}
                    >
                      {account.isAdmin && <Shield className="w-3 h-3" aria-hidden="true" />}
                      {account.isAdmin ? 'Admin' : 'Member'}
                    </span>
                    {isSelf && (
                      <>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span className="font-medium text-[#111827]">Signed in</span>
                      </>
                    )}
                    {account.wishlistPrivate && (
                      <>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span className="font-medium text-[#9F1D35]">Private draft</span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">{account.itemCount} wishes</span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {account.claimsMadeCount} claims made
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-[#111827]">{account.displayName}</h3>
                  {account.bio && (
                    <p className="text-xs text-[#64748B] line-clamp-1">{account.bio}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectWishlist(account.username)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14533C] bg-white border border-[#D8DEE6] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Open List
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(account)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] bg-[#F4F6F8] hover:bg-[#E8ECEF] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPinAccount(account);
                      setResetPinValue('');
                      setPinError('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] bg-[#F4F6F8] hover:bg-[#E8ECEF] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset PIN
                  </button>

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => setDeletingAccount(account)}
                      aria-label={`Delete ${account.displayName}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9F1D35] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Account Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-create-title"
        >
          <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#EEF1F4]">
              <h3
                id="admin-create-title"
                className="text-xl font-semibold text-[#111827]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Add an account
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="p-2 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-6 space-y-4">
              {createError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg">
                  {createError}
                </div>
              )}

              <div>
                <label htmlFor="admin-new-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Display Name
                </label>
                <input
                  id="admin-new-name"
                  type="text"
                  required
                  value={newDisplayName}
                  onChange={(e) => {
                    setNewDisplayName(e.target.value);
                    if (!newUsernameTouched) setNewUsername(suggestUsername(e.target.value));
                  }}
                  placeholder="e.g. Sarah"
                  maxLength={60}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827]"
                />
              </div>

              <div>
                <label htmlFor="admin-new-username" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Username
                </label>
                <input
                  id="admin-new-username"
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => {
                    setNewUsernameTouched(true);
                    setNewUsername(e.target.value.toLowerCase());
                  }}
                  placeholder="e.g. sarah"
                  maxLength={30}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D8DEE6] rounded-lg text-[#111827]"
                />
              </div>

              <div>
                <label htmlFor="admin-new-pin" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Initial PIN (4–8 digits)
                </label>
                <input
                  id="admin-new-pin"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="4 to 8 numbers"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#D8DEE6] rounded-lg text-[#111827]"
                />
              </div>

              <div>
                <label htmlFor="admin-new-bio" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Sizing &amp; Gift Notes (optional)
                </label>
                <textarea
                  id="admin-new-bio"
                  rows={2}
                  value={newBio}
                  onChange={(e) => setNewBio(e.target.value)}
                  maxLength={260}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] resize-none"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newIsAdmin}
                  onChange={(e) => setNewIsAdmin(e.target.checked)}
                  className="h-4 w-4 accent-[#14533C] rounded"
                />
                <span className="text-xs font-medium text-[#374151]">
                  Grant administrator permissions
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#525C6A] hover:bg-[#F4F6F8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createBusy}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg disabled:opacity-50"
                >
                  {createBusy ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Account Modal */}
      {editingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-title"
        >
          <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#EEF1F4]">
              <h3
                id="admin-edit-title"
                className="text-xl font-semibold text-[#111827]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Edit account
              </h3>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                aria-label="Close modal"
                className="p-2 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              {editError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg">
                  {editError}
                </div>
              )}

              <div>
                <label htmlFor="admin-edit-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Display Name
                </label>
                <input
                  id="admin-edit-name"
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  maxLength={60}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827]"
                />
              </div>

              <div>
                <label htmlFor="admin-edit-username" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Username
                </label>
                <input
                  id="admin-edit-username"
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value.toLowerCase())}
                  maxLength={30}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D8DEE6] rounded-lg text-[#111827]"
                />
              </div>

              <div>
                <label htmlFor="admin-edit-bio" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Sizing &amp; Gift Notes
                </label>
                <textarea
                  id="admin-edit-bio"
                  rows={2}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  maxLength={260}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] resize-none"
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editSpoilerShield}
                    onChange={(e) => setEditSpoilerShield(e.target.checked)}
                    className="h-4 w-4 accent-[#14533C] rounded"
                  />
                  <span className="text-xs font-medium text-[#374151]">
                    Spoiler Shield enabled
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editWishlistPrivate}
                    onChange={(e) => setEditWishlistPrivate(e.target.checked)}
                    className="h-4 w-4 accent-[#14533C] rounded"
                  />
                  <span className="text-xs font-medium text-[#374151]">
                    Private draft mode (hidden from non-admins)
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsAdmin}
                    onChange={(e) => setEditIsAdmin(e.target.checked)}
                    className="h-4 w-4 accent-[#14533C] rounded"
                  />
                  <span className="text-xs font-medium text-[#374151]">
                    Administrator permissions
                  </span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 text-xs font-medium text-[#525C6A] hover:bg-[#F4F6F8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg disabled:opacity-50"
                >
                  {editBusy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset PIN Modal */}
      {pinAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-pin-title"
        >
          <div className="w-full max-w-sm bg-white border border-[#E4E7EC] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#EEF1F4]">
              <h3
                id="admin-pin-title"
                className="text-lg font-semibold text-[#111827]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Reset PIN for {pinAccount.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setPinAccount(null)}
                aria-label="Close modal"
                className="p-2 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetPin} className="p-6 space-y-4">
              {pinError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg">
                  {pinError}
                </div>
              )}

              <div>
                <label htmlFor="admin-reset-pin" className="block text-xs font-medium text-[#374151] mb-1.5">
                  New PIN (4–8 digits)
                </label>
                <input
                  id="admin-reset-pin"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  required
                  value={resetPinValue}
                  onChange={(e) => setResetPinValue(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Enter new 4–8 digit PIN"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#D8DEE6] rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPinAccount(null)}
                  className="px-4 py-2 text-xs font-medium text-[#525C6A] hover:bg-[#F4F6F8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pinBusy}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg disabled:opacity-50"
                >
                  {pinBusy ? 'Updating...' : 'Set New PIN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Account Dialog */}
      {deletingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-title"
        >
          <div className="w-full max-w-sm bg-white border border-[#E4E7EC] rounded-2xl shadow-xl p-6 space-y-4">
            <h3
              id="admin-delete-title"
              className="text-lg font-semibold text-[#111827]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Delete {deletingAccount.displayName}?
            </h3>
            <p className="text-sm text-[#525C6A] leading-relaxed">
              This removes <span className="font-mono">@{deletingAccount.username}</span>, their{' '}
              {deletingAccount.itemCount} wishlist {deletingAccount.itemCount === 1 ? 'item' : 'items'},
              and releases any gifts they claimed on other lists. This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingAccount(null)}
                className="px-4 py-2 text-xs font-medium text-[#525C6A] hover:bg-[#F4F6F8] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-medium text-white bg-[#9F1D35] hover:bg-[#82162A] rounded-lg disabled:opacity-50"
              >
                {deleteBusy ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
