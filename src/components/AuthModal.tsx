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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-[#161B1F] border border-[#273038] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#242D35]">
          <h2
            id="auth-modal-title"
            className="text-xl font-semibold text-[#F3F5F7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {mode === 'login' ? 'Sign in with your PIN' : 'Add your own wishlist'}
          </h2>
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
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[#222B33] text-[#F3F5F7]'
                  : 'text-[#8896A4] hover:text-[#F3F5F7]'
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
                  ? 'bg-[#222B33] text-[#F3F5F7]'
                  : 'text-[#8896A4] hover:text-[#F3F5F7]'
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
              className="px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg"
            >
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-display-name" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                Your Name
              </label>
              <input
                id="auth-display-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => handleDisplayNameChange(e.target.value)}
                placeholder="e.g. Alex"
                maxLength={60}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-username" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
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
              placeholder="e.g. alex"
              maxLength={30}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="auth-pin" className="block text-xs font-medium text-[#C3CDD6]">
                Account PIN (4–8 digits)
              </label>
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs text-[#8896A4] hover:text-[#F3F5F7]"
              >
                {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPin ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="auth-pin"
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{4,8}"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="4 to 8 numbers"
              className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#647382] focus:border-[#D99B43]"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-confirm-pin" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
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
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#647382] focus:border-[#D99B43]"
                />
              </div>

              <div>
                <label htmlFor="auth-bio" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                  Sizing &amp; Gift Notes (optional)
                </label>
                <textarea
                  id="auth-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="e.g. Jumper size M, UK shoe 9, birthday in April, loves specialty coffee"
                  maxLength={260}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43] resize-none"
                />
              </div>
            </>
          )}

          <p className="text-xs text-[#8896A4] flex items-start gap-2 leading-relaxed">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#E5AE5D]" aria-hidden="true" />
            <span>
              {mode === 'login'
                ? 'Your PIN keeps editing and your private shopping list locked to you. Everything stays saved on our local home server.'
                : 'Stored locally on our private server with a hashed PIN — never shared outside friends and family.'}
            </span>
          </p>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-[#A3B0BC] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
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
