import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, HardDrive, ShieldCheck } from 'lucide-react';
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
    <div className="min-h-screen flex flex-col bg-[#0E1113] text-[#F3F5F7]">
      <header className="bg-[#14191D] border-b border-[#242D35]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span
            className="text-xl font-semibold tracking-tight text-[#F3F5F7] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Wishlist
          </span>
          <span className="text-xs font-medium text-[#A3B0BC] whitespace-nowrap shrink-0">
            Local Server Setup
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Personal Column */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#E5AE5D] tracking-wide">
                Private Home Server · First-Time Setup
              </p>
              <h1
                className="text-4xl sm:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-[#F3F5F7]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Set up our private friends &amp; family wishlist.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#A3B0BC] max-w-md">
                Everything here is stored privately on this local server — never on the public
                internet. Create your admin account first so friends and family can share gift
                ideas for birthdays, holidays, and special occasions.
              </p>
              <p className="text-xs text-[#8896A4] flex items-center gap-2 pt-1">
                <HardDrive className="w-3.5 h-3.5 text-[#E5AE5D] shrink-0" aria-hidden="true" />
                <span>Saved locally on your own server · No cloud accounts or external tracking</span>
              </p>
            </div>

            <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#161B1F] border border-[#273038]">
              <img
                src={heroImageUrl}
                alt="Thoughtfully wrapped gift boxes in charcoal and linen paper beside a glowing candle on a dark oak table"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Right Admin Setup Form */}
          <div className="lg:col-span-6 flex items-center">
            <div className="w-full bg-[#161B1F] border border-[#273038] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="space-y-1 pb-4 border-b border-[#242D35]">
                <h2
                  className="text-2xl font-semibold text-[#F3F5F7]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Create Admin Account
                </h2>
                <p className="text-xs text-[#8896A4]">
                  Prices are shown in GBP (£). This first-time setup locks automatically once saved.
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
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
                  />
                </div>

                <div>
                  <label htmlFor="setup-username" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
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
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="setup-pin" className="block text-xs font-medium text-[#C3CDD6]">
                        Admin PIN (4–8 digits)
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

                  <div>
                    <label
                      htmlFor="setup-confirm-pin"
                      className="block text-xs font-medium text-[#C3CDD6] mb-1.5"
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
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#647382] focus:border-[#D99B43]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="setup-bio" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                    Sizing &amp; Gift Notes (optional)
                  </label>
                  <textarea
                    id="setup-bio"
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="e.g. Jumper size M, UK shoe 9, loves specialty coffee and vinyl"
                    maxLength={260}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43] resize-none"
                  />
                </div>

                <p className="text-xs text-[#8896A4] flex items-start gap-2 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#E5AE5D]" aria-hidden="true" />
                  <span>
                    As admin, you can add or remove accounts, reset forgotten PINs, fix wishlist
                    items, and clear accidental claims for anyone.
                  </span>
                </p>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-5 text-sm font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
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
