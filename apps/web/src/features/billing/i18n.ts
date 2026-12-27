export const billingEs = {
  title: "Suscripción y pagos",
  activateTitle: "Activa tu cuenta",
  register: "Crear cuenta",
  registering: "Creando cuenta…",
  addMethod: "Añadir método de pago",
  removeMethod: "Quitar método",
  noMethods: "Añade Yape, Plin o transferencia bancaria con los datos para recibir el pago.",
  recipient: "Titular",
  phone: "Número de celular",
  bank: "Banco",
  bankAccount: "Número de cuenta o CCI",
  paymentDestination: "Datos para pagar",
  destinationsHelp:
    "Configura un destino por método. El usuario verá los datos del método que seleccione.",
  destinationSafety:
    "Celular peruano: 9 dígitos, comenzando por 9. Cuenta o CCI: de 6 a 24 dígitos, sin espacios. Publica solo datos para recibir pagos; nunca claves, números de tarjeta ni códigos de seguridad.",
  noDestination:
    "Este método todavía no tiene datos para recibir pagos. Contacta al administrador.",
  registrationPlan: "¿Por cuántos meses quieres suscribirte?",
  choosePlan: "Selecciona un período",
  chooseMethod: "Selecciona un método de pago",
  registrationPlanHelp:
    "Tu elección se comunicará al administrador. No es un pago ni activa tu cuenta. Podrás cambiar de período al informar el pago.",
  requestedMonths_one:
    "Al registrarse solicitó {{count}} mes. Esta elección no acredita un pago ni activa la suscripción.",
  requestedMonths_other:
    "Al registrarse solicitó {{count}} meses. Esta elección no acredita un pago ni activa la suscripción.",
  registrationHelp:
    "Crea tu cuenta y solicita la activación. El acceso al contenido comienza después de verificar tu pago.",
  registrationDisabled: "El registro no está disponible. Contacta al administrador.",
  backToLogin: "Volver a iniciar sesión",
  passwordHelp: "Usa al menos 12 caracteres; no incluyas tu correo.",
  pendingActivation: "Tu cuenta está pendiente de activación.",
  restrictedHelp:
    "Puedes gestionar tu suscripción aquí. El catálogo seguirá bloqueado hasta activar tu acceso.",
  plan: "Período",
  plans: "Períodos y precios",
  months: "Meses",
  monthCount_one: "{{count}} mes",
  monthCount_other: "{{count}} meses",
  amount: "Importe",
  pricePEN: "Precio (S/)",
  method: "Método utilizado",
  reference: "Número de operación",
  paidAt: "Fecha y hora del pago",
  notes: "Observaciones (opcional)",
  evidence: "Imagen del comprobante (obligatoria)",
  evidenceAlt: "Evidencia de pago adjunta",
  chooseEvidence: "Seleccionar imagen de evidencia",
  discardEvidence: "Descartar archivo",
  changeEvidence: "Cambiar imagen",
  dropEvidence: "Arrastra tu comprobante aquí o haz clic para elegirlo",
  dropEvidenceNow: "Suelta la imagen para adjuntarla",
  evidenceFormats: "Una imagen JPG, PNG o WebP · hasta 5 MiB",
  evidenceHelp:
    "No incluyas claves ni códigos de seguridad. Solo tú y los administradores autorizados podrán verla.",
  invalidEvidence: "Selecciona una imagen JPEG, PNG o WebP de hasta 5 MiB.",
  removeEvidence: "Quitar imagen",
  viewEvidence: "Ver evidencia",
  hideEvidence: "Ocultar evidencia",
  instructions: "Instrucciones de pago",
  externalPayment:
    "Realiza el pago en Yape, Plin o tu banco. Luego vuelve e informa la operación; Zynema no cobra automáticamente.",
  pendingHelp:
    "La suscripción se actualizará cuando un administrador verifique el ingreso. Enviar la solicitud no concede acceso.",
  newRequest: "Informar un pago",
  submit: "Enviar para revisión",
  sending: "Enviando…",
  sent: "Solicitud enviada para revisión.",
  history: "Historial de solicitudes",
  empty: "Todavía no hay solicitudes en esta vista.",
  reason: "Motivo",
  newExpiration: "Nuevo vencimiento",
  cancelRequest: "Cancelar solicitud",
  cancelWarning:
    "La solicitud quedará cancelada y no se acreditará. Esta acción no devuelve un pago realizado fuera de Zynema.",
  approve: "Confirmar ingreso y activar",
  approveWarning:
    "Verifica el ingreso real en tu banco, Yape o Plin antes de confirmar. Una captura no confirma el pago. Se acreditarán los meses una sola vez.",
  reject: "Rechazar",
  confirmReject: "Rechazar con motivo",
  reviewTitle: "Pagos manuales",
  reviewHelp: "Revisa solicitudes de primera activación y renovación.",
  filter: "Filtrar por estado",
  all: "Todos",
  historyLimit: "Se muestran las últimas 100 solicitudes de cada vista.",
  disabled:
    "Los pagos manuales no están disponibles. Contacta al administrador para activar o renovar tu cuenta.",
  unlimitedHelp:
    "Tu acceso no tiene vencimiento. No necesitas enviar una renovación; contacta al administrador si deseas cambiarlo.",
  settingsTitle: "Configurar pagos",
  settingsHelp:
    "Define períodos, precios y datos para recibir pagos antes de habilitar el registro.",
  availability: "Disponibilidad",
  availabilityHelp:
    "Estas opciones no modifican las solicitudes ya enviadas ni activan cuentas automáticamente.",
  config: {
    enabled: "Habilitar pagos manuales",
    registrationEnabled: "Permitir registro público de cuentas pendientes",
    androidEnabled: "Habilitar pagos externos en Android",
  },
  androidPolicy:
    "Android está deshabilitado por defecto. Habilítalo solo para un canal autorizado; los pagos manuales no evitan las reglas de Google Play sobre contenido digital.",
  instructionsHelp:
    "Indica beneficiario, teléfono o cuenta de destino y pasos para pagar. No publiques claves ni credenciales.",
  availableMethods: "Métodos disponibles",
  planSnapshotHelp:
    "Cada solicitud conservará el precio y los meses elegidos, aunque cambies estos períodos después.",
  planEnabled: "Disponible para nuevas solicitudes",
  removePlan: "Quitar período",
  addPlan: "Añadir período",
  saved: "Configuración guardada.",
  saving: "Guardando…",
  pendingAccount: "Pendiente de activación (sin acceso al contenido)",
  pendingAccountHelp:
    "Una cuenta pendiente necesita aprobación de pago o una activación explícita de cortesía. No es acceso sin vencimiento.",
  courtesyHelp:
    "Asignar meses desde este formulario es una cortesía o ajuste; no registra un pago recibido. Los pagos se verifican en Pagos manuales.",
  methods: { YAPE: "Yape", PLIN: "Plin", TRANSFER: "Transferencia bancaria" },
  status: {
    PENDING: "Pendiente de revisión",
    APPROVED: "Confirmado",
    REJECTED: "Rechazado",
    CANCELLED: "Cancelado",
  },
};

