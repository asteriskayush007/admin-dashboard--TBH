import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { MobileNavDrawer } from '@/components/layout/MobileNavDrawer';
import { useAuthStore } from '@/stores/authStore';

export function AdminShell() {
  const refreshServerPermissions = useAuthStore((s) => s.refreshServerPermissions);

  useEffect(() => {
    void refreshServerPermissions();
  }, [refreshServerPermissions]);

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      <Sidebar />
      <MobileNavDrawer />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
