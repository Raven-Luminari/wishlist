import { useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import type { AuthUser, PublicUser } from '../types';
import { api, setSessionToken } from '../lib/api';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  users?: PublicUser[];
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export function AuthModal({
  initialMode = 'login',
  users = [],
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(
    users.length === 0 ? 'register' : initialMode
  );
  const [firstName, setFirstName] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const pinInputRef = useRef<HTMLInputElement>(null);

  const handleSelectExisting = (person: PublicUser) => {
    setFirstName(person.displayName);
    setError('');
    pinInputRef.current?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = firstName.trim();
    if (trimmedName.length < 2) {
      setError('Enter your first name (at least 2 letters).');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ displayName: trimmedName, pin });
        setSessionToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await api.login({ name: trimmedName, pin });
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
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div className="space-y-1">
            <h2
              id="auth-modal-title"
              className="text-2xl font-semibold text-[#F3F5F7]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {mode === 'login' ? 'Your List' : 'Start Your List'}
            </h2>
            <p className="text-xs text-[#A3B0BC] leading-relaxed">
              Private site for friends &amp; family — no email or password, just your first name
              and a quick PIN.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 -mr-2 -mt-1 text-[#8896A4] hover:text-[#F3F5F7] rounded-lg hover:bg-[#1E252B] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6">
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
              Open My List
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
              I&apos;m New Here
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

          {mode === 'login' && users.length > 0 && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#C3CDD6]">Tap your name</span>
              <div className="flex flex-wrap gap-2">
                {users.map((person) => {
                  const selected =
                    firstName.trim().toLowerCase() === person.displayName.toLowerCase();
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => handleSelectExisting(person)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#D99B43] text-[#0E1113] border-[#D99B43] font-semibold'
                          : 'bg-[#0E1113] text-[#E2E8EE] border-[#2D3842] hover:border-[#41505E]'
                      }`}
                    >
                      {person.displayName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-first-name" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
              {mode === 'login' && users.length > 0 ? 'Or type your first name' : 'First Name'}
            </label>
            <input
              id="auth-first-name"
              type="text"
              required
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="e.g. Sarah"
              maxLength={60}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="auth-pin" className="block text-xs font-medium text-[#C3CDD6]">
                {mode === 'login' ? 'Your PIN' : 'Pick a simple PIN (4–8 numbers)'}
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
              ref={pinInputRef}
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

          <p className="text-xs text-[#8896A4] flex items-start gap-2 leading-relaxed">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#E5AE5D]" aria-hidden="true" />
            <span>
              {mode === 'login'
                ? 'Just keeps your list and shopping notes private to you.'
                : 'Just so only you can edit your list. Stored locally on our home server.'}
            </span>
          </p>

          <div className="pt-1 flex items-center justify-end gap-2.5">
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
                ? 'Opening...'
                : mode === 'login'
                  ? 'Open My List'
                  : 'Start My List'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
