import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ImagePlus, Package, Pencil, Plus, Search, Tags, Trash2, X } from 'lucide-react';
import type { ShoppingCatalog, ShoppingProduct } from '../../../../DataBase/models.ts';
import { MAX_PRODUCT_GALLERY_IMAGES } from '../../../../DataBase/shoppingProductMedia.ts';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ActionMenu } from '../../components/ui/Dropdown';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../components/ui/Toast';
import { api } from '../../services/api';
import { prepareProductImage, PRODUCT_IMAGE_TYPES } from '../../utils/productImage';

const emptyDraft = { name: '', categoryId: '', description: '', price: '', originalPrice: '', stockQuantity: '0' };
const formatPrice = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const getErrorMessage = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;

export function ProductsPage() {
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<ShoppingCatalog | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dialog, setDialog] = useState<'product' | 'category' | 'product-category' | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [draft, setDraft] = useState(emptyDraft);
  const [categoryName, setCategoryName] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [thumbnail, setThumbnail] = useState('');
  const [thumbnailChanged, setThumbnailChanged] = useState(false);
  const [gallery, setGallery] = useState<string[]>();
  const [galleryChanged, setGalleryChanged] = useState(false);
  const [galleryError, setGalleryError] = useState('');
  const [galleryAttempt, setGalleryAttempt] = useState(0);
  const [preparingImages, setPreparingImages] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ShoppingProduct | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.getShoppingCatalog(controller.signal).then(result => {
      if (!controller.signal.aborted) setCatalog(result);
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(getErrorMessage(error, 'Could not load products.'));
    });
    return () => controller.abort();
  }, [loadAttempt]);

  useEffect(() => {
    if (!editingId) return;
    const controller = new AbortController();
    api.getProductGallery(editingId, controller.signal).then(result => {
      if (!controller.signal.aborted) setGallery(result);
    }).catch(error => {
      if (!controller.signal.aborted) setGalleryError(getErrorMessage(error, 'Could not load gallery photos.'));
    });
    return () => controller.abort();
  }, [editingId, galleryAttempt]);

  const categories = catalog?.categories ?? [];
  const categoryOptions = categories.map(category => ({ value: category.id, label: category.name }));
  const categoryNames = new Map(categories.map(category => [category.id, category.name]));
  const term = search.trim().toLowerCase();
  const products = catalog?.products.filter(product => (
    (!categoryFilter || product.categoryId === categoryFilter) &&
    (!term || [product.name, product.description, categoryNames.get(product.categoryId) ?? '']
      .some(value => value.toLowerCase().includes(term)))
  )) ?? [];

  const updateDraft = (key: keyof typeof emptyDraft, value: string) => setDraft(current => ({ ...current, [key]: value }));

  function openProduct(product?: ShoppingProduct) {
    setEditingId(product?.id);
    setDraft(product ? {
      ...product,
      price: String(product.price),
      originalPrice: product.originalPrice == null ? '' : String(product.originalPrice),
      stockQuantity: String(product.stockQuantity),
    } : emptyDraft);
    setThumbnail(product?.thumbnail ?? '');
    setThumbnailChanged(false);
    setGallery(product ? undefined : []);
    setGalleryChanged(false);
    setGalleryError('');
    setFormError('');
    setDialog('product');
  }

  function openCategory(fromProduct: boolean) {
    setCategoryName('');
    setFormError('');
    setDialog(fromProduct ? 'product-category' : 'category');
  }

  function closeDialog() {
    if (saving || preparingImages) return;
    setFormError('');
    if (dialog === 'product') setEditingId(undefined);
    setDialog(dialog === 'product-category' ? 'product' : null);
  }

  async function addImages(input: HTMLInputElement, isThumbnail: boolean) {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    setFormError('');
    if (!isThumbnail && files.length + (gallery?.length ?? 0) > MAX_PRODUCT_GALLERY_IMAGES) {
      setFormError(`You can add up to ${MAX_PRODUCT_GALLERY_IMAGES} gallery photos.`);
      return;
    }
    setPreparingImages(true);
    try {
      const images: string[] = [];
      for (const file of files) images.push(await prepareProductImage(file, isThumbnail));
      if (isThumbnail) {
        setThumbnail(images[0]);
        setThumbnailChanged(true);
      } else {
        setGallery(current => [...(current ?? []), ...images]);
        setGalleryChanged(true);
      }
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not prepare the selected images.'));
    } finally {
      setPreparingImages(false);
    }
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const category = await api.createProductCategory(categoryName.trim());
      setCatalog(current => current && {
        ...current,
        categories: [...current.categories, category].sort((a, b) => a.name.localeCompare(b.name)),
      });
      if (dialog === 'product-category') {
        updateDraft('categoryId', category.id);
        setDialog('product');
      } else {
        setDialog(null);
      }
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save the category.'));
    } finally {
      setSaving(false);
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || preparingImages) return;
    if (!editingId && !thumbnail) {
      setFormError('Choose a product thumbnail.');
      return;
    }
    const price = Number(draft.price);
    const originalPrice = draft.originalPrice === '' ? null : Number(draft.originalPrice);
    if (originalPrice !== null && originalPrice <= price) {
      setFormError('Original price must be greater than current price.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const product = await api.saveShoppingProduct({
        name: draft.name.trim(),
        categoryId: draft.categoryId,
        description: draft.description.trim(),
        price,
        originalPrice,
        stockQuantity: Number(draft.stockQuantity),
        thumbnail: thumbnailChanged ? thumbnail : undefined,
        gallery: galleryChanged ? gallery : undefined,
      }, editingId);
      setCatalog(current => current && {
        ...current,
        products: editingId ? current.products.map(item => item.id === editingId ? product : item) : [product, ...current.products],
      });
      setSearch('');
      setCategoryFilter('');
      setEditingId(undefined);
      setDialog(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save the product.'));
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await api.deleteShoppingProduct(deleteTarget.id);
      setCatalog(current => current && {
        ...current,
        products: current.products.filter(product => product.id !== deleteTarget.id),
      });
      setDeleteTarget(null);
      showToast('Product deleted.', 'success');
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not delete the product.'), 'error');
    } finally {
      setIsDeleting(false);
    }
  }

  const isProductForm = dialog === 'product';
  const columnClass = 'whitespace-nowrap px-5 py-3.5 text-left';

  return (
    <div className="space-y-5">
      <PageHeader title="Products" subtitle="Manage products, categories, prices, and stock." action={
        <>
          <Button type="button" variant="secondary" disabled={!catalog} onClick={() => openCategory(false)} leftIcon={<Tags size={16} />}>
            Add Category
          </Button>
          <Button type="button" variant="accent" disabled={!catalog} onClick={() => openProduct()} leftIcon={<Plus size={16} />}>
            Add Product
          </Button>
        </>
      } />

      <Card noPadding>
        <div className="grid gap-3 border-b border-[#D9DDE8] p-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-center dark:border-[#252B5C]">
          <Input type="search" aria-label="Search products" placeholder="Search products…" value={search}
            onChange={event => setSearch(event.target.value)} leftIcon={<Search size={16} />} />
          <Select aria-label="Filter by category" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}
            options={[{ value: '', label: 'All Categories' }, ...categoryOptions]} />
          {catalog && <p className="px-1 text-sm text-[#5F667A] dark:text-[#AEB4C7]" role="status">{products.length} {products.length === 1 ? 'product' : 'products'}</p>}
        </div>

        {loadError ? (
          <div className="space-y-3 p-5">
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{loadError}</p>
            <Button type="button" variant="secondary" onClick={() => { setLoadError(''); setLoadAttempt(attempt => attempt + 1); }}>Retry</Button>
          </div>
        ) : !catalog ? (
          <p role="status" className="p-5 text-sm text-[#5F667A] dark:text-[#AEB4C7]">Loading products…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F9FC] text-xs font-semibold uppercase tracking-wide text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                <tr>
                  {['Product', 'Category', 'Price (USD)', 'Stock', 'Actions'].map(label => (
                    <th key={label} scope="col" className={columnClass}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                {products.map(product => (
                  <tr key={product.id} className="hover:bg-[#F8F9FC] dark:hover:bg-[#101538]">
                    <td className="min-w-52 px-5 py-4">
                      <div className="flex items-center gap-3">
                        {product.thumbnail ? <img src={product.thumbnail} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" /> : (
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#F0F2F7] text-[#5F667A] dark:bg-[#252B5C] dark:text-[#AEB4C7]" aria-hidden="true"><Package size={18} /></span>
                        )}
                        <div className="min-w-0">
                          <p className="break-words font-semibold">{product.name}</p>
                          {product.description && <p className="mt-1 line-clamp-2 max-w-sm break-words text-xs text-[#5F667A] dark:text-[#AEB4C7]">{product.description}</p>}
                        </div>
                      </div>
                    </td>
                    <td className={columnClass}><span className="rounded-full bg-[#FFF1E6] px-2.5 py-1 text-xs font-medium text-[#994400] dark:bg-[#FF7817]/15 dark:text-[#FFAE75]">{categoryNames.get(product.categoryId)}</span></td>
                    <td className={columnClass}>
                      <span className="font-medium">{formatPrice.format(product.price)}</span>
                      {product.originalPrice != null && (
                        <s className="block text-xs text-[#5F667A] dark:text-[#AEB4C7]">
                          <span className="sr-only">Original price </span>{formatPrice.format(product.originalPrice)}
                        </s>
                      )}
                    </td>
                    <td className={columnClass}>{product.stockQuantity.toLocaleString('en-US')}</td>
                    <td className={columnClass}>
                      <ActionMenu floating actions={[
                        { label: 'Edit', icon: <Pencil size={16} />, onClick: () => openProduct(product) },
                        { label: 'Delete', icon: <Trash2 size={16} />, onClick: () => setDeleteTarget(product), variant: 'danger' },
                      ]} />
                    </td>
                  </tr>
                ))}
                {products.length === 0 && <tr><td colSpan={5}>
                  <EmptyState icon={<Package size={28} />} title={term || categoryFilter ? 'No matching products' : 'No products yet'}
                    description={term || categoryFilter ? 'Try another search or category.' : 'Add a product to get started.'} />
                </td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal isOpen={dialog !== null} onClose={closeDialog} maxWidth="lg"
        title={isProductForm ? (editingId ? 'Edit Product' : 'Add Product') : 'Add Category'}>
        <form className="space-y-4" onSubmit={isProductForm ? saveProduct : saveCategory}>
          <fieldset disabled={saving || preparingImages} className="min-w-0 space-y-4">
            {isProductForm ? (
              <>
                <Input label="Product Name" value={draft.name} maxLength={191} required placeholder="e.g. Cotton T-shirt" onChange={event => updateDraft('name', event.target.value)} />
                <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
                  <Select label="Category" value={draft.categoryId} required onChange={event => updateDraft('categoryId', event.target.value)}
                    options={[{ value: '', label: 'Select a category' }, ...categoryOptions]} />
                  <Button type="button" variant="secondary" className="h-11 shrink-0" onClick={() => openCategory(true)}>Add Category</Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Current Price (USD)" type="number" min="0" max="9999999999.99" step="0.01" required placeholder="0.00" value={draft.price} onChange={event => updateDraft('price', event.target.value)} />
                  <Input label="Original Price (USD)" type="number" min="0" max="9999999999.99" step="0.01" value={draft.originalPrice}
                    helperText="Optional. Leave blank when there’s no discount." onChange={event => updateDraft('originalPrice', event.target.value)} />
                </div>
                <Input label="Stock Quantity" type="number" min="0" max="4294967295" step="1" required value={draft.stockQuantity} onChange={event => updateDraft('stockQuantity', event.target.value)} />
                <Textarea label="Description (optional)" value={draft.description} maxLength={3000} placeholder="Describe the product" onChange={event => updateDraft('description', event.target.value)} />
                <div className="space-y-2 border-t border-[#D9DDE8] pt-4 dark:border-[#252B5C]">
                  <Input label="Thumbnail" type="file" accept={PRODUCT_IMAGE_TYPES}
                    helperText="Main product image. JPG, PNG, or WebP up to 8 MB."
                    onChange={event => void addImages(event.currentTarget, true)} />
                  {thumbnail && <img src={thumbnail} alt="Thumbnail preview" className="h-24 w-24 rounded-lg object-cover" />}
                </div>
                <div className="space-y-2">
                  {gallery !== undefined ? (
                    <>
                      <Input label="Gallery (optional)" type="file" accept={PRODUCT_IMAGE_TYPES} multiple
                        disabled={gallery.length >= MAX_PRODUCT_GALLERY_IMAGES}
                        helperText={`${gallery.length} of ${MAX_PRODUCT_GALLERY_IMAGES} photos. JPG, PNG, or WebP up to 8 MB each.`}
                        onChange={event => void addImages(event.currentTarget, false)} />
                      {gallery.length > 0 && <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {gallery.map((image, index) => <li key={index} className="relative">
                          <img src={image} alt={`Gallery photo ${index + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                          <button type="button" className="absolute right-1 top-1 rounded-full bg-[#151A46] p-1.5 text-white focus-visible:outline-2 focus-visible:outline-[#FF7817]"
                            aria-label={`Remove gallery photo ${index + 1}`} onClick={() => {
                              setGallery(current => current?.filter((_, i) => i !== index));
                              setGalleryChanged(true);
                            }}>
                            <X size={14} />
                          </button>
                        </li>)}
                      </ul>}
                    </>
                  ) : galleryError ? (
                    <div className="space-y-2">
                      <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{galleryError}</p>
                      <Button type="button" size="sm" variant="secondary" onClick={() => { setGalleryError(''); setGalleryAttempt(attempt => attempt + 1); }}>Retry Gallery</Button>
                    </div>
                  ) : <p role="status" className="text-sm">Loading gallery photos…</p>}
                </div>
              </>
            ) : (
              <Input label="Category Name" value={categoryName} maxLength={100} required placeholder="e.g. Clothing" onChange={event => setCategoryName(event.target.value)} />
            )}
          </fieldset>
          {formError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{formError}</p>}
          {preparingImages && <p role="status" className="flex items-center gap-2 text-sm"><ImagePlus size={16} /> Preparing images…</p>}
          <div className="flex justify-end gap-2 border-t border-[#D9DDE8] pt-4 dark:border-[#252B5C]">
            <Button type="button" variant="secondary" disabled={saving || preparingImages} onClick={closeDialog}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={preparingImages} isLoading={saving}>{isProductForm ? 'Save Product' : 'Save Category'}</Button>
          </div>
        </form>
      </Modal>
      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => { if (!isDeleting) setDeleteTarget(null); }}
        onConfirm={deleteProduct}
        title="Delete Product"
        message={`Remove “${deleteTarget?.name ?? ''}” from Products and the public shop? Existing orders will keep their product details.`}
        confirmText="Delete Product"
        isLoading={isDeleting}
      />
    </div>
  );
}
