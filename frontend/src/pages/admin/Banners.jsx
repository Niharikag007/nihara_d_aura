import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  ArrowUpDown,
  ExternalLink,
} from 'lucide-react';
import adminApi from '../../api/adminApi';
import useAdminStore from '../../store/useAdminStore';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/admin/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { resolveImageUrl } from '../../utils/imageUrl';

const EMPTY_FORM = {
  title: '',
  subtitle: '',
  tag: 'FEATURED COLLECTION',
  badge: '',
  image: '',
  primaryCtaText: 'Shop Now',
  primaryCtaLink: '/products',
  secondaryCtaText: '',
  secondaryCtaLink: '/book',
  order: 0,
  isActive: true,
};

export default function Banners() {
  const { darkMode, products } = useAdminStore();
  const { showToast } = useToast();

  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [errors, setErrors] = useState({});

  const loadBanners = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getBanners();
      setBanners(res.banners || []);
    } catch (err) {
      showToast(err.message || 'Failed to load banners', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, order: banners.length });
    setImageFile(null);
    setImagePreview('');
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (banner) => {
    setEditing(banner);
    setForm({
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      tag: banner.tag || 'FEATURED COLLECTION',
      badge: banner.badge || '',
      image: banner.image || '',
      primaryCtaText: banner.primaryCtaText || 'Shop Now',
      primaryCtaLink: banner.primaryCtaLink || '/products',
      secondaryCtaText: banner.secondaryCtaText || '',
      secondaryCtaLink: banner.secondaryCtaLink || '/book',
      order: banner.order ?? 0,
      isActive: banner.isActive !== false,
    });
    setImageFile(null);
    setImagePreview(resolveImageUrl(banner.image) || banner.image || '');
    setErrors({});
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ''));
    reader.readAsDataURL(file);
    setErrors((prev) => ({ ...prev, image: '' }));
  };

  const handlePickProduct = (productId) => {
    if (!productId) return;
    const prod = products.find((p) => String(p.id) === String(productId));
    if (!prod) return;
    const prodImg = prod.image || (Array.isArray(prod.images) && prod.images[0]) || '';
    setForm((prev) => ({
      ...prev,
      title: prev.title || prod.name,
      subtitle: prev.subtitle || prod.description || `Explore ${prod.name} from Nihara D'Aura.`,
      image: prodImg,
      primaryCtaText: 'Shop Product',
      primaryCtaLink: `/products/${prod.id}`,
    }));
    setImageFile(null);
    setImagePreview(resolveImageUrl(prodImg) || prodImg);
    setErrors((prev) => ({ ...prev, image: '' }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Enter a banner title.';
    if (!imageFile && !form.image.trim()) {
      nextErrors.image = 'Upload a banner image or provide an image URL/path.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      let payload;
      if (imageFile) {
        payload = new FormData();
        payload.append('title', form.title.trim());
        payload.append('subtitle', form.subtitle.trim());
        payload.append('tag', form.tag.trim() || 'FEATURED COLLECTION');
        payload.append('badge', form.badge.trim());
        payload.append('primaryCtaText', form.primaryCtaText.trim() || 'Shop Now');
        payload.append('primaryCtaLink', form.primaryCtaLink.trim() || '/products');
        payload.append('secondaryCtaText', form.secondaryCtaText.trim());
        payload.append('secondaryCtaLink', form.secondaryCtaLink.trim() || '/book');
        payload.append('order', String(Number(form.order) || 0));
        payload.append('isActive', String(Boolean(form.isActive)));
        payload.append('image', imageFile);
      } else {
        payload = {
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          tag: form.tag.trim() || 'FEATURED COLLECTION',
          badge: form.badge.trim(),
          image: form.image.trim(),
          primaryCtaText: form.primaryCtaText.trim() || 'Shop Now',
          primaryCtaLink: form.primaryCtaLink.trim() || '/products',
          secondaryCtaText: form.secondaryCtaText.trim(),
          secondaryCtaLink: form.secondaryCtaLink.trim() || '/book',
          order: Number(form.order) || 0,
          isActive: Boolean(form.isActive),
        };
      }

      if (editing) {
        await adminApi.updateBanner(editing.id, payload);
        showToast('Banner changes saved successfully!', 'success');
      } else {
        await adminApi.createBanner(payload);
        showToast('Banner added & saved successfully!', 'success');
      }
      setModalOpen(false);
      await loadBanners();
    } catch (err) {
      showToast(err.message || 'Failed to save banner', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (banner) => {
    try {
      await adminApi.updateBanner(banner.id, { isActive: !banner.isActive });
      showToast(banner.isActive ? 'Banner hidden from storefront' : 'Banner is now live', 'success');
      await loadBanners();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteBanner(deleting.id);
      showToast(`Deleted "${deleting.title}"`, 'success');
      setDeleting(null);
      await loadBanners();
    } catch (err) {
      showToast(err.message || 'Failed to delete banner', 'error');
    }
  };

  const handleSeedDefaults = async () => {
    setSaving(true);
    try {
      const res = await adminApi.seedDefaultBanners();
      showToast(res.message || 'Website banners imported!', 'success');
      setBanners(res.banners || []);
    } catch (err) {
      showToast(err.message || 'Failed to import default banners', 'error');
    } finally {
      setSaving(false);
    }
  };

  const surface = darkMode ? 'bg-[#1a1717] border-white/10' : 'bg-white border-[#e7dfd1]';
  const heading = darkMode ? 'text-white' : 'text-[#241b18]';
  const muted = darkMode ? 'text-stone-400' : 'text-stone-500';
  const fieldClass = `w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-amber-500 ${
    darkMode ? 'border-white/10 bg-black/20 text-white' : 'border-stone-200 bg-white text-stone-800'
  }`;

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#a67c37]">
            <ImageIcon className="h-3.5 w-3.5" /> Storefront Hero
          </p>
          <h1 className={`font-serif text-3xl font-semibold sm:text-4xl ${heading}`} style={{ fontFamily: '"Cormorant Garamond", serif' }}>
            Homepage Banners
          </h1>
          <p className={`mt-1 text-sm ${muted}`}>
            Upload your own product photos or promotional banners to showcase in the homepage hero slider.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b45b] to-[#b58a2a] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
        >
          <Plus className="h-4 w-4" /> Add Banner
        </button>
      </header>

      <div className={`rounded-2xl border p-4 text-xs sm:text-sm ${darkMode ? 'bg-amber-950/20 border-amber-500/20 text-amber-200' : 'bg-amber-50/70 border-amber-200 text-amber-900'}`}>
        <strong>Tip:</strong> When you have at least 1 <strong>Active</strong> banner here, the homepage hero slider displays your custom banners. If all custom banners are hidden or deleted, the default luxury slides are shown automatically.
      </div>

      {loading ? (
        <div className={`rounded-2xl border p-12 text-center ${surface}`}>
          <p className={`text-sm ${muted}`}>Loading banners...</p>
        </div>
      ) : banners.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center ${surface}`}>
          <ImageIcon className={`mx-auto mb-3 h-10 w-10 ${muted}`} />
          <p className={`text-sm font-medium ${heading}`}>No custom banners added yet</p>
          <p className={`mt-1 text-xs ${muted}`}>
            Click &ldquo;Add Banner&rdquo; to upload a new banner, or import your current 9 website banners so you can view and edit them directly.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleSeedDefaults}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                darkMode ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20' : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              Load Current Website Banners (9)
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {banners.map((banner) => {
            const imgSrc = resolveImageUrl(banner.image) || banner.image;
            return (
              <article key={banner.id} className={`flex flex-col overflow-hidden rounded-2xl border ${surface}`}>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone-900">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={banner.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-stone-400">
                      <ImageIcon className="h-8 w-8" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute left-3 top-3 flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      banner.isActive ? 'bg-emerald-500/90 text-white' : 'bg-stone-700/90 text-stone-200'
                    }`}>
                      {banner.isActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {banner.isActive ? 'Active' : 'Hidden'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white">
                      <ArrowUpDown className="h-3 w-3" /> Order: {banner.order ?? 0}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    {banner.tag && (
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">{banner.tag}</p>
                    )}
                    <h2 className="line-clamp-1 font-serif text-lg font-semibold">{banner.title}</h2>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div className="space-y-2">
                    {banner.subtitle && (
                      <p className={`line-clamp-2 text-xs ${muted}`}>{banner.subtitle}</p>
                    )}
                    <div className={`flex items-center gap-2 text-xs ${muted}`}>
                      <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 text-amber-600" />
                      <span className="truncate">
                        {banner.primaryCtaText || 'Shop Now'} → {banner.primaryCtaLink || '/products'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => toggleActive(banner)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        darkMode ? 'bg-white/5 text-stone-200 hover:bg-white/10' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      {banner.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {banner.isActive ? 'Hide' : 'Show'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(banner)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                          darkMode ? 'text-amber-300 hover:bg-white/10' : 'text-amber-700 hover:bg-amber-50'
                        }`}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(banner)}
                        aria-label={`Delete ${banner.title}`}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal with bottom Save Button */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Banner` : 'Add New Banner'}
        subtitle="Upload your product or promotional banner and save changes at the bottom."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Quick Pick From Product */}
          {products.length > 0 && (
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>
                Quick Fill from Existing Product (Optional)
              </label>
              <select
                defaultValue=""
                onChange={(e) => handlePickProduct(e.target.value)}
                className={fieldClass}
              >
                <option value="">-- Select a product to auto-fill image & link --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Image Upload & Preview */}
          <div className="space-y-2">
            <label className={`block text-xs font-semibold ${heading}`}>
              Banner Image <span className="font-normal text-stone-400">(Recommended landscape 1920x700)</span>
            </label>

            {imagePreview && (
              <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-900">
                <img src={imagePreview} alt="Banner preview" className="h-full w-full object-cover" />
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-600 hover:bg-amber-500/20">
                <Upload className="h-4 w-4" />
                {imageFile ? imageFile.name : 'Upload Image File'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                value={form.image}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({ ...form, image: val });
                  if (!imageFile) setImagePreview(resolveImageUrl(val) || val);
                }}
                placeholder="Or paste image URL /uploads/... or https://..."
                className={fieldClass}
              />
            </div>
            {errors.image && <p className="text-xs text-rose-500">{errors.image}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Banner Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Royal Kundan Bridal Set"
                className={fieldClass}
              />
              {errors.title && <p className="mt-1 text-xs text-rose-500">{errors.title}</p>}
            </div>

            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Top Tag</label>
              <input
                type="text"
                value={form.tag}
                onChange={(e) => setForm({ ...form, tag: e.target.value })}
                placeholder="e.g. FEATURED PRODUCT"
                className={fieldClass}
              />
            </div>
          </div>

          <div>
            <label className={`mb-1 block text-xs font-semibold ${heading}`}>Subtitle / Description</label>
            <textarea
              rows={2}
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="Short description shown below the banner title..."
              className={fieldClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Badge Text (Optional)</label>
              <input
                type="text"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                placeholder="e.g. New Arrival"
                className={fieldClass}
              />
            </div>
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Display Order</label>
              <input
                type="number"
                value={form.order}
                onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Primary Button Text</label>
              <input
                type="text"
                value={form.primaryCtaText}
                onChange={(e) => setForm({ ...form, primaryCtaText: e.target.value })}
                placeholder="Shop Now"
                className={fieldClass}
              />
            </div>
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Primary Button Link</label>
              <input
                type="text"
                value={form.primaryCtaLink}
                onChange={(e) => setForm({ ...form, primaryCtaLink: e.target.value })}
                placeholder="/products"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Secondary Button Text (Optional)</label>
              <input
                type="text"
                value={form.secondaryCtaText}
                onChange={(e) => setForm({ ...form, secondaryCtaText: e.target.value })}
                placeholder="e.g. Book Bridal Makeup"
                className={fieldClass}
              />
            </div>
            <div>
              <label className={`mb-1 block text-xs font-semibold ${heading}`}>Secondary Button Link</label>
              <input
                type="text"
                value={form.secondaryCtaLink}
                onChange={(e) => setForm({ ...form, secondaryCtaLink: e.target.value })}
                placeholder="/book"
                className={fieldClass}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
            />
            <span className={`text-sm font-medium ${heading}`}>
              Active (Show this banner on the homepage)
            </span>
          </label>

          {/* Bottom Save Button */}
          <div className="flex items-center justify-end gap-3 border-t border-stone-200/70 pt-4 dark:border-white/10">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
                darkMode ? 'bg-white/5 text-stone-300 hover:bg-white/10' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b45b] to-[#b58a2a] px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60"
            >
              {saving ? (
                <>Saving...</>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {editing ? 'Save Changes' : 'Save Banner'}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Delete banner?"
        description={deleting ? `This will permanently remove "${deleting.title}" from your banners.` : ''}
      />
    </section>
  );
}
