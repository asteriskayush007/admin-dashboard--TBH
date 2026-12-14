import { useState, type FormEvent } from 'react';
import { Plus, ShieldCheck, UserCog } from 'lucide-react';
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
import { useStaffMutations } from '@/hooks/useAdminMutations';
import { useAdminStaffQuery } from '@/hooks/useAdminQueries';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { ROLE_METADATA, ROLE_PERMISSIONS } from '@/lib/permissions';
import { staffFormSchema } from '@/schemas/adminSchemas';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import type { AdminRole } from '@/types/auth';

export function StaffPage() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const { outlets } = useWorkspaceDirectory();

  const { data: staffList = [], isLoading, error } = useAdminStaffQuery(
    selectedBrandId,
    selectedOutletId
  );
  const { createStaff, toggleStaffActive } = useStaffMutations(
    selectedBrandId,
    selectedOutletId
  );

  const brandOutlets = outlets.filter((o) => o.outlet.brandId === selectedBrandId);

  const [addOpen, setAddOpen] = useState(false);
  const [outletId, setOutletId] = useState(selectedOutletId ?? '');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('Kitchen Operator');
  const [shiftLabel, setShiftLabel] = useState('Morning Shift');
  const [formError, setFormError] = useState<string | null>(null);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const targetOutlet = outletId || selectedOutletId || brandOutlets[0]?.outlet.id || '';
    const parsed = staffFormSchema.safeParse({
      outletId: targetOutlet,
      fullName,
      phone,
      designation,
      shiftLabel,
      isActive: true,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid staff details.');
      return;
    }
    setFormError(null);
    await createStaff.mutateAsync(parsed.data);
    setAddOpen(false);
    setFullName('');
    setPhone('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Permissions"
        description="Manage outlet operators and inspect server-enforced 5-role permission boundaries."
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setOutletId(selectedOutletId || brandOutlets[0]?.outlet.id || '');
                setAddOpen(true);
              }}
              disabled={isMock || !selectedBrandId}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Staff Member
            </Button>
          </div>
        }
      />

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error instanceof Error ? error.message : 'Unable to fetch staff roster.'}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Outlet Staff Roster</CardTitle>
          <CardDescription>Kitchen, floor, and shift personnel assigned to this brand workspace.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : staffList.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={UserCog}
                title="No staff records yet"
                description="Add outlet operators or shift leads under this brand."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffList.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <p className="font-medium">{member.full_name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{member.phone || '—'}</p>
                    </TableCell>
                    <TableCell>{member.designation}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{member.shift_label}</TableCell>
                    <TableCell>
                      <Badge variant={member.is_active ? 'success' : 'secondary'} dot>
                        {member.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          void toggleStaffActive.mutateAsync({
                            staffId: member.id,
                            isActive: !member.is_active,
                          })
                        }
                      >
                        {member.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Canonical 5-Role Permission Matrix */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <CardTitle>Approved Role & Permission Matrix</CardTitle>
          </div>
          <CardDescription>
            Enforced server-side across PostgreSQL RLS policies and Express middleware.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Access Scope</TableHead>
                <TableHead>Granted Permissions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(Object.keys(ROLE_METADATA) as AdminRole[]).map((roleKey) => (
                <TableRow key={roleKey}>
                  <TableCell>
                    <p className="font-medium text-foreground">{ROLE_METADATA[roleKey].label}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{roleKey}</p>
                  </TableCell>
                  <TableCell className="max-w-xs text-xs text-muted-foreground">
                    {ROLE_METADATA[roleKey].description}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {ROLE_PERMISSIONS[roleKey].map((perm) => (
                        <Badge key={perm} variant="outline" className="font-mono text-[10px]">
                          {perm}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Outlet Staff Member</DialogTitle>
            <DialogDescription>Creates a staff roster entry scoped strictly to the chosen outlet.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
            <FormField label="Outlet" htmlFor="st-outlet" required>
              <Select id="st-outlet" value={outletId} onChange={(e) => setOutletId(e.target.value)}>
                {brandOutlets.map((o) => (
                  <option key={o.outlet.id} value={o.outlet.id}>
                    {o.outlet.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Full Name" htmlFor="st-name" required>
                <Input id="st-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </FormField>
              <FormField label="Phone" htmlFor="st-phone">
                <Input id="st-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91..." />
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Designation" htmlFor="st-role" required>
                <Input id="st-role" value={designation} onChange={(e) => setDesignation(e.target.value)} />
              </FormField>
              <FormField label="Shift Label" htmlFor="st-shift">
                <Input id="st-shift" value={shiftLabel} onChange={(e) => setShiftLabel(e.target.value)} />
              </FormField>
            </div>
            {formError && <p className="text-xs text-destructive">{formError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createStaff.isPending}>
                Save Staff
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
