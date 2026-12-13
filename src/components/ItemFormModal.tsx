import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import type { Category, PriorityLevel, WishlistItem } from '../types';
import { api } from '../lib/api';

interface ItemFormModalProps {
  categories: Category[];
  editingItem: WishlistItem | null;
  allowCreateCategory?: boolean;
  onClose: () => void;
  onSaved: () => void;
  onCategoryCreated: (category: Category) => void;
}

export function ItemFormModal({
  categories,
  editingItem,
  allowCreateCategory = true,
  onClose,
  onSaved,
  onCategoryCreated,
}: ItemFormModalProps) {
  const [title, setTitle] = useState(editingItem?.title ?? '');
  const [categoryId, setCategoryId] = useState<string>(editingItem?.categoryId ?? (categories[0]?.id ?? ''));
  const [priority, setPriority] = useState<PriorityLevel>(editingItem?.priority ?? 2);
  const [priceText, setPriceText] = useState(
    editingItem?.priceCents !== null && editingItem?.priceCents !== undefined
      ? (editingItem.priceCents / 100).toFixed(editingItem.priceCents % 100 === 0 ? 0 : 2)
      : ''
  );
  const [storeName, setStoreName] = useState(editingItem?.storeName ?? '');
  const [storeUrl, setStoreUrl] = useState(editingItem?.storeUrl ?? '');
  const [imageUrl, setImageUrl] = useState(editingItem?.imageUrl ?? '');
  const [description, setDescription] = useState(editingItem?.description ?? '');

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setCategoryError('Enter at least 2 characters.');
      return;
    }
    setCategoryError('');
    setCreatingCategory(true);
    try {
      const res = await api.createCategory(trimmed);
      onCategoryCreated(res.category);
      setCategoryId(res.category.id);
      setNewCategoryName('');
      setAddingCategory(false);
    } catch (err) {
      setCategoryError(err instanceof Error ? err.message : 'Could not create category.');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    let priceCents: number | null = null;
    if (priceText.trim() !== '') {
      const cleaned = priceText.replace(/[^0-9.]/g, '');
      const parsed = Number(cleaned);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError('Please enter a valid price amount.');
        return;
      }
      priceCents = Math.round(parsed * 100);
    }

    setSubmitting(true);
    try {
      const payload = {
        title,
        categoryId: categoryId || null,
        description,
        priceCents,
        storeName,
        storeUrl,
        imageUrl,
        priority,
      };
      if (editingItem) {
        await api.updateItem(editingItem.id, payload);
      } else {
        await api.createItem(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save gift item.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
    >
      <div className="w-full max-w-xl bg-[#161B1F] border border-[#273038] rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#242D35]">
          <h2
            id="item-form-title"
            className="text-xl font-semibold text-[#F3F5F7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {editingItem ? 'Edit gift idea' : 'Add a gift idea'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5] bg-[#2B1418] border border-[#5C232C] rounded-lg"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="item-title" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
              Gift Name
            </label>
            <input
              id="item-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Merino Wool Crewneck Jumper"
              maxLength={120}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="item-category" className="block text-xs font-medium text-[#C3CDD6]">
                  Category
                </label>
                {allowCreateCategory && (
                  <button
                    type="button"
                    onClick={() => setAddingCategory((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#E5AE5D] hover:underline"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    New Category
                  </button>
                )}
              </div>
              <select
                id="item-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] focus:border-[#D99B43]"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="item-price" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                Approximate Price (GBP £)
              </label>
              <input
                id="item-price"
                type="text"
                inputMode="decimal"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder="e.g. 45.00"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:font-sans placeholder:text-[#647382] focus:border-[#D99B43]"
              />
            </div>
          </div>

          {addingCategory && (
            <div className="p-3.5 bg-[#12161A] border border-[#273038] rounded-xl space-y-2">
              <label htmlFor="quick-category" className="block text-xs font-medium text-[#C3CDD6]">
                Create a new category
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="quick-category"
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Board Games, Kitchen, Outdoors"
                  maxLength={40}
                  className="flex-1 px-3 py-2 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382]"
                />
                <button
                  type="button"
                  disabled={creatingCategory}
                  onClick={handleCreateCategory}
                  className="px-3.5 py-2 text-xs font-semibold text-[#0E1113] bg-[#D99B43] hover:bg-[#E3AB59] rounded-lg whitespace-nowrap disabled:opacity-50"
                >
                  {creatingCategory ? 'Adding...' : 'Add'}
                </button>
              </div>
              {categoryError && <p className="text-xs text-[#FCA5A5]">{categoryError}</p>}
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-[#C3CDD6] mb-1.5">Priority Rating</span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0E1113] border border-[#242D35] rounded-lg">
              {([3, 2, 1] as PriorityLevel[]).map((level) => {
                const label = level === 3 ? 'Top Wish' : level === 2 ? 'Really Want' : 'Nice to Have';
                const active = priority === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? level === 3
                          ? 'bg-[#222B33] text-[#F28B82]'
                          : level === 2
                            ? 'bg-[#222B33] text-[#E5AE5D]'
                            : 'bg-[#222B33] text-[#F3F5F7]'
                        : 'text-[#8896A4] hover:text-[#F3F5F7]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="item-store-name" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                Store or Brand
              </label>
              <input
                id="item-store-name"
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. John Lewis, Waterstones, Local Shop"
                maxLength={80}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
              />
            </div>

            <div>
              <label htmlFor="item-store-url" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
                Website Link (optional)
              </label>
              <input
                id="item-store-url"
                type="url"
                value={storeUrl}
                onChange={(e) => setStoreUrl(e.target.value)}
                placeholder="https://example.co.uk/product"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="item-description" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
              Description, Size &amp; Colour Notes
            </label>
            <textarea
              id="item-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include preferred size, colour, edition, or occasion notes."
              maxLength={600}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43] resize-none"
            />
          </div>

          <div>
            <label htmlFor="item-image-url" className="block text-xs font-medium text-[#C3CDD6] mb-1.5">
              Product Image URL (optional)
            </label>
            <input
              id="item-image-url"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... (leave blank for a clean typographic card)"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0E1113] border border-[#2D3842] rounded-lg text-[#F3F5F7] placeholder:text-[#647382] focus:border-[#D99B43]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#242D35]">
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
              {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Add to Wishlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
