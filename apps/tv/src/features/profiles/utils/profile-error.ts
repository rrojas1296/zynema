import { ApiError, describe } from "@/shared/http/api-error";

type Copy = (es: string, en: string, pt: string) => string;

export function describeProfileError(error: unknown, copy: Copy): string {
  if (error instanceof ApiError && error.message === "PROFILE_LIMIT") {
    return copy(
      describe(error),
      "You've reached this account's profile limit. To create another, delete one in Zynema Web or contact the administrator.",
      "Você atingiu o limite de perfis desta conta. Para criar outro, exclua um no Zynema Web ou entre em contato com o administrador.",
    );
  }
  return copy(describe(error), "Could not create the profile.", "Não foi possível criar o perfil.");
}
