import { KeyRound, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { AccountAccess } from "@/features/account/components/account-access";

export function AccountSecurityPage() {
  const { t } = useTranslation();
  return (
    <section className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <ShieldCheck className="size-5 text-muted-foreground" aria-hidden="true" />
            {t("account.security")}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("accountUi.securityDescription")}
          </p>
        </div>
        <Button asChild variant="outline" className="self-start">
          <Link to="/account/security/password">
            <KeyRound aria-hidden="true" />
            {t("auth.change")}
          </Link>
        </Button>
      </header>
      <AccountAccess />
    </section>
  );
}
