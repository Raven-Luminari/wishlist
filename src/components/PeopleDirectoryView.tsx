import { ArrowRight, UserPlus } from 'lucide-react';
import type { AuthUser, PublicUser } from '../types';

interface PeopleDirectoryViewProps {
  users: PublicUser[];
  currentUser: AuthUser | null;
  onSelectUser: (username: string) => void;
  onCreateAccount: () => void;
}

export function PeopleDirectoryView({
  users,
  currentUser,
  onSelectUser,
  onCreateAccount,
}: PeopleDirectoryViewProps) {
  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#242D35]">
        <div className="space-y-1">
          <h2
            className="text-3xl font-semibold text-[#F3F5F7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Friends &amp; Family
          </h2>
          <p className="text-sm text-[#A3B0BC]">
            Everyone&apos;s wishlists in one private spot — pick a person to browse gift ideas for
            birthdays, holidays, or any occasion.
          </p>
        </div>

        {!currentUser && (
          <button
            type="button"
            onClick={onCreateAccount}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Your Wishlist
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {users.map((person) => {
          const isMe = currentUser?.id === person.id;
          return (
            <div
              key={person.id}
              className="flex flex-col bg-[#161B1F] border border-[#273038] rounded-xl p-6 space-y-4 hover:border-[#34404A] transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#8896A4]">
                  <span className="font-mono">@{person.username}</span>
                  {isMe && (
                    <>
                      <span aria-hidden="true" className="text-[#414F5C]">
                        ·
                      </span>
                      <span className="font-medium text-[#E5AE5D]">Your list</span>
                    </>
                  )}
                  {person.wishlistPrivate && (
                    <>
                      <span aria-hidden="true" className="text-[#414F5C]">
                        ·
                      </span>
                      <span className="font-medium text-[#F28B82]">Private draft</span>
                    </>
                  )}
                </div>
                <h3
                  className="text-xl font-semibold text-[#F3F5F7]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {person.displayName}
                </h3>
              </div>

              <p className="text-sm text-[#A3B0BC] leading-relaxed flex-1">
                {person.bio || 'No sizing or preference notes added yet.'}
              </p>

              <div className="pt-4 border-t border-[#222A31] flex items-center justify-between gap-3">
                <div className="text-xs text-[#8896A4] font-mono tabular-nums">
                  <span>{person.itemCount} wishes</span>
                  {!isMe && (
                    <>
                      <span className="mx-1.5 text-[#414F5C]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#6EE7B7] font-medium">
                        {person.availableCount} available
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectUser(person.username)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5AE5D] hover:text-[#F0C17B] whitespace-nowrap shrink-0"
                >
                  Open List
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
