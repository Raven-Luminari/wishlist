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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div className="space-y-1">
          <h2
            className="text-3xl font-semibold text-[#111827]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Friends &amp; Family Directory
          </h2>
          <p className="text-sm text-[#525C6A]">
            Everyone&apos;s Christmas wishlists in one place — pick a person to browse and claim
            gifts.
          </p>
        </div>

        {!currentUser && (
          <button
            type="button"
            onClick={onCreateAccount}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#14533C] hover:bg-[#0F422F] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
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
              className="flex flex-col bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <span className="font-mono">@{person.username}</span>
                  {isMe && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#14533C]">Your list</span>
                    </>
                  )}
                  {person.wishlistPrivate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#9F1D35]">Private draft</span>
                    </>
                  )}
                </div>
                <h3
                  className="text-xl font-semibold text-[#111827]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {person.displayName}
                </h3>
              </div>

              <p className="text-sm text-[#525C6A] leading-relaxed flex-1">
                {person.bio || 'No sizing or preference notes added yet.'}
              </p>

              <div className="pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
                <div className="text-xs text-[#525C6A] font-mono tabular-nums">
                  <span>{person.itemCount} wishes</span>
                  {!isMe && (
                    <>
                      <span className="mx-1.5 text-[#CBD5E1]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#14533C] font-medium">
                        {person.availableCount} available
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectUser(person.username)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14533C] hover:text-[#0F422F] whitespace-nowrap shrink-0"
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
