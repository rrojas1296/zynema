import { createBrowserRouter, Navigate } from "react-router";
import { AuthLayout } from "@/features/auth/layouts/auth-layout";
import { SessionGate } from "@/features/auth/layouts/session-gate";
import { ConnectPage } from "@/features/connection/pages/connect-page";
import { ServerGate } from "@/features/connection/components/server-gate";
import { RouteErrorPage } from "@/components/shared/route-error-page";
import { UploadShell } from "@/features/uploads/components/upload-shell";

export const router = createBrowserRouter([
  {
    element: <UploadShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: "/server", element: <Navigate to="/connect" replace /> },
      { element: <AuthLayout />, children: [{ path: "/connect", Component: ConnectPage }] },
      {
        element: <ServerGate />,
        children: [
          { index: true, element: <Navigate to="/login" replace /> },
          {
            element: <AuthLayout />,
            children: [
              {
                path: "/login",
                lazy: async () => ({
                  Component: (await import("@/features/auth/pages/login-page")).LoginPage,
                }),
              },
              {
                path: "/register",
                lazy: async () => ({
                  Component: (await import("@/features/billing/pages/register-page")).RegisterPage,
                }),
              },
              {
                path: "/setup/:step",
                lazy: async () => ({
                  Component: (await import("@/features/setup/pages/setup-page")).SetupPage,
                }),
              },
              {
                element: <SessionGate allowPending />,
                children: [
                  {
                    path: "/auth/change-password",
                    lazy: async () => ({
                      Component: (await import("@/features/auth/pages/change-password-page"))
                        .ChangePasswordPage,
                    }),
                  },
                ],
              },
            ],
          },
          {
            element: <SessionGate admin />,
            children: [
              {
                path: "/admin",
                lazy: async () => ({
                  Component: (await import("@/features/admin/layouts/admin-layout")).AdminLayout,
                }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("@/features/dashboard/pages/dashboard-page"))
                        .DashboardPage,
                    }),
                  },
                  {
                    path: "uploads",
                    lazy: async () => ({
                      Component: (await import("@/features/uploads/pages/upload-center-page"))
                        .UploadCenterPage,
                    }),
                  },
                  {
                    path: "storage",
                    lazy: async () => ({
                      Component: (await import("@/features/storage/pages/storage-list-page"))
                        .StorageListPage,
                    }),
                  },
                  {
                    path: "storage/new",
                    lazy: async () => ({
                      Component: (await import("@/features/storage/pages/storage-form-page"))
                        .StorageFormPage,
                    }),
                  },
                  {
                    path: "storage/:id/explorer",
                    lazy: async () => ({
                      Component: (await import("@/features/storage/pages/storage-explorer-page"))
                        .StorageExplorerPage,
                    }),
                  },
                  {
                    path: "storage/:id",
                    lazy: async () => ({
                      Component: (await import("@/features/storage/pages/storage-explorer-page"))
                        .StorageExplorerPage,
                    }),
                  },
                  {
                    path: "storage/:id/edit",
                    lazy: async () => ({
                      Component: (await import("@/features/storage/pages/storage-edit-page"))
                        .StorageEditPage,
                    }),
                  },
                  {
                    path: "users",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-users-page"))
                        .AdminUsersPage,
                    }),
                  },
                  {
                    path: "payments",
                    lazy: async () => ({
                      Component: (await import("@/features/billing/pages/admin-payments-page"))
                        .AdminPaymentsPage,
                    }),
                  },
                  {
                    path: "payments/settings",
                    lazy: async () => ({
                      Component: (
                        await import("@/features/billing/pages/admin-payment-settings-page")
                      ).AdminPaymentSettingsPage,
                    }),
                  },
                  {
                    path: "devices",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-devices-page"))
                        .AdminDevicesPage,
                    }),
                  },
                  {
                    path: "users/new",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-user-form-page"))
                        .AdminUserFormPage,
                    }),
                  },
                  {
                    path: "users/:id/edit",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-user-form-page"))
                        .AdminUserFormPage,
                    }),
                  },
                  {
                    path: "users/:userId/profiles",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-user-profiles-page"))
                        .AdminUserProfilesPage,
                    }),
                  },
                  ...["users/:userId/profiles/new", "users/:userId/profiles/:id/edit"].map(
                    (path) => ({
                      path,
                      lazy: async () => ({
                        Component: (await import("@/features/profiles/pages/profile-form-page"))
                          .ProfileFormPage,
                      }),
                    }),
                  ),
                  {
                    path: "users/:id/security",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-user-security-page"))
                        .AdminUserSecurityPage,
                    }),
                  },
                  {
                    path: "media/imports",
                    lazy: async () => ({
                      Component: (await import("@/features/imports/pages/imports-page"))
                        .ImportsPage,
                    }),
                  },
                  {
                    path: "media/imports/:id",
                    lazy: async () => ({
                      Component: (await import("@/features/imports/pages/import-details-page"))
                        .ImportDetailsPage,
                    }),
                  },
                  {
                    path: "genres",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-genres-page"))
                        .AdminGenresPage,
                    }),
                  },
                  {
                    path: "genres/new",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-genre-form-page"))
                        .AdminGenreFormPage,
                    }),
                  },
                  {
                    path: "genres/:id/edit",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-genre-form-page"))
                        .AdminGenreFormPage,
                    }),
                  },
                  {
                    path: "trash",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-trash-page"))
                        .AdminTrashPage,
                    }),
                  },
                  {
                    path: "settings",
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/admin-settings-page"))
                        .AdminSettingsPage,
                    }),
                  },
                  ...(["activity", "processing"] as const).map((view) => ({
                    path: view,
                    lazy: async () => {
                      const { AdminOperationsPage } =
                        await import("@/features/admin/pages/admin-operations-page");
                      return { element: <AdminOperationsPage key={view} view={view} /> };
                    },
                  })),
                  {
                    path: "media/:id/episodes/new",
                    lazy: async () => {
                      const { AdminDraftPage } =
                        await import("@/features/admin/pages/admin-draft-page");
                      return { element: <AdminDraftPage type="SERIES" /> };
                    },
                  },
                  ...["movies/*", "series/*", "imports/*"].map((path) => ({
                    path,
                    lazy: async () => ({
                      Component: (await import("@/features/admin/pages/legacy-media-redirect"))
                        .LegacyMediaRedirect,
                    }),
                  })),
                  ...(["media"] as const).flatMap((path) => {
                    return [
                      {
                        path: `${path}/upload`,
                        lazy: async () => ({
                          Component: (await import("@/features/uploads/pages/media-upload-page"))
                            .MediaUploadPage,
                        }),
                      },
                      {
                        path,
                        lazy: async () => {
                          const { AdminMediaPage } =
                            await import("@/features/admin/pages/admin-media-page");
                          return { Component: AdminMediaPage };
                        },
                      },
                      {
                        path: `${path}/import`,
                        lazy: async () => {
                          return {
                            Component: (await import("@/features/imports/pages/media-import-page"))
                              .MediaImportPage,
                          };
                        },
                      },
                      {
                        path: `${path}/:id`,
                        lazy: async () => ({
                          Component: (
                            await import("@/features/admin/pages/admin-media-details-page")
                          ).AdminMediaDetailsPage,
                        }),
                      },
                      {
                        path: `${path}/:id/edit`,
                        lazy: async () => ({
                          Component: (await import("@/features/admin/pages/admin-media-edit-page"))
                            .AdminMediaEditPage,
                        }),
                      },
                      {
                        path: `${path}/:id/seasons/:seasonId`,
                        lazy: async () => ({
                          Component: (
                            await import("@/features/admin/pages/admin-media-details-page")
                          ).AdminMediaDetailsPage,
                        }),
                      },
                    ];
                  }),
                ],
              },
            ],
          },
          {
            element: <SessionGate />,
            children: [
              {
                path: "/subscription",
                lazy: async () => ({
                  Component: (await import("@/features/billing/pages/subscription-page"))
                    .SubscriptionPage,
                }),
              },
              {
                path: "/profiles",
                lazy: async () => ({
                  Component: (await import("@/features/profiles/pages/profiles-page")).ProfilesPage,
                }),
              },
              {
                path: "/profiles/new",
                lazy: async () => ({
                  Component: (await import("@/features/profiles/pages/profile-form-page"))
                    .ProfileFormPage,
                }),
              },
              {
                path: "/profiles/:id/edit",
                lazy: async () => ({
                  Component: (await import("@/features/profiles/pages/profile-form-page"))
                    .ProfileFormPage,
                }),
              },
              {
                path: "/account",
                lazy: async () => ({
                  Component: (await import("@/features/account/pages/account-page")).AccountPage,
                }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("@/features/account/pages/account-overview-page"))
                        .AccountOverviewPage,
                    }),
                  },
                  {
                    path: "security",
                    lazy: async () => ({
                      Component: (await import("@/features/account/pages/account-security-page"))
                        .AccountSecurityPage,
                    }),
                  },
                  {
                    path: "security/password",
                    lazy: async () => {
                      const { ChangePasswordPage } =
                        await import("@/features/auth/pages/change-password-page");
                      return { Component: () => <ChangePasswordPage withinAccount /> };
                    },
                  },
                  {
                    path: "preferences",
                    lazy: async () => ({
                      Component: (await import("@/features/account/pages/preferences-page"))
                        .PreferencesPage,
                    }),
                  },
                  {
                    path: "devices",
                    element: <Navigate to="/account/security" replace />,
                  },
                  {
                    path: "profiles",
                    lazy: async () => ({
                      Component: (await import("@/features/account/pages/account-profiles-page"))
                        .AccountProfilesPage,
                    }),
                  },
                  ...["profiles/new", "profiles/:id/edit"].map((path) => ({
                    path,
                    lazy: async () => {
                      const { ProfileFormPage } =
                        await import("@/features/profiles/pages/profile-form-page");
                      return { Component: () => <ProfileFormPage withinAccount /> };
                    },
                  })),
                  {
                    path: "server",
                    lazy: async () => ({
                      Component: (await import("@/features/account/pages/account-server-page"))
                        .AccountServerPage,
                    }),
                  },
                ],
              },
              {
                path: "/watch/:id",
                lazy: async () => ({
                  Component: (await import("@/features/player/pages/watch-page")).WatchPage,
                }),
              },
              {
                lazy: async () => ({
                  Component: (await import("@/features/catalog/layouts/player-layout"))
                    .PlayerLayout,
                }),
                children: [
                  {
                    path: "/home",
                    lazy: async () => ({
                      Component: (await import("@/features/catalog/pages/home-page")).HomePage,
                    }),
                  },
                  {
                    path: "/movies",
                    lazy: async () => {
                      const { CatalogPage } = await import("@/features/catalog/pages/catalog-page");
                      return { element: <CatalogPage key="movies" type="MOVIE" /> };
                    },
                  },
                  {
                    path: "/series",
                    lazy: async () => {
                      const { CatalogPage } = await import("@/features/catalog/pages/catalog-page");
                      return { element: <CatalogPage key="series" type="SERIES" /> };
                    },
                  },
                  {
                    path: "/search",
                    lazy: async () => ({
                      Component: (await import("@/features/catalog/pages/catalog-page"))
                        .CatalogPage,
                    }),
                  },
                  {
                    path: "/my-list",
                    lazy: async () => ({
                      Component: (await import("@/features/catalog/pages/favorites-page"))
                        .FavoritesPage,
                    }),
                  },
                  {
                    path: "/movie/:id",
                    lazy: async () => {
                      const { MediaDetailsPage } =
                        await import("@/features/catalog/pages/media-details-page");
                      return { element: <MediaDetailsPage type="MOVIE" /> };
                    },
                  },
                  {
                    path: "/series/:id",
                    lazy: async () => {
                      const { MediaDetailsPage } =
                        await import("@/features/catalog/pages/media-details-page");
                      return { element: <MediaDetailsPage type="SERIES" /> };
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", Component: RouteErrorPage },
    ],
  },
]);