type BillingTranslations = typeof billingEs;
export const billingEn: BillingTranslations = {
  title: "Subscription and payments",
  activateTitle: "Activate your account",
  register: "Create account",
  registering: "Creating account…",
  addMethod: "Add payment method",
  removeMethod: "Remove method",
  noMethods: "Add Yape, Plin or bank transfer with the recipient details.",
  recipient: "Account holder",
  phone: "Mobile number",
  bank: "Bank",
  bankAccount: "Account number or CCI",
  paymentDestination: "Payment details",
  destinationsHelp:
    "Configure one recipient per method. Users see the details for their selected method.",
  destinationSafety:
    "Peruvian mobile: 9 digits, starting with 9. Account or CCI: 6–24 digits, without spaces. Publish receiving details only; never passwords, card numbers or security codes.",
  noDestination: "This method has no recipient details yet. Contact the administrator.",
  registrationPlan: "How many months would you like to subscribe for?",
  choosePlan: "Select a period",
  chooseMethod: "Select a payment method",
  registrationPlanHelp:
    "Your choice will be shared with the administrator. It is not a payment and does not activate your account. You can change periods when reporting payment.",
  requestedMonths_one:
    "Requested {{count}} month when registering. This choice does not credit a payment or activate the subscription.",
  requestedMonths_other:
    "Requested {{count}} months when registering. This choice does not credit a payment or activate the subscription.",
  registrationHelp:
    "Create your account and request activation. Content access starts after your payment is verified.",
  registrationDisabled: "Registration is unavailable. Contact your administrator.",
  backToLogin: "Back to sign in",
  passwordHelp: "Use at least 12 characters and do not include your email.",
  pendingActivation: "Your account is awaiting activation.",
  restrictedHelp:
    "Manage your subscription here. The catalog remains unavailable until your access is activated.",
  plan: "Period",
  plans: "Periods and prices",
  months: "Months",
  monthCount_one: "{{count}} month",
  monthCount_other: "{{count}} months",
  amount: "Amount",
  pricePEN: "Price (S/)",
  method: "Payment method used",
  reference: "Transaction number",
  paidAt: "Payment date and time",
  notes: "Notes (optional)",
  evidence: "Receipt image (required)",
  evidenceAlt: "Attached payment evidence",
  chooseEvidence: "Choose an evidence image",
  discardEvidence: "Discard file",
  changeEvidence: "Change image",
  dropEvidence: "Drag your receipt here or click to choose it",
  dropEvidenceNow: "Drop the image to attach it",
  evidenceFormats: "One JPG, PNG or WebP image · up to 5 MiB",
  evidenceHelp:
    "Do not include passwords or security codes. Only you and authorized administrators can view it.",
  invalidEvidence: "Select a JPEG, PNG or WebP image up to 5 MiB.",
  removeEvidence: "Remove image",
  viewEvidence: "View evidence",
  hideEvidence: "Hide evidence",
  instructions: "Payment instructions",
  externalPayment:
    "Pay using Yape, Plin or your bank. Then return and report the transaction; Zynema does not charge automatically.",
  pendingHelp:
    "Your subscription updates after an administrator verifies the funds. Submitting the request does not grant access.",
  newRequest: "Report a payment",
  submit: "Submit for review",
  sending: "Sending…",
  sent: "Request submitted for review.",
  history: "Request history",
  empty: "There are no requests in this view yet.",
  reason: "Reason",
  newExpiration: "New expiry date",
  cancelRequest: "Cancel request",
  cancelWarning:
    "This request will be cancelled and will not credit any months. This does not refund an external payment.",
  approve: "Confirm funds and activate",
  approveWarning:
    "Verify the actual funds in your bank, Yape or Plin before confirming. A screenshot does not confirm payment. Months will be credited only once.",
  reject: "Reject",
  confirmReject: "Reject with reason",
  reviewTitle: "Manual payments",
  reviewHelp: "Review first activation and renewal requests.",
  filter: "Filter by status",
  all: "All",
  historyLimit: "Each view shows the latest 100 requests.",
  disabled:
    "Manual payments are unavailable. Contact your administrator to activate or renew your account.",
  unlimitedHelp:
    "Your access does not expire. No renewal is needed; contact your administrator if you wish to change it.",
  settingsTitle: "Payment settings",
  settingsHelp: "Set periods, prices and recipient details before enabling registration.",
  availability: "Availability",
  availabilityHelp:
    "These settings do not change submitted requests or activate accounts automatically.",
  config: {
    enabled: "Enable manual payments",
    registrationEnabled: "Allow public registration of pending accounts",
    androidEnabled: "Enable external payments on Android",
  },
  androidPolicy:
    "Android is disabled by default. Enable only for an authorized distribution channel; manual payments do not bypass Google Play rules for digital content.",
  instructionsHelp:
    "Provide the beneficiary, destination phone or account and payment steps. Do not publish passwords or credentials.",
  availableMethods: "Available methods",
  planSnapshotHelp:
    "Each request keeps its original price and months, even if you change these periods later.",
  planEnabled: "Available for new requests",
  removePlan: "Remove period",
  addPlan: "Add period",
  saved: "Settings saved.",
  saving: "Saving…",
  pendingAccount: "Awaiting activation (no content access)",
  pendingAccountHelp:
    "Pending accounts need payment approval or explicit complimentary activation. This is not unlimited access.",
  courtesyHelp:
    "Assigning months here is a complimentary grant or adjustment; it does not record a payment. Verify payments under Manual payments.",
  methods: { YAPE: "Yape", PLIN: "Plin", TRANSFER: "Bank transfer" },
  status: {
    PENDING: "Awaiting review",
    APPROVED: "Confirmed",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
  },
};
export const billingPt: BillingTranslations = {
  title: "Assinatura e pagamentos",
  activateTitle: "Ative sua conta",
  register: "Criar conta",
  registering: "Criando conta…",
  addMethod: "Adicionar método de pagamento",
  removeMethod: "Remover método",
  noMethods: "Adicione Yape, Plin ou transferência bancária com os dados do destinatário.",
  recipient: "Titular",
  phone: "Número de celular",
  bank: "Banco",
  bankAccount: "Número da conta ou CCI",
  paymentDestination: "Dados para pagar",
  destinationsHelp:
    "Configure um destinatário por método. O usuário verá os dados do método selecionado.",
  destinationSafety:
    "Celular peruano: 9 dígitos, começando com 9. Conta ou CCI: de 6 a 24 dígitos, sem espaços. Publique apenas dados para receber pagamentos; nunca senhas, números de cartão ou códigos de segurança.",
  noDestination:
    "Este método ainda não tem dados para receber pagamentos. Entre em contato com o administrador.",
  registrationPlan: "Por quantos meses você quer assinar?",
  choosePlan: "Selecione um período",
  chooseMethod: "Selecione um método de pagamento",
  registrationPlanHelp:
    "Sua escolha será informada ao administrador. Não é um pagamento nem ativa sua conta. Você pode mudar o período ao informar o pagamento.",
  requestedMonths_one:
    "Solicitou {{count}} mês ao se cadastrar. Esta escolha não credita um pagamento nem ativa a assinatura.",
  requestedMonths_other:
    "Solicitou {{count}} meses ao se cadastrar. Esta escolha não credita um pagamento nem ativa a assinatura.",
  registrationHelp:
    "Crie sua conta e solicite a ativação. O acesso ao conteúdo começa após a verificação do pagamento.",
  registrationDisabled: "O cadastro não está disponível. Entre em contato com o administrador.",
  backToLogin: "Voltar para entrar",
  passwordHelp: "Use pelo menos 12 caracteres e não inclua seu e-mail.",
  pendingActivation: "Sua conta aguarda ativação.",
  restrictedHelp:
    "Gerencie sua assinatura aqui. O catálogo permanece bloqueado até ativar seu acesso.",
  plan: "Período",
  plans: "Períodos e preços",
  months: "Meses",
  monthCount_one: "{{count}} mês",
  monthCount_other: "{{count}} meses",
  amount: "Valor",
  pricePEN: "Preço (S/)",
  method: "Método utilizado",
  reference: "Número da operação",
  paidAt: "Data e hora do pagamento",
  notes: "Observações (opcional)",
  evidence: "Imagem do comprovante (obrigatória)",
  evidenceAlt: "Comprovante de pagamento anexado",
  chooseEvidence: "Selecionar imagem do comprovante",
  discardEvidence: "Descartar arquivo",
  changeEvidence: "Alterar imagem",
  dropEvidence: "Arraste seu comprovante aqui ou clique para escolher",
  dropEvidenceNow: "Solte a imagem para anexá-la",
  evidenceFormats: "Uma imagem JPG, PNG ou WebP · até 5 MiB",
  evidenceHelp:
    "Não inclua senhas nem códigos de segurança. Apenas você e administradores autorizados poderão vê-la.",
  invalidEvidence: "Selecione uma imagem JPEG, PNG ou WebP de até 5 MiB.",
  removeEvidence: "Remover imagem",
  viewEvidence: "Ver comprovante",
  hideEvidence: "Ocultar comprovante",
  instructions: "Instruções de pagamento",
  externalPayment:
    "Pague pelo Yape, Plin ou seu banco. Depois volte e informe a operação; o Zynema não cobra automaticamente.",
  pendingHelp:
    "A assinatura será atualizada quando um administrador verificar o recebimento. Enviar a solicitação não concede acesso.",
  newRequest: "Informar um pagamento",
  submit: "Enviar para análise",
  sending: "Enviando…",
  sent: "Solicitação enviada para análise.",
  history: "Histórico de solicitações",
  empty: "Ainda não há solicitações nesta visualização.",
  reason: "Motivo",
  newExpiration: "Novo vencimento",
  cancelRequest: "Cancelar solicitação",
  cancelWarning:
    "A solicitação será cancelada e nenhum mês será creditado. Isso não reembolsa um pagamento externo.",
  approve: "Confirmar recebimento e ativar",
  approveWarning:
    "Verifique o recebimento real no banco, Yape ou Plin antes de confirmar. Uma captura não confirma o pagamento. Os meses serão creditados uma única vez.",
  reject: "Rejeitar",
  confirmReject: "Rejeitar com motivo",
  reviewTitle: "Pagamentos manuais",
  reviewHelp: "Analise solicitações de primeira ativação e renovação.",
  filter: "Filtrar por estado",
  all: "Todos",
  historyLimit: "Cada visualização mostra as últimas 100 solicitações.",
  disabled:
    "Pagamentos manuais indisponíveis. Entre em contato com o administrador para ativar ou renovar sua conta.",
  unlimitedHelp:
    "Seu acesso não tem vencimento. Não é necessário renovar; entre em contato com o administrador para alterá-lo.",
  settingsTitle: "Configurar pagamentos",
  settingsHelp:
    "Defina períodos, preços e dados para receber pagamentos antes de habilitar o cadastro.",
  availability: "Disponibilidade",
  availabilityHelp:
    "Estas opções não alteram solicitações enviadas nem ativam contas automaticamente.",
  config: {
    enabled: "Habilitar pagamentos manuais",
    registrationEnabled: "Permitir cadastro público de contas pendentes",
    androidEnabled: "Habilitar pagamentos externos no Android",
  },
  androidPolicy:
    "Android desabilitado por padrão. Habilite apenas para um canal autorizado; pagamentos manuais não dispensam as regras do Google Play sobre conteúdo digital.",
  instructionsHelp:
    "Informe beneficiário, telefone ou conta de destino e instruções. Não publique senhas ou credenciais.",
  availableMethods: "Métodos disponíveis",
  planSnapshotHelp:
    "Cada solicitação mantém o preço e os meses originais, mesmo que você altere os períodos depois.",
  planEnabled: "Disponível para novas solicitações",
  removePlan: "Remover período",
  addPlan: "Adicionar período",
  saved: "Configuração salva.",
  saving: "Salvando…",
  pendingAccount: "Aguardando ativação (sem acesso ao conteúdo)",
  pendingAccountHelp:
    "Uma conta pendente precisa de aprovação do pagamento ou ativação explícita de cortesia. Não é acesso sem vencimento.",
  courtesyHelp:
    "Atribuir meses neste formulário é uma cortesia ou ajuste; não registra um pagamento. Verifique pagamentos em Pagamentos manuais.",
  methods: { YAPE: "Yape", PLIN: "Plin", TRANSFER: "Transferência bancária" },
  status: {
    PENDING: "Aguardando análise",
    APPROVED: "Confirmado",
    REJECTED: "Rejeitado",
    CANCELLED: "Cancelado",
  },
};
