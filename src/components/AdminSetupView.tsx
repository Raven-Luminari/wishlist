import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../types';
import { api, setSessionToken } from '../lib/api';

interface AdminSetupViewProps {
  heroImageUrl: string;
  onCompleted: (user: AuthUser) => void;
}

function suggestUsername(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

export function AdminSetupView({ heroImageUrl, onCompleted }: AdminSetupViewProps) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [bio, setBio] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleNameChange = (value: string) => {
    setDisplayName(value);
    if (!usernameTouched) {
      setUsername(suggestUsername(value));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (pin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.setupAdmin({ displayName, username, pin, bio });
      setSessionToken(res.token);
      onCompleted(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete admin setup.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <header className="bg-white border-b border-[#E4E7EC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span
            className="text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Wishlist
          </span>
          <span className="text-xs font-medium text-[#525C6A] whitespace-nowrap shrink-0">
            Initial Server Setup
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#14533C] tracking-wide">
                First-Run Configuration
              </p>
              <h1
                className="text-4xl sm:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-[#111827]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Create your admin account to begin.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#525C6A] max-w-md">
                This fresh installation has no accounts yet. Set up the first administrator account
                to start your own wishlist, let friends and family self-register, and manage
                accounts or resolve claim issues whenever needed.
              </p>
            </div>

            <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#EAECEF] border border-[#E4E7EC]">
              <img
                src={heroImageUrl}
                alt="Wrapped Christmas gifts on a pale limestone table"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Right Admin Setup Form */}
          <div className="lg:col-span-6 flex items-center">
            <div className="w-full bg-white border border-[#E4E7EC] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="space-y-1 pb-4 border-b border-[#EEF1F4]">
                <h2
                  className="text-2xl font-semibold text-[#111827]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Administrator Account
                </h2>
                <p className="text-xs text-[#64748B]">
                  All prices are formatted in GBP (£). This setup locks permanently once created.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 text-xs font-medium text-[#9F1D35] bg-[#FEF2F2] border border-[#FECDD3] rounded-lg"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label htmlFor="setup-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Your Name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Raven"
                    maxLength={60}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C]"
                  />
                </div>

                <div>
                  <label htmlFor="setup-username" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Admin Username
                  </label>
                  <input
                    id="setup-username"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="setup-pin" className="block text-xs font-medium text-[#374151]">
                        Admin PIN (4–8 digits)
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
                    <input
                      id="setup-pin"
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

                  <div>
                    <label
                      htmlFor="setup-confirm-pin"
                      className="block text-xs font-medium text-[#374151] mb-1.5"
                    >
                      Confirm PIN
                    </label>
                    <input
                      id="setup-confirm-pin"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]{4,8}"
                      required
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="Re-enter PIN"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#14533C]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="setup-bio" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Sizing &amp; Gift Notes (optional)
                  </label>
                  <textarea
                    id="setup-bio"
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="e.g. Jumper size M, UK shoe 9, loves specialty coffee and vinyl"
                    maxLength={260}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DEE6] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:border-[#14533C] resize-none"
                  />
                </div>

                <p className="text-xs text-[#64748B] flex items-start gap-2 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#14533C]" aria-hidden="true" />
                  <span>
                    As admin, you can add or remove accounts, reset forgotten PINs, fix wishlist
                    items, and clear accidental claims for anyone.
                  </span>
                </p>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-5 text-sm font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    {submitting ? 'Creating Admin Account...' : 'Create Admin Account'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
