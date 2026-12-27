export const billingErrors = {
  es: {
    BILLING_DISABLED: "Los pagos no están disponibles en este canal. Contacta al administrador.",
    REGISTRATION_DISABLED: "El registro público no está disponible.",
    BILLING_OPERATION_CONFLICT:
      "Este envío ya se recibió con otros datos. Actualiza el historial antes de enviar otra solicitud.",
    BILLING_OPTION_UNAVAILABLE:
      "El período o método cambió. Actualiza las opciones antes de pagar o informar la operación.",
    UNLIMITED_SUBSCRIPTION:
      "Esta cuenta no tiene vencimiento. No necesita una renovación temporal.",
    BILLING_REQUEST_PENDING:
      "Ya tienes una solicitud pendiente. Actualiza el historial para consultarla.",
    BILLING_REQUEST_REVIEWED: "Esta solicitud ya fue revisada o cancelada. Actualiza el historial.",
    BILLING_EVIDENCE_REQUIRED: "Adjunta la imagen del comprobante antes de enviar la solicitud.",
    RECEIPTS_NOT_CONFIGURED:
      "El almacenamiento de comprobantes no está configurado. Contacta al administrador.",
    RECEIPT_UPLOAD_FAILED: "No se pudo guardar el comprobante. Reintenta sin cambiar la solicitud.",
    RECEIPT_DOWNLOAD_FAILED: "No se pudo cargar el comprobante. Inténtalo de nuevo.",
    RECEIPT_DELETE_FAILED: "No se pudo eliminar el comprobante. Reintenta la limpieza.",
    INVALID_EVIDENCE:
      "La imagen no es válida. Usa JPEG, PNG o WebP, sin animación, de hasta 5 MiB.",
    INVALID_PAYLOAD: "No se pudieron leer los datos. Revisa el formulario y vuelve a enviarlo.",
    PAYLOAD_TOO_LARGE: "El archivo supera el tamaño permitido (5 MiB para evidencias de pago).",
  },
  en: {
    BILLING_DISABLED: "Payments are unavailable on this channel. Contact the administrator.",
    REGISTRATION_DISABLED: "Public registration is unavailable.",
    BILLING_OPERATION_CONFLICT:
      "This submission was already received with different details. Refresh history before sending another request.",
    BILLING_OPTION_UNAVAILABLE:
      "The period or method changed. Refresh the options before paying or reporting the transaction.",
    UNLIMITED_SUBSCRIPTION:
      "This account has no expiry date and does not need a fixed-term renewal.",
    BILLING_REQUEST_PENDING: "You already have a pending request. Refresh history to view it.",
    BILLING_REQUEST_REVIEWED: "This request was already reviewed or cancelled. Refresh history.",
    BILLING_EVIDENCE_REQUIRED: "Attach the receipt image before submitting the request.",
    RECEIPTS_NOT_CONFIGURED: "Receipt storage is not configured. Contact the administrator.",
    RECEIPT_UPLOAD_FAILED: "The receipt could not be saved. Retry without changing the request.",
    RECEIPT_DOWNLOAD_FAILED: "The receipt could not be loaded. Please try again.",
    RECEIPT_DELETE_FAILED: "The receipt could not be deleted. Retry the cleanup.",
    INVALID_EVIDENCE: "Invalid image. Use a non-animated JPEG, PNG or WebP up to 5 MiB.",
    INVALID_PAYLOAD: "The details could not be read. Check the form and submit again.",
    PAYLOAD_TOO_LARGE: "The file exceeds the allowed size (5 MiB for payment evidence).",
  },
  pt: {
    BILLING_DISABLED:
      "Os pagamentos não estão disponíveis neste canal. Entre em contato com o administrador.",
    REGISTRATION_DISABLED: "O cadastro público não está disponível.",
    BILLING_OPERATION_CONFLICT:
      "Este envio já foi recebido com outros dados. Atualize o histórico antes de enviar outra solicitação.",
    BILLING_OPTION_UNAVAILABLE:
      "O período ou método mudou. Atualize as opções antes de pagar ou informar a operação.",
    UNLIMITED_SUBSCRIPTION: "Esta conta não tem vencimento e não precisa de renovação temporária.",
    BILLING_REQUEST_PENDING:
      "Você já tem uma solicitação pendente. Atualize o histórico para consultá-la.",
    BILLING_REQUEST_REVIEWED:
      "Esta solicitação já foi analisada ou cancelada. Atualize o histórico.",
    BILLING_EVIDENCE_REQUIRED: "Anexe a imagem do comprovante antes de enviar a solicitação.",
    RECEIPTS_NOT_CONFIGURED:
      "O armazenamento de comprovantes não está configurado. Contate o administrador.",
    RECEIPT_UPLOAD_FAILED:
      "Não foi possível salvar o comprovante. Tente novamente sem alterar a solicitação.",
    RECEIPT_DOWNLOAD_FAILED: "Não foi possível carregar o comprovante. Tente novamente.",
    RECEIPT_DELETE_FAILED: "Não foi possível excluir o comprovante. Tente a limpeza novamente.",
    INVALID_EVIDENCE: "Imagem inválida. Use JPEG, PNG ou WebP sem animação, de até 5 MiB.",
    INVALID_PAYLOAD: "Não foi possível ler os dados. Confira o formulário e envie novamente.",
    PAYLOAD_TOO_LARGE:
      "O arquivo excede o tamanho permitido (5 MiB para comprovantes de pagamento).",
  },
};
