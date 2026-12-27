import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, HardDrive } from 'lucide-react';
import type { AuthUser } from '../types';
import { api, setSessionToken } from '../lib/api';

interface AdminSetupViewProps {
  onCompleted: (user: AuthUser) => void;
}

export function AdminSetupView({ onCompleted }: AdminSetupViewProps) {
  const [firstName, setFirstName] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      const res = await api.setupAdmin({ displayName: trimmedName, pin });
      setSessionToken(res.token);
      onCompleted(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete setup.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0E1113] text-[#F3F5F7]">
      <header className="bg-[#14191D] border-b border-[#242D35]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span
            className="text-xl font-semibold tracking-tight text-[#F3F5F7] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Wishlist
          </span>
          <span className="text-xs text-[#8896A4] whitespace-nowrap shrink-0">
            Home Server Setup
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-5 py-12 flex items-center">
        <div className="w-full bg-[#161B1F] border border-[#273038] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h1
              className="text-2xl sm:text-3xl font-semibold text-[#F3F5F7]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Welcome to Wishlist
            </h1>
            <p className="text-sm text-[#A3B0BC] leading-relaxed">
              Just enter your first name and pick a PIN to get started. As the first person here,
              you&apos;ll be able to help manage lists or reset forgotten PINs.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="setup-name" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                First Name
              </label>
              <input
                id="setup-name"
                type="text"
                required
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Raven"
                maxLength={60}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="setup-pin" className="block text-xs font-medium text-[#C3CDD6]">
                  Pick a PIN (4–8 numbers)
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
                id="setup-pin"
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

            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 text-sm font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {submitting ? 'Setting up...' : 'Get Started'}
              </button>
            </div>
          </form>

          <p className="text-xs text-[#8896A4] flex items-center gap-2 pt-2 border-t border-[#242D35]">
            <HardDrive className="w-3.5 h-3.5 text-[#E5AE5D] shrink-0" aria-hidden="true" />
            <span>Private &amp; saved locally on your home server · GBP (£)</span>
          </p>
        </div>
      </main>
    </div>
  );
}
