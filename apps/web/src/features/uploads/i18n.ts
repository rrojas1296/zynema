export const uploadQueueEs = {
  title: "Centro de subidas",
  help: "Las subidas continúan mientras navegas por Zynema. Si cierras o recargas el navegador, vuelve a seleccionar el archivo para reanudarlo.",
  open: "Ver subidas",
  add: "Añadir archivos",
  added: "Archivos añadidos a la cola. Puedes cambiar de página.",
  empty: "Todavía no hay subidas",
  emptyHelp: "Añade películas o episodios desde el catálogo para empezar.",
  pause: "Pausar",
  resume: "Reanudar",
  retry: "Reintentar",
  cancel: "Cancelar subida",
  confirmCancel: "¿Cancelar esta subida y eliminar sus datos incompletos?",
  selectFile: "Seleccionar archivo",
  refresh: "Actualizar estados",
  speed: "{{speed}}/s · aproximadamente {{minutes}} min",
  transfer: "Transferencia",
  processingHelp:
    "Archivo recibido. El servidor continúa la validación aunque cierres esta página.",
  needsFile:
    "Vuelve a seleccionar el archivo original. Se comprobarán los bloques recibidos antes de continuar.",
  active: "{{count}} subidas pendientes",
  noBytes: "La validación no es una nueva subida.",
  CANCELLING: "Cancelando",
  PENDING: "En cola",
  PREPARING: "Preparando",
  VERIFYING: "Verificando archivo",
  UPLOADING: "Subiendo",
  PAUSED: "Pausado",
  NEEDS_FILE: "Necesita archivo",
  RETRY_WAIT: "Esperando para reintentar",
  OTHER_TAB: "Activo en otra pestaña",
  QUEUED: "Esperando validación",
  PROCESSING: "Validando",
  READY: "Listo",
  ERROR: "Error",
  CANCELLED: "Cancelado",
};
export const uploadQueueEn: typeof uploadQueueEs = {
  title: "Upload center",
  help: "Uploads continue as you browse Zynema. If you close or reload the browser, select the file again to resume.",
  open: "View uploads",
  add: "Add files",
  added: "Files added to the queue. You can navigate away.",
  empty: "No uploads yet",
  emptyHelp: "Add movies or episodes from the catalog to get started.",
  pause: "Pause",
  resume: "Resume",
  retry: "Retry",
  cancel: "Cancel upload",
  confirmCancel: "Cancel this upload and delete its incomplete data?",
  selectFile: "Select file",
  refresh: "Refresh statuses",
  speed: "{{speed}}/s · about {{minutes}} min",
  transfer: "Transfer",
  processingHelp: "File received. The server continues validation even if you close this page.",
  needsFile: "Select the original file again. Received chunks will be checked before continuing.",
  active: "{{count}} pending uploads",
  noBytes: "Validation is not another upload.",
  CANCELLING: "Cancelling",
  PENDING: "Queued",
  PREPARING: "Preparing",
  VERIFYING: "Verifying file",
  UPLOADING: "Uploading",
  PAUSED: "Paused",
  NEEDS_FILE: "File required",
  RETRY_WAIT: "Waiting to retry",
  OTHER_TAB: "Active in another tab",
  QUEUED: "Awaiting validation",
  PROCESSING: "Validating",
  READY: "Ready",
  ERROR: "Error",
  CANCELLED: "Cancelled",
};
export const uploadQueuePt: typeof uploadQueueEs = {
  title: "Central de uploads",
  help: "Os uploads continuam enquanto você navega pelo Zynema. Se fechar ou recarregar o navegador, selecione o arquivo novamente para retomar.",
  open: "Ver uploads",
  add: "Adicionar arquivos",
  added: "Arquivos adicionados à fila. Você pode mudar de página.",
  empty: "Nenhum upload ainda",
  emptyHelp: "Adicione filmes ou episódios pelo catálogo para começar.",
  pause: "Pausar",
  resume: "Retomar",
  retry: "Tentar novamente",
  cancel: "Cancelar upload",
  confirmCancel: "Cancelar este upload e excluir seus dados incompletos?",
  selectFile: "Selecionar arquivo",
  refresh: "Atualizar estados",
  speed: "{{speed}}/s · cerca de {{minutes}} min",
  transfer: "Transferência",
  processingHelp:
    "Arquivo recebido. O servidor continua a validação mesmo se você fechar esta página.",
  needsFile:
    "Selecione o arquivo original novamente. Os blocos recebidos serão verificados antes de continuar.",
  active: "{{count}} uploads pendentes",
  noBytes: "A validação não é um novo upload.",
  CANCELLING: "Cancelando",
  PENDING: "Na fila",
  PREPARING: "Preparando",
  VERIFYING: "Verificando arquivo",
  UPLOADING: "Enviando",
  PAUSED: "Pausado",
  NEEDS_FILE: "Precisa do arquivo",
  RETRY_WAIT: "Aguardando nova tentativa",
  OTHER_TAB: "Ativo em outra aba",
  QUEUED: "Aguardando validação",
  PROCESSING: "Validando",
  READY: "Pronto",
  ERROR: "Erro",
  CANCELLED: "Cancelado",
};
const es = {
  UPLOAD_NETWORK_ERROR:
    "No se pudo comunicar con el servidor. Se conserva lo recibido; vuelve a intentarlo al recuperar la conexión.",
  UPLOAD_FILE_MISMATCH:
    "El archivo no coincide con los bloques recibidos. Selecciona el archivo original; no se enviaron nuevos bloques.",
  UPLOAD_FILE_REQUIRED: "Selecciona el archivo original para continuar.",
  UPLOAD_OTHER_TAB:
    "Otra pestaña está enviando este archivo. Continúa allí o reanuda aquí cuando termine.",
  UPLOAD_BROWSER_LOCK_REQUIRED:
    "Usa un navegador actualizado con HTTPS para coordinar las subidas de forma segura.",
  UPLOAD_PERSISTENCE_UNAVAILABLE:
    "No se pudo guardar la cola en este navegador. No cierres la pestaña hasta que se reciban los archivos.",
  UPLOAD_QUEUE_LIMIT:
    "La cola admite hasta 100 archivos pendientes. Espera a que terminen algunos.",
  UPLOAD_SESSION_REQUIRED: "Se necesita una sesión administrativa activa para subir archivos.",
  UPLOAD_TARGET_CONFLICT:
    "La asignación cambió. Revisa el título antes de volver a añadir el archivo.",
  UPLOAD_TARGET_REQUIRED: "Asigna una película o episodio antes de subir el archivo.",
  UPLOAD_INVALID_FILE:
    "Selecciona un video admitido, de hasta 64 GiB y con un nombre de hasta 255 caracteres.",
  UPLOAD_INVALID_MANIFEST:
    "La sesión tiene datos de transferencia no válidos. Actualiza los estados antes de continuar.",
};
export const uploadQueueErrors = {
  es,
  en: {
    UPLOAD_NETWORK_ERROR:
      "Could not reach the server. Received data is retained; retry when the connection returns.",
    UPLOAD_FILE_MISMATCH:
      "This file does not match the received chunks. Select the original file; no new chunks were sent.",
    UPLOAD_FILE_REQUIRED: "Select the original file to continue.",
    UPLOAD_OTHER_TAB:
      "Another tab is uploading this file. Continue there or resume here when it stops.",
    UPLOAD_BROWSER_LOCK_REQUIRED:
      "Use an up-to-date browser with HTTPS to coordinate uploads safely.",
    UPLOAD_PERSISTENCE_UNAVAILABLE:
      "Could not save the queue in this browser. Keep this tab open until files are received.",
    UPLOAD_QUEUE_LIMIT:
      "The queue supports up to 100 pending files. Wait for some uploads to finish.",
    UPLOAD_SESSION_REQUIRED: "An active administrator session is required to upload files.",
    UPLOAD_TARGET_CONFLICT:
      "The assignment changed. Review the title before adding the file again.",
    UPLOAD_TARGET_REQUIRED: "Assign a movie or episode before uploading.",
    UPLOAD_INVALID_FILE:
      "Select a supported video up to 64 GiB with a filename up to 255 characters.",
    UPLOAD_INVALID_MANIFEST:
      "The session has invalid transfer data. Refresh its status before continuing.",
  },
  pt: {
    UPLOAD_NETWORK_ERROR:
      "Não foi possível acessar o servidor. Os dados recebidos foram mantidos; tente novamente quando a conexão voltar.",
    UPLOAD_FILE_MISMATCH:
      "O arquivo não corresponde aos blocos recebidos. Selecione o arquivo original; nenhum novo bloco foi enviado.",
    UPLOAD_FILE_REQUIRED: "Selecione o arquivo original para continuar.",
    UPLOAD_OTHER_TAB:
      "Outra aba está enviando este arquivo. Continue nela ou retome aqui quando parar.",
    UPLOAD_BROWSER_LOCK_REQUIRED:
      "Use um navegador atualizado com HTTPS para coordenar uploads com segurança.",
    UPLOAD_PERSISTENCE_UNAVAILABLE:
      "Não foi possível salvar a fila neste navegador. Mantenha esta aba aberta até receber os arquivos.",
    UPLOAD_QUEUE_LIMIT: "A fila admite até 100 arquivos pendentes. Aguarde alguns terminarem.",
    UPLOAD_SESSION_REQUIRED: "É necessária uma sessão administrativa ativa para enviar arquivos.",
    UPLOAD_TARGET_CONFLICT:
      "A atribuição mudou. Revise o título antes de adicionar o arquivo novamente.",
    UPLOAD_TARGET_REQUIRED: "Atribua um filme ou episódio antes de enviar o arquivo.",
    UPLOAD_INVALID_FILE:
      "Selecione um vídeo compatível de até 64 GiB e nome de até 255 caracteres.",
    UPLOAD_INVALID_MANIFEST:
      "A sessão tem dados de transferência inválidos. Atualize os estados antes de continuar.",
  },
} satisfies Record<string, Record<keyof typeof es, string>>;
