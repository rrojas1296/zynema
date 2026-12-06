import { Navigate, Outlet } from "react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useFetchPreferences } from "@/features/account/hooks/use-account";
import { useAuthStore } from "@/stores/auth-store";

export function SessionGate({
  admin = false,
  allowPending = false,
}: {
  admin?: boolean;
  allowPending?: boolean;
}) {
  const account = useAuthStore((state) => state.session?.account);
  const { i18n } = useTranslation();
  const { data } = useFetchPreferences(Boolean(account && !account.mustChangePassword));
  const locale = data?.data.locale;
  useEffect(() => {
    if (locale && locale !== i18n.language) void i18n.changeLanguage(locale);
  }, [i18n, locale]);
  if (!account) return <Navigate to="/login" replace />;
  if (account.mustChangePassword && !allowPending)
    return <Navigate to="/auth/change-password" replace />;
  if (admin && account.role === "USER") return <Navigate to="/profiles" replace />;
  return <Outlet />;
}
