import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  Edit3,
  ImagePlus,
  Layers,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useAddonMutations, useProductMutations } from '@/hooks/useAdminMutations';
import {
  type AdminProductItem,
  useAdminAddonsQuery,
  useAdminCategoriesQuery,
  useAdminProductsQuery,
} from '@/hooks/useAdminQueries';
import { uploadProductImageToStorage } from '@/lib/apiClient';
import { addonFormSchema, addonGroupFormSchema, productFormSchema } from '@/schemas/adminSchemas';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import { toast } from '@/stores/toastStore';

interface DraftVariantRow {
  portionKey: 'half' | 'full' | 'single';
  label: string;
  priceRupees: string;
  isDefault: boolean;
}

export function MenuPage() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);

  const [tab, setTab] = useState<'products' | 'addons'>('products');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const { data: categories = [] } = useAdminCategoriesQuery(selectedBrandId);
  const { data: products = [], isLoading, error, refetch } = useAdminProductsQuery(selectedBrandId);
  const { data: addonsData } = useAdminAddonsQuery(selectedBrandId);

  const { createProduct, updateProduct, archiveProduct, updateVariantPrice } =
    useProductMutations(selectedBrandId);
  const { createAddonGroup, createAddon, deleteAddon } = useAddonMutations(selectedBrandId);

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProductItem | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isVeg, setIsVeg] = useState(true);
  const [prepTimeMins, setPrepTimeMins] = useState('20');
  const [variants, setVariants] = useState<DraftVariantRow[]>([
    { portionKey: 'full', label: 'Full Plate', priceRupees: '250', isDefault: true },
  ]);
  const [selectedAddonGroupIds, setSelectedAddonGroupIds] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Add-on dialog forms
  const [groupName, setGroupName] = useState('');
  const [addonGroupId, setAddonGroupId] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonPrice, setAddonPrice] = useState('40');

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => !p.is_archived)
      .filter((p) => (categoryFilter === 'all' ? true : p.category_id === categoryFilter))
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      );
  }, [products, search, categoryFilter]);

  const productsByCategory = useMemo(() => {
    const groups: Array<{
      categoryId: string;
      categoryName: string;
      items: AdminProductItem[];
    }> = [];
    const seenCatIds = new Set<string>();

    const sortedCats = [...categories].sort((a, b) => a.sort_order - b.sort_order);
    for (const cat of sortedCats) {
      const items = filteredProducts
        .filter((p) => p.category_id === cat.id)
        .sort((a, b) => a.name.localeCompare(b.name));
      if (items.length > 0) {
        groups.push({ categoryId: cat.id, categoryName: cat.name, items });
        seenCatIds.add(cat.id);
      }
    }

    const uncategorized = filteredProducts.filter((p) => !seenCatIds.has(p.category_id));
    if (uncategorized.length > 0) {
      groups.push({ categoryId: 'other', categoryName: 'Other Dishes', items: uncategorized });
    }

    return groups;
  }, [categories, filteredProducts]);

  const openCreateProduct = () => {
    setEditingProduct(null);
    setSku('');
    setName('');
    setCategoryId(categories[0]?.id ?? '');
    setDescription('');
    setImageUrl('');
    setIsVeg(true);
    setPrepTimeMins('20');
    setVariants([{ portionKey: 'full', label: 'Full Plate', priceRupees: '250', isDefault: true }]);
    setSelectedAddonGroupIds([]);
    setFormError(null);
    setProductDialogOpen(true);
  };

  const openEditProduct = (product: AdminProductItem) => {
    setEditingProduct(product);
    setSku(product.sku);
    setName(product.name);
    setCategoryId(product.category_id);
    setDescription(product.description ?? '');
    setImageUrl(product.image_url ?? '');
    setIsVeg(product.is_veg);
    setPrepTimeMins(String(product.prep_time_mins ?? 20));
    setVariants(
      product.variants.length > 0
        ? product.variants.map((v) => ({
            portionKey: v.portion_key,
            label: v.label,
            priceRupees: String(Math.round(v.price_paise / 100)),
            isDefault: v.is_default,
          }))
        : [{ portionKey: 'full', label: 'Full Plate', priceRupees: '250', isDefault: true }]
    );
    setSelectedAddonGroupIds(product.addon_group_ids ?? []);
    setFormError(null);
    setProductDialogOpen(true);
  };

  const handleImageFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedBrandId) return;
    setUploadingImg(true);
    try {
      const publicUrl = await uploadProductImageToStorage(
        selectedBrandId,
        (editingProduct?.id ?? sku) || 'draft',
        file
      );
      setImageUrl(publicUrl);
      toast.success('Image Uploaded', 'Stored in Supabase product-images bucket.');
    } catch (err) {
      toast.error('Upload Error', err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = productFormSchema.safeParse({
      categoryId,
      sku,
      name,
      description,
      imageUrl: imageUrl.trim() || undefined,
      isVeg,
      prepTimeMins,
      variants,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid product configuration.');
      return;
    }
    setFormError(null);

    const payloadVariants = parsed.data.variants.map((v, idx) => ({
      portionKey: v.portionKey,
      label: v.label,
      pricePaise: Math.round(v.priceRupees * 100),
      isDefault: v.isDefault || idx === 0,
    }));

    if (editingProduct) {
      await updateProduct.mutateAsync({
        productId: editingProduct.id,
        patch: {
          categoryId: parsed.data.categoryId,
          sku: parsed.data.sku,
          name: parsed.data.name,
          description: parsed.data.description,
          imageUrl: parsed.data.imageUrl || null,
          isVeg: parsed.data.isVeg,
          prepTimeMins: parsed.data.prepTimeMins,
          variants: payloadVariants,
          addonGroupIds: selectedAddonGroupIds,
        },
      });
    } else {
      await createProduct.mutateAsync({
        categoryId: parsed.data.categoryId,
        sku: parsed.data.sku,
        name: parsed.data.name,
        description: parsed.data.description,
        imageUrl: parsed.data.imageUrl || null,
        isVeg: parsed.data.isVeg,
        prepTimeMins: parsed.data.prepTimeMins,
        isBestseller: false,
        isChefSpecial: false,
        isSpicy: false,
        variants: payloadVariants,
        addonGroupIds: selectedAddonGroupIds,
      });
    }
    setProductDialogOpen(false);
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = addonGroupFormSchema.safeParse({ name: groupName });
    if (!parsed.success) {
      toast.error('Invalid Group', parsed.error.issues[0]?.message ?? 'Check group name.');
      return;
    }
    await createAddonGroup.mutateAsync(parsed.data);
    setGroupName('');
  };

  const handleCreateAddon = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = addonFormSchema.safeParse({
      addonGroupId: addonGroupId || addonsData?.addonGroups[0]?.id,
      name: addonName,
      priceRupees: addonPrice,
      isVeg: true,
    });
    if (!parsed.success) {
      toast.error('Invalid Add-on', parsed.error.issues[0]?.message ?? 'Check add-on fields.');
      return;
    }
    await createAddon.mutateAsync({
      addonGroupId: parsed.data.addonGroupId,
      name: parsed.data.name,
      pricePaise: Math.round(parsed.data.priceRupees * 100),
      isVeg: parsed.data.isVeg,
    });
    setAddonName('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu & Pricing"
        description={`Products, portions/variants, prices, images, and add-ons for ${selectedBrandName ?? 'selected brand'}.`}
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <Button
              type="button"
              size="sm"
              variant={tab === 'products' ? 'default' : 'outline'}
              onClick={() => setTab('products')}
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Dishes ({filteredProducts.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'addons' ? 'default' : 'outline'}
              onClick={() => setTab('addons')}
            >
              <Layers className="h-3.5 w-3.5" />
              Add-ons
            </Button>
            {tab === 'products' && (
              <Button
                type="button"
                size="sm"
                onClick={openCreateProduct}
                disabled={isMock || !selectedBrandId || categories.length === 0}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </Button>
            )}
          </div>
        }
      />

      {isMock && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-muted-foreground">
          Connect Supabase Auth and Central Express Backend to perform live Product, Variant, Add-on, and Image writes.
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span>{error instanceof Error ? error.message : 'Failed to load catalog.'}</span>
          <Button type="button" size="xs" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      {tab === 'products' ? (
        <>
          <Card>
            <CardContent className="grid gap-3 pt-6 sm:grid-cols-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes by name or SKU..."
                leadingIcon={<Search className="h-4 w-4" />}
              />
              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="space-y-3 p-6">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={UtensilsCrossed}
                    title="No menu items yet"
                    description={
                      categories.length === 0
                        ? 'Create a category first in Categories, then add dishes here.'
                        : 'Add your first dish with Half/Full variants and pricing.'
                    }
                  />
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {productsByCategory.map((group) => (
                    <div key={group.categoryId}>
                      <div className="flex items-center justify-between bg-subtle/60 px-4 py-2.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                          {group.categoryName}
                        </span>
                        <Badge variant="outline" className="text-[11px]">
                          {group.items.length} {group.items.length === 1 ? 'dish' : 'dishes'}
                        </Badge>
                      </div>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Dish</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Variants & Price</TableHead>
                            <TableHead>Dietary</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.items.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  {item.image_url ? (
                                    <img
                                      src={item.image_url}
                                      alt={item.name}
                                      className="h-10 w-10 rounded-lg border border-border object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-subtle text-xs text-muted-foreground">
                                      <UtensilsCrossed className="h-4 w-4" />
                                    </div>
                                  )}
                                  <div>
                                    <p className="font-medium text-foreground">{item.name}</p>
                                    <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {categoryNameById.get(item.category_id) ?? '—'}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.variants.map((v) => (
                                    <button
                                      key={v.id}
                                      type="button"
                                      title="Click to update price"
                                      onClick={() => {
                                        const nextRupees = Math.round(v.price_paise / 100);
                                        const entered = window.prompt(
                                          `Update price in INR for "${item.name} (${v.label})":`,
                                          String(nextRupees)
                                        );
                                        if (entered !== null && !Number.isNaN(Number(entered))) {
                                          void updateVariantPrice.mutateAsync({
                                            variantId: v.id,
                                            pricePaise: Math.max(0, Math.round(Number(entered) * 100)),
                                          });
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 rounded-md border border-border bg-subtle/60 px-2 py-0.5 text-xs hover:bg-subtle"
                                    >
                                      <span className="capitalize">{v.portion_key}:</span>
                                      <span className="font-semibold">₹{Math.round(v.price_paise / 100)}</span>
                                    </button>
                                  ))}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant={item.is_veg ? 'success' : 'destructive'}>
                                  {item.is_veg ? 'Veg' : 'Non-Veg'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => openEditProduct(item)}
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    className="text-destructive"
                                    onClick={() => void archiveProduct.mutateAsync(item.id)}
                                  >
                                    <Archive className="h-3 w-3" />
                                    Archive
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Add-on Groups</CardTitle>
              <CardDescription>Create modifier groups attached to dishes (e.g. Raita, Extra Toppings).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={(e) => void handleCreateGroup(e)} className="flex gap-2">
                <Input
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="New add-on group name..."
                />
                <Button type="submit" size="sm" loading={createAddonGroup.isPending} disabled={isMock}>
                  Add Group
                </Button>
              </form>
              <div className="space-y-2">
                {(addonsData?.addonGroups ?? []).map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{g.name}</span>
                    <span className="text-muted-foreground">
                      min {g.min_select} / max {g.max_select}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add-on Options</CardTitle>
              <CardDescription>Paid extras & customizations inside groups.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={(e) => void handleCreateAddon(e)} className="grid gap-2 sm:grid-cols-3">
                <Select
                  value={addonGroupId || addonsData?.addonGroups[0]?.id || ''}
                  onChange={(e) => setAddonGroupId(e.target.value)}
                >
                  {(addonsData?.addonGroups ?? []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
                <Input
                  value={addonName}
                  onChange={(e) => setAddonName(e.target.value)}
                  placeholder="Add-on name"
                />
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(e.target.value)}
                    placeholder="₹"
                  />
                  <Button type="submit" size="sm" loading={createAddon.isPending} disabled={isMock}>
                    Add
                  </Button>
                </div>
              </form>
              <div className="space-y-2">
                {(addonsData?.addons ?? []).map((addon) => (
                  <div
                    key={addon.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium">{addon.name}</p>
                      <p className="text-muted-foreground">₹{Math.round(addon.price_paise / 100)}</p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => void deleteAddon.mutateAsync(addon.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      <Dialog open={productDialogOpen} onOpenChange={setProductDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              Brand-isolated catalog entry with portion pricing and Supabase Storage image support.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveProduct(e)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Dish Name" htmlFor="prod-name" required>
                <Input id="prod-name" value={name} onChange={(e) => setName(e.target.value)} />
              </FormField>
              <FormField label="SKU" htmlFor="prod-sku" required>
                <Input id="prod-sku" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="TBH-DUM-01" />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Category" htmlFor="prod-cat" required>
                <Select id="prod-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Prep Time (mins)" htmlFor="prod-prep">
                <Input
                  id="prod-prep"
                  type="number"
                  min={1}
                  value={prepTimeMins}
                  onChange={(e) => setPrepTimeMins(e.target.value)}
                />
              </FormField>
            </div>

            <FormField label="Description" htmlFor="prod-desc">
              <Textarea
                id="prod-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <FormField label="Product Image URL" htmlFor="prod-img">
                <Input
                  id="prod-img"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or upload image"
                />
              </FormField>
              <div className="flex items-end">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-subtle px-3 text-xs font-medium hover:bg-muted">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingImg ? 'Uploading...' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingImg}
                    onChange={(e) => void handleImageFileUpload(e)}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">Portions & Prices (₹)</p>
                {variants.length < 3 && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      const unused = (['half', 'full', 'single'] as const).find(
                        (k) => !variants.some((v) => v.portionKey === k)
                      );
                      if (unused) {
                        setVariants((prev) => [
                          ...prev,
                          {
                            portionKey: unused,
                            label: unused === 'half' ? 'Half Plate' : unused === 'full' ? 'Full Plate' : 'Single',
                            priceRupees: '190',
                            isDefault: false,
                          },
                        ]);
                      }
                    }}
                  >
                    + Add Variant
                  </Button>
                )}
              </div>
              {variants.map((v, idx) => (
                <div key={v.portionKey} className="grid gap-2 sm:grid-cols-3">
                  <Select
                    value={v.portionKey}
                    onChange={(e) => {
                      const nextKey = e.target.value as 'half' | 'full' | 'single';
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, portionKey: nextKey } : row))
                      );
                    }}
                  >
                    <option value="half">Half</option>
                    <option value="full">Full</option>
                    <option value="single">Single</option>
                  </Select>
                  <Input
                    value={v.label}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                      )
                    }
                    placeholder="Label"
                  />
                  <Input
                    type="number"
                    min={0}
                    value={v.priceRupees}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, priceRupees: e.target.value } : row))
                      )
                    }
                    placeholder="Price (₹)"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={isVeg}
                  onChange={(e) => setIsVeg(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Vegetarian Dish
              </label>
            </div>

            {formError && <p className="text-xs text-destructive">{formError}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProductDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createProduct.isPending || updateProduct.isPending}>
                {editingProduct ? 'Save Changes' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
