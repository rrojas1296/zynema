export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function describe(error: unknown) {
  if (error instanceof ApiError) {
    const messages: Record<string, string> = {
      INVALID_CREDENTIALS: "El correo o la contraseña no son correctos.",
      INVALID_SERVER: "Introduce una dirección HTTPS válida, sin ruta ni credenciales.",
      INVALID_MEDIA: "El servidor devolvió una dirección de vídeo no válida.",
      INCOMPATIBLE_SERVER: "La dirección no corresponde a un servidor Zynema compatible.",
      SERVER_NOT_CONFIGURED: "Termina de configurar el servidor desde Zynema Web.",
      NOT_FOUND: "No encontramos el contenido solicitado.",
      PASSWORD_CHANGE_REQUIRED: "Cambia tu contraseña para continuar.",
      PROFILE_LIMIT:
        "Has alcanzado el máximo de perfiles de esta cuenta. Para crear otro, elimina uno desde Zynema Web o contacta con el administrador.",
      NETWORK:
        "No pudimos conectar. Comprueba la dirección, la red y la configuración CORS del servidor.",
      TIMEOUT: "El servidor tardó demasiado en responder. Vuelve a intentarlo.",
      UNAUTHORIZED: "La sesión ha caducado. Vuelve a iniciar sesión.",
    };
    return (
      messages[error.message] ??
      (error.status === 429
        ? "Demasiados intentos. Espera un momento."
        : `No se pudo completar la operación (${error.status}).`)
    );
  }
  return "No se pudo completar la operación. Vuelve a intentarlo.";
}
