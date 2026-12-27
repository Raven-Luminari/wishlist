import { ArrowRight, Plus } from 'lucide-react';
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
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#242D35]">
        <div className="space-y-1">
          <h2
            className="text-2xl sm:text-3xl font-semibold text-[#F3F5F7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Everyone&apos;s Lists
          </h2>
          <p className="text-sm text-[#A3B0BC]">
            Pick someone to see what they&apos;d love.
          </p>
        </div>

        {!currentUser && (
          <button
            type="button"
            onClick={onCreateAccount}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Start Your List
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {users.map((person) => {
          const isMe = currentUser?.id === person.id;
          const initial = person.displayName.trim().charAt(0).toUpperCase() || '?';
          return (
            <button
              key={person.id}
              type="button"
              onClick={() => onSelectUser(person.username)}
              className="group flex flex-col text-left bg-[#161B1F] border border-[#273038] rounded-xl p-5 space-y-4 hover:border-[#3A4754] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#1F272E] border border-[#2D3842] flex items-center justify-center text-sm font-semibold text-[#E5AE5D] shrink-0">
                  {initial}
                </div>
                <div className="min-w-0">
                  <h3
                    className="text-lg font-semibold text-[#F3F5F7] group-hover:text-[#E5AE5D] transition-colors truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {person.displayName}
                  </h3>
                  {(isMe || person.wishlistPrivate) && (
                    <div className="flex items-center gap-2 text-xs">
                      {isMe && <span className="font-medium text-[#E5AE5D]">Your list</span>}
                      {isMe && person.wishlistPrivate && (
                        <span aria-hidden="true" className="text-[#414F5C]">
                          ·
                        </span>
                      )}
                      {person.wishlistPrivate && (
                        <span className="font-medium text-[#F28B82]">Hidden draft</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {person.bio && (
                <p className="text-sm text-[#A3B0BC] leading-relaxed line-clamp-2">{person.bio}</p>
              )}

              <div className="mt-auto pt-3.5 border-t border-[#222A31] flex items-center justify-between gap-3 w-full">
                <div className="text-xs text-[#8896A4] font-mono tabular-nums">
                  <span>
                    {person.itemCount} {person.itemCount === 1 ? 'gift' : 'gifts'}
                  </span>
                  {!isMe && (
                    <>
                      <span className="mx-1.5 text-[#414F5C]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#6EE7B7] font-medium">
                        {person.availableCount} left
                      </span>
                    </>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#E5AE5D] whitespace-nowrap shrink-0">
                  View
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
