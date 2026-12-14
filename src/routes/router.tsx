import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Spinner } from '@/components/ui/spinner';
import { AdminShell } from '@/components/layout/AdminShell';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { PermissionRoute } from '@/routes/PermissionRoute';
import { OutletContextGuard } from '@/routes/OutletContextGuard';
import { LoginPage } from '@/features/auth/LoginPage';

// Route-level lazy loading for smaller initial PWA bundle & faster cold start
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  }))
);
const SessionExpiredPage = lazy(() =>
  import('@/features/auth/SessionExpiredPage').then((m) => ({
    default: m.SessionExpiredPage,
  }))
);
const UnauthorizedPage = lazy(() =>
  import('@/features/auth/UnauthorizedPage').then((m) => ({
    default: m.UnauthorizedPage,
  }))
);
const BrandOutletSelectionPage = lazy(() =>
  import('@/features/workspace/BrandOutletSelectionPage').then((m) => ({
    default: m.BrandOutletSelectionPage,
  }))
);
const DashboardOverviewPage = lazy(() =>
  import('@/features/dashboard/DashboardOverviewPage').then((m) => ({
    default: m.DashboardOverviewPage,
  }))
);
const BrandsOverviewPage = lazy(() =>
  import('@/features/brands/BrandsOverviewPage').then((m) => ({
    default: m.BrandsOverviewPage,
  }))
);
const OutletsOverviewPage = lazy(() =>
  import('@/features/outlets/OutletsOverviewPage').then((m) => ({
    default: m.OutletsOverviewPage,
  }))
);
const OrdersPage = lazy(() =>
  import('@/features/orders/OrdersPage').then((m) => ({
    default: m.OrdersPage,
  }))
);
const MenuPage = lazy(() =>
  import('@/features/menu/MenuPage').then((m) => ({ default: m.MenuPage }))
);
const CategoriesPage = lazy(() =>
  import('@/features/categories/CategoriesPage').then((m) => ({
    default: m.CategoriesPage,
  }))
);
const InventoryPage = lazy(() =>
  import('@/features/inventory/InventoryPage').then((m) => ({
    default: m.InventoryPage,
  }))
);
const SoldOutPage = lazy(() =>
  import('@/features/sold-out/SoldOutPage').then((m) => ({
    default: m.SoldOutPage,
  }))
);
const ReorderPage = lazy(() =>
  import('@/features/reorder/ReorderPage').then((m) => ({
    default: m.ReorderPage,
  }))
);
const OffersPage = lazy(() =>
  import('@/features/offers/OffersPage').then((m) => ({
    default: m.OffersPage,
  }))
);
const PaymentsPage = lazy(() =>
  import('@/features/payments/PaymentsPage').then((m) => ({
    default: m.PaymentsPage,
  }))
);
const CustomersPage = lazy(() =>
  import('@/features/customers/CustomersPage').then((m) => ({
    default: m.CustomersPage,
  }))
);
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({
    default: m.AnalyticsPage,
  }))
);
const StaffPage = lazy(() =>
  import('@/features/staff/StaffPage').then((m) => ({ default: m.StaffPage }))
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);
const AuthAccessPage = lazy(() =>
  import('@/features/auth/AuthAccessPage').then((m) => ({
    default: m.AuthAccessPage,
  }))
);
const IntegrationStatusPage = lazy(() =>
  import('@/features/integration/IntegrationStatusPage').then((m) => ({
    default: m.IntegrationStatusPage,
  }))
);
const DesignSystemPage = lazy(() =>
  import('@/features/design-system/DesignSystemPage').then((m) => ({
    default: m.DesignSystemPage,
  }))
);

