import { useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { AuthUser } from '../types';
import { api } from '../lib/api';

interface AccountSettingsModalProps {
  user: AuthUser;
  onClose: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
}

export function AccountSettingsModal({
  user,
  onClose,
  onUserUpdated,
  onLogout,
}: AccountSettingsModalProps) {
  const [tab, setTab] = useState<'profile' | 'pin'>('profile');

  // Profile state
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [spoilerShield, setSpoilerShield] = useState(user.spoilerShield);
  const [wishlistPrivate, setWishlistPrivate] = useState(user.wishlistPrivate);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        displayName,
        bio,
        spoilerShield,
        wishlistPrivate,
      });
      onUserUpdated(res.user);
      setProfileMsg('Profile preferences saved.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePin = async (e: FormEvent) => {
    e.preventDefault();
    setPinErr('');
    setPinMsg('');
    if (newPin !== confirmPin) {
      setPinErr('New PINs do not match.');
      return;
    }
    setSavingPin(true);
    try {
      await api.changePin({ currentPin, newPin });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg('Your account PIN has been updated.');
    } catch (err) {
      setPinErr(err instanceof Error ? err.message : 'Could not update PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg bg-[#161B1F] border border-[#273038] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#242D35]">
          <div>
            <h2
              id="settings-modal-title"
              className="text-xl font-semibold text-[#F3F5F7]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Account &amp; Wishlist Settings
            </h2>
            <p className="text-xs text-[#8896A4] font-mono mt-0.5">@{user.username}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#8896A4] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E1113] border border-[#242D35] rounded-lg">
            {(
              [
                ['profile', 'Profile & Privacy'],
                ['pin', 'Change PIN'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === key
                    ? 'bg-[#222B33] text-[#F3F5F7]'
                    : 'text-[#8896A4] hover:text-[#F3F5F7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileErr && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg">
                  {profileErr}
                </div>
              )}
              {profileMsg && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#6EE7B7] bg-[#11261E] border border-[#1F4A3A] rounded-lg flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  {profileMsg}
                </div>
              )}

              <div>
                <label htmlFor="settings-name" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  Display Name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={60}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7]"
                />
              </div>

              <div>
                <label htmlFor="settings-bio" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  Sizing &amp; Gift Preferences
                </label>
                <textarea
                  id="settings-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Clothing size, UK shoe size, birthday month, favourite colours, or allergies."
                  maxLength={260}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] resize-none"
                />
              </div>

              <div className="space-y-3 pt-2 border-t border-[#242D35]">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={spoilerShield}
                    onChange={(e) => setSpoilerShield(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#D99B43] rounded"
                  />
                  <span>
                    <span className="block text-sm font-medium text-[#F3F5F7]">
                      Spoiler Shield (recommended)
                    </span>
                    <span className="block text-xs text-[#8896A4] mt-0.5">
                      Hides which gifts have been claimed when you look at your own list so surprises stay intact.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wishlistPrivate}
                    onChange={(e) => setWishlistPrivate(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#D99B43] rounded"
                  />
                  <span>
                    <span className="block text-sm font-medium text-[#F3F5F7]">
                      Private Draft Mode
                    </span>
                    <span className="block text-xs text-[#8896A4] mt-0.5">
                      Hide your wishlist from friends and family while you are still organizing it.
                    </span>
                  </span>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-[#242D35]">
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3.5 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#2B1418] rounded-lg transition-colors whitespace-nowrap"
                >
                  Sign Out
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          )}

          {tab === 'pin' && (
            <form onSubmit={handleChangePin} className="space-y-4">
              {pinErr && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg">
                  {pinErr}
                </div>
              )}
              {pinMsg && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-[#6EE7B7] bg-[#11261E] border border-[#1F4A3A] rounded-lg flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  {pinMsg}
                </div>
              )}

              <div>
                <label htmlFor="pin-current" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  Current PIN
                </label>
                <input
                  id="pin-current"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Enter current PIN"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#647382]"
                />
              </div>

              <div>
                <label htmlFor="pin-new" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  New PIN (4–8 digits)
                </label>
                <input
                  id="pin-new"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="4 to 8 numbers"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#647382]"
                />
              </div>

              <div>
                <label htmlFor="pin-confirm" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  Confirm New PIN
                </label>
                <input
                  id="pin-confirm"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Re-enter new PIN"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#647382]"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingPin}
                  className="px-5 py-2.5 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {savingPin ? 'Updating...' : 'Update PIN'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
