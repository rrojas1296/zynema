export const authResources = {
  es: {
    auth: {
      login: "Iniciar sesión",
      email: "Correo electrónico",
      password: "Contraseña",
      invalidEmail: "Introduce un correo válido.",
      passwordRequired: "Introduce tu contraseña.",
      noRegistration: "Usa la cuenta que te ha proporcionado el administrador del servidor.",
      currentPassword: "Contraseña actual",
      newPassword: "Nueva contraseña",
      confirmPassword: "Confirmar contraseña",
      changePassword: "Cambia tu contraseña",
      passwordPolicy:
        "Debes cambiar tu contraseña para continuar. Usa entre 12 y 128 caracteres y evita contraseñas comunes.",
      passwordMismatch: "Las contraseñas no coinciden.",
      passwordLength: "Usa entre 12 y 128 caracteres.",
      hidePassword: "Ocultar contraseña",
      showPassword: "Mostrar contraseña",
      hide: "Ocultar",
      show: "Mostrar",
    },
    servers: {
      title: "Tu cine. Tu servidor.",
      description:
        "Conecta con tu servidor Zynema. Verificaremos su identidad antes de pedirte credenciales.",
      address: "Dirección del servidor",
      invalidAddress: "Introduce una dirección válida.",
      localHttpConsent: "Permitir HTTP sin cifrar solo para esta dirección local",
      httpWarning:
        "HTTPS es lo recomendado. HTTP expone tus credenciales en la red local y puede estar bloqueado por el sistema operativo.",
      verifying: "Verificando servidor…",
      connect: "Conectar servidor",
      recent: "Servidores recientes",
    },
    profiles: {
      first: "Crea tu primer perfil para explorar el catálogo y empezar a ver.",
      choose: "Elige un perfil para continuar.",
      add: "Añadir perfil",
      active: "Perfil activo",
      create: "Crear perfil",
      name: "Nombre del perfil",
      nameLength: "El nombre debe tener entre 1 y 50 caracteres.",
      createAndSelect: "Crear y usar perfil",
    },
    authErrors: {
      INVALID_URL: "Introduce una dirección sin credenciales, parámetros ni fragmentos.",
      HTTPS_REQUIRED:
        "El servidor debe usar HTTPS. HTTP solo está disponible para direcciones locales.",
      LOCAL_HTTP_CONSENT_REQUIRED: "Confirma el permiso para HTTP en esta dirección local.",
      SERVER_SETUP_REQUIRED:
        "Este servidor todavía no está configurado. Completa la instalación desde la web.",
      SERVER_IDENTITY_CHANGED:
        "La identidad del servidor ha cambiado. Desconecta y verifica de nuevo su dirección.",
      SECURE_STORAGE_UNAVAILABLE:
        "El almacenamiento seguro no está disponible en este dispositivo.",
      SESSION_REQUIRED: "Inicia sesión para continuar.",
      SESSION_TRANSITION_PENDING: "Espera a que finalice la desconexión del servidor anterior.",
      PASSWORD_MISMATCH: "Las contraseñas no coinciden.",
      PASSWORD_WEAK:
        "Elige una contraseña menos común, de al menos 12 caracteres, distinta de tu correo.",
      DEVICE_LIMIT: "Se alcanzó el límite de dispositivos. Contacta con el administrador.",
    },
  },
  en: {
    auth: {
      login: "Sign in",
      email: "Email address",
      password: "Password",
      invalidEmail: "Enter a valid email address.",
      passwordRequired: "Enter your password.",
      noRegistration: "Use the account supplied by your server administrator.",
      currentPassword: "Current password",
      newPassword: "New password",
      confirmPassword: "Confirm password",
      changePassword: "Change your password",
      passwordPolicy:
        "Change your password to continue. Use 12–128 characters and avoid common passwords.",
      passwordMismatch: "The passwords do not match.",
      passwordLength: "Use 12–128 characters.",
      hidePassword: "Hide password",
      showPassword: "Show password",
      hide: "Hide",
      show: "Show",
    },
    servers: {
      title: "Your cinema. Your server.",
      description:
        "Connect to your Zynema server. We verify its identity before asking for credentials.",
      address: "Server address",
      invalidAddress: "Enter a valid address.",
      localHttpConsent: "Allow unencrypted HTTP for this local address only",
      httpWarning:
        "HTTPS is recommended. HTTP exposes your credentials on the local network and may be blocked by your operating system.",
      verifying: "Verifying server…",
      connect: "Connect server",
      recent: "Recent servers",
    },
    profiles: {
      first: "Create your first profile to browse and start watching.",
      choose: "Choose a profile to continue.",
      add: "Add profile",
      active: "Active profile",
      create: "Create profile",
      name: "Profile name",
      nameLength: "The name must contain 1–50 characters.",
      createAndSelect: "Create and use profile",
    },
    authErrors: {
      INVALID_URL: "Enter an address without credentials, parameters or fragments.",
      HTTPS_REQUIRED: "The server must use HTTPS. HTTP is available only for local addresses.",
      LOCAL_HTTP_CONSENT_REQUIRED: "Explicitly allow HTTP for this local address.",
      SERVER_SETUP_REQUIRED: "This server is not configured yet. Complete setup on the web.",
      SERVER_IDENTITY_CHANGED:
        "The server identity changed. Disconnect and verify its address again.",
      SECURE_STORAGE_UNAVAILABLE: "Secure storage is unavailable on this device.",
      SESSION_REQUIRED: "Sign in to continue.",
      SESSION_TRANSITION_PENDING: "Wait for the previous server to disconnect.",
      PASSWORD_MISMATCH: "The passwords do not match.",
      PASSWORD_WEAK:
        "Choose a less common password with at least 12 characters, different from your email.",
      DEVICE_LIMIT: "Your device limit was reached. Contact your administrator.",
    },
  },
  pt: {
    auth: {
      login: "Entrar",
      email: "E-mail",
      password: "Senha",
      invalidEmail: "Informe um e-mail válido.",
      passwordRequired: "Informe sua senha.",
      noRegistration: "Use a conta fornecida pelo administrador do servidor.",
      currentPassword: "Senha atual",
      newPassword: "Nova senha",
      confirmPassword: "Confirmar senha",
      changePassword: "Altere sua senha",
      passwordPolicy:
        "Altere a senha para continuar. Use de 12 a 128 caracteres e evite senhas comuns.",
      passwordMismatch: "As senhas não coincidem.",
      passwordLength: "Use de 12 a 128 caracteres.",
      hidePassword: "Ocultar senha",
      showPassword: "Mostrar senha",
      hide: "Ocultar",
      show: "Mostrar",
    },
    servers: {
      title: "Seu cinema. Seu servidor.",
      description:
        "Conecte ao seu servidor Zynema. Verificamos a identidade antes de solicitar credenciais.",
      address: "Endereço do servidor",
      invalidAddress: "Informe um endereço válido.",
      localHttpConsent: "Permitir HTTP sem criptografia apenas neste endereço local",
      httpWarning:
        "HTTPS é recomendado. HTTP expõe suas credenciais na rede local e pode ser bloqueado pelo sistema.",
      verifying: "Verificando servidor…",
      connect: "Conectar servidor",
      recent: "Servidores recentes",
    },
    profiles: {
      first: "Crie seu primeiro perfil para explorar o catálogo e assistir.",
      choose: "Escolha um perfil para continuar.",
      add: "Adicionar perfil",
      active: "Perfil ativo",
      create: "Criar perfil",
      name: "Nome do perfil",
      nameLength: "O nome deve ter de 1 a 50 caracteres.",
      createAndSelect: "Criar e usar perfil",
    },
    authErrors: {
      INVALID_URL: "Informe um endereço sem credenciais, parâmetros ou fragmentos.",
      HTTPS_REQUIRED:
        "O servidor deve usar HTTPS. HTTP está disponível apenas para endereços locais.",
      LOCAL_HTTP_CONSENT_REQUIRED: "Autorize HTTP explicitamente para este endereço local.",
      SERVER_SETUP_REQUIRED:
        "Este servidor ainda não foi configurado. Conclua a instalação pela web.",
      SERVER_IDENTITY_CHANGED:
        "A identidade do servidor mudou. Desconecte e verifique o endereço novamente.",
      SECURE_STORAGE_UNAVAILABLE: "O armazenamento seguro não está disponível neste dispositivo.",
      SESSION_REQUIRED: "Entre para continuar.",
      SESSION_TRANSITION_PENDING: "Aguarde a desconexão do servidor anterior.",
      PASSWORD_MISMATCH: "As senhas não coincidem.",
      PASSWORD_WEAK:
        "Escolha uma senha menos comum, com pelo menos 12 caracteres, diferente do e-mail.",
      DEVICE_LIMIT: "O limite de dispositivos foi atingido. Contate o administrador.",
    },
  },
};
