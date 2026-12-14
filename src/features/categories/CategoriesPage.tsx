import { useMemo, useState, type FormEvent } from 'react';
import { Archive, Edit3, FolderTree, Plus, Search } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCategoryMutations } from '@/hooks/useAdminMutations';
import { type AdminCategoryItem, useAdminCategoriesQuery } from '@/hooks/useAdminQueries';
import { categoryFormSchema } from '@/schemas/adminSchemas';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function CategoriesPage() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);

  const { data: categories = [], isLoading, error, refetch } = useAdminCategoriesQuery(selectedBrandId);
  const { createCategory, updateCategory, archiveCategory } = useCategoryMutations(selectedBrandId);

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategoryItem | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q))
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [categories, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setSortOrder(String(categories.length + 1));
    setImageUrl('');
    setIsActive(true);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (cat: AdminCategoryItem) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setSortOrder(String(cat.sort_order));
    setImageUrl(cat.image_url ?? '');
    setIsActive(cat.is_active);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = categoryFormSchema.safeParse({
      name,
      slug: slug || slugify(name),
      sortOrder,
      imageUrl: imageUrl.trim() || undefined,
      isActive,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid category details.');
      return;
    }
    setFormError(null);

    if (editing) {
      await updateCategory.mutateAsync({
        categoryId: editing.id,
        patch: {
          name: parsed.data.name,
          slug: parsed.data.slug,
          sortOrder: parsed.data.sortOrder,
          imageUrl: parsed.data.imageUrl || null,
          isActive: parsed.data.isActive,
        },
      });
    } else {
      await createCategory.mutateAsync({
        name: parsed.data.name,
        slug: parsed.data.slug,
        sortOrder: parsed.data.sortOrder,
        imageUrl: parsed.data.imageUrl || null,
        isActive: parsed.data.isActive,
      });
    }
    setDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description={`Manage ${selectedBrandName ?? 'brand'} menu sections, sort order, and active visibility.`}
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <Button type="button" size="sm" onClick={openCreate} disabled={isMock || !selectedBrandId}>
              <Plus className="h-3.5 w-3.5" />
              New Category
            </Button>
          </div>
        }
      />

      {isMock && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-muted-foreground">
          Sign in with Supabase Auth and run the Central Backend (`VITE_CENTRAL_API_URL`) to persist real Category CRUD operations.
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span>{error instanceof Error ? error.message : 'Unable to load categories.'}</span>
          <Button type="button" size="xs" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      <Card>
        <CardContent className="pt-6">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories by name or slug..."
            leadingIcon={<Search className="h-4 w-4" />}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={FolderTree}
                title="No categories found"
                description="Create your first category for this brand to organize dishes and modifiers."
                actionLabel={!isMock ? 'Add Category' : undefined}
                onAction={!isMock ? openCreate : undefined}
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Sort Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-medium text-foreground">{cat.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{cat.slug}</TableCell>
                    <TableCell>{cat.sort_order}</TableCell>
                    <TableCell>
                      <Badge variant={cat.is_active ? 'success' : 'secondary'} dot>
                        {cat.is_active ? 'Active' : 'Hidden'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button type="button" size="xs" variant="outline" onClick={() => openEdit(cat)}>
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          className="text-destructive"
                          disabled={archiveCategory.isPending}
                          onClick={() => void archiveCategory.mutateAsync(cat.id)}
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
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'Create Category'}</DialogTitle>
            <DialogDescription>
              Brand-scoped to {selectedBrandName ?? selectedBrandId}. Validated on the central backend.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <FormField label="Category Name" htmlFor="cat-name" required>
              <Input
                id="cat-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!editing) setSlug(slugify(e.target.value));
                }}
                placeholder="e.g. Signature Dum Biryanis"
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Slug" htmlFor="cat-slug" required>
                <Input
                  id="cat-slug"
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  placeholder="signature-dum-biryanis"
                />
              </FormField>
              <FormField label="Sort Order" htmlFor="cat-sort">
                <Input
                  id="cat-sort"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Category Image URL (Optional)" htmlFor="cat-img">
              <Input
                id="cat-img"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
              />
            </FormField>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Visible on customer storefront
            </label>
            {formError && <p className="text-xs text-destructive">{formError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                loading={createCategory.isPending || updateCategory.isPending}
              >
                {editing ? 'Save Changes' : 'Create Category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