function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[260px] items-center justify-center p-8">
          <Spinner size="md" label="Loading module..." />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  // Public authentication & access-boundary routes
  { path: '/login', element: <LoginPage /> },
  {
    path: '/forgot-password',
    element: (
      <LazyRoute>
        <ForgotPasswordPage />
      </LazyRoute>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <LazyRoute>
        <ResetPasswordPage />
      </LazyRoute>
    ),
  },
  {
    path: '/session-expired',
    element: (
      <LazyRoute>
        <SessionExpiredPage />
      </LazyRoute>
    ),
  },
  {
    path: '/unauthorized',
    element: (
      <LazyRoute>
        <UnauthorizedPage />
      </LazyRoute>
    ),
  },

  // Protected Admin Control Plane
  {
    path: '/',
    element: <ProtectedRoute />,
    children: [
      {
        path: 'select-workspace',
        element: (
          <LazyRoute>
            <BrandOutletSelectionPage />
          </LazyRoute>
        ),
      },

      {
        element: <AdminShell />,
        children: [
          {
            element: <OutletContextGuard />,
            children: [
              {
                index: true,
                element: (
                  <LazyRoute>
                    <DashboardOverviewPage />
                  </LazyRoute>
                ),
              },
              {
                path: 'orders',
                element: (
                  <PermissionRoute requiredPermissions={['orders:manage']}>
                    <LazyRoute>
                      <OrdersPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'menu',
                element: (
                  <PermissionRoute requiredPermissions={['menu:manage']}>
                    <LazyRoute>
                      <MenuPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'categories',
                element: (
                  <PermissionRoute requiredPermissions={['menu:manage']}>
                    <LazyRoute>
                      <CategoriesPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'inventory',
                element: (
                  <PermissionRoute requiredPermissions={['inventory:manage']}>
                    <LazyRoute>
                      <InventoryPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'sold-out',
                element: (
                  <PermissionRoute requiredPermissions={['availability:manage']}>
                    <LazyRoute>
                      <SoldOutPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'reorder',
                element: (
                  <PermissionRoute requiredPermissions={['inventory:manage']}>
                    <LazyRoute>
                      <ReorderPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'payments',
                element: (
                  <PermissionRoute requiredPermissions={['payments:view']}>
                    <LazyRoute>
                      <PaymentsPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'customers',
                element: (
                  <PermissionRoute requiredPermissions={['customers:view']}>
                    <LazyRoute>
                      <CustomersPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'analytics',
                element: (
                  <PermissionRoute requiredPermissions={['analytics:view']}>
                    <LazyRoute>
                      <AnalyticsPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'staff',
                element: (
                  <PermissionRoute requiredPermissions={['staff:manage']}>
                    <LazyRoute>
                      <StaffPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
              {
                path: 'settings',
                element: (
                  <PermissionRoute requiredPermissions={['settings:manage']}>
                    <LazyRoute>
                      <SettingsPage />
                    </LazyRoute>
                  </PermissionRoute>
                ),
              },
            ],
          },

          // Independent Destination: Global Offers is NOT restricted to selected outlet
          {
            path: 'offers',
            element: (
              <PermissionRoute requiredPermissions={['offers:manage']}>
                <LazyRoute>
                  <OffersPage />
                </LazyRoute>
              </PermissionRoute>
            ),
          },

          {
            path: 'brands',
            element: (
              <PermissionRoute requiredPermissions={['brands:manage']}>
                <LazyRoute>
                  <BrandsOverviewPage />
                </LazyRoute>
              </PermissionRoute>
            ),
          },
          {
            path: 'outlets',
            element: (
              <PermissionRoute requiredPermissions={['outlets:manage']}>
                <LazyRoute>
                  <OutletsOverviewPage />
                </LazyRoute>
              </PermissionRoute>
            ),
          },
          {
            path: 'auth',
            element: (
              <PermissionRoute requiredPermissions={['auth:manage']}>
                <LazyRoute>
                  <AuthAccessPage />
                </LazyRoute>
              </PermissionRoute>
            ),
          },
          {
            path: 'integration-status',
            element: (
              <LazyRoute>
                <IntegrationStatusPage />
              </LazyRoute>
            ),
          },
          {
            path: 'design-system',
            element: (
              <LazyRoute>
                <DesignSystemPage />
              </LazyRoute>
            ),
          },
          { path: '*', element: <Navigate to="/select-workspace" replace /> },
        ],
      },
    ],
  },
]);
