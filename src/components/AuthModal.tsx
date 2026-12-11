import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import type { AuthUser } from '../types';
import { api, setSessionToken } from '../lib/api';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

function suggestUsername(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

export function AuthModal({ initialMode = 'login', onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [bio, setBio] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleDisplayNameChange = (value: string) => {
    setDisplayName(value);
    if (!usernameTouched) {
      setUsername(suggestUsername(value));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && pin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ displayName, username, pin, bio });
        setSessionToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await api.login({ username, pin });
        setSessionToken(res.token);
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#EEF1F4]">
          <h2
            id="auth-modal-title"
            className="text-xl font-semibold text-[#111827]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {mode === 'login' ? 'Sign in with your PIN' : 'Create your wishlist'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3F5] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#525C6A] hover:text-[#111827]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#525C6A] hover:text-[#111827]'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg"
            >
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-display-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                Your Name
              </label>
              <input
                id="auth-display-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => handleDisplayNameChange(e.target.value)}
                placeholder="e.g. Raven Luminari"
                maxLength={60}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-username" className="block text-xs font-medium text-[#374151] mb-1.5">
              Username
            </label>
            <input
              id="auth-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsernameTouched(true);
                setUsername(e.target.value.toLowerCase());
              }}
              placeholder="e.g. raven"
              maxLength={30}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="auth-pin" className="block text-xs font-medium text-[#374151]">
                Account PIN (4–8 digits)
              </label>
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#111827]"
              >
                {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPin ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="relative">
              <input
                id="auth-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]{4,8}"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="4 to 8 numbers"
                className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#14533C]"
              />
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-confirm-pin" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Confirm PIN
                </label>
                <input
                  id="auth-confirm-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Re-enter your PIN"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#14533C]"
                />
              </div>

              <div>
                <label htmlFor="auth-bio" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Sizing &amp; Gift Notes (optional)
                </label>
                <textarea
                  id="auth-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="e.g. Sweater size M, shoe US 10, favorite colors are forest green and charcoal"
                  maxLength={260}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C] resize-none"
                />
              </div>
            </>
          )}

          <p className="text-xs text-[#64748B] flex items-start gap-2 leading-relaxed">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#14533C]" aria-hidden="true" />
            <span>
              {mode === 'login'
                ? 'Your PIN locks editing, category changes, and your private shopping list. New here? Switch to Create Account to start your own list.'
                : 'Your PIN is salted and hashed on the server. Only you can edit your wishlist or manage your claimed gifts.'}
            </span>
          </p>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-[#525C6A] hover:text-[#111827] rounded-lg hover:bg-[#F4F6F8] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Wishlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
