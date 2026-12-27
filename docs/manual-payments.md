# Plan e implementación: suscripciones con pago manual

## Objetivo aprobado

Servidor, web responsive y Android comparten registro de cuentas pendientes, solicitud de primera activación o renovación, imagen obligatoria del comprobante para nuevas solicitudes y revisión humana. No hay pasarela ni acreditación automática. TV e iOS quedan fuera del flujo de compras. La captura no prueba por sí sola un ingreso: el administrador debe verificarlo externamente.

## Decisiones iniciales

- Comprobante obligatorio en nuevas solicitudes: una imagen JPEG, PNG o WebP de hasta 5 MiB. Privada y validada por contenido real. En `/subscription`, la web ofrece una zona accesible de arrastrar/seleccionar con vista previa, nombre del archivo y opción de quitar o descartar; rechaza múltiples imágenes. Tras quitar o descartar un archivo hay que adjuntar una imagen válida para enviar. No se puede modificar durante el envío. El servidor rechaza solicitudes nuevas sin imagen con `BILLING_EVIDENCE_REQUIRED`.
- El formulario solicita **Número de operación**, sin fecha/hora editable. El servidor fija `paidAt` y `createdAt` con el mismo instante de recepción. Los reintentos conservan la fecha original; las observaciones son opcionales y el último campo del formulario. Los registros históricos no se reescriben.
- Android: flujo externo desactivado por defecto; solo habilitar para un canal de distribución autorizado tras revisar sus reglas. No se presume autorización de Google Play.
- Registro público configurable y desactivado por defecto hasta configurar destinos de pago y precios.
- Nuevas cuentas públicas pendientes de activación, nunca ilimitadas por tener `expiresAt = null`.
- Cuentas existentes conservan su acceso. Suspensión, eliminación, cambio obligatorio de contraseña y límites de dispositivos se mantienen independientes.
- Una solicitud pendiente por usuario. Precio, meses y moneda quedan congelados al enviarla.
- Primera activación desde la aprobación; renovación desde el mayor entre ahora y el vencimiento. No convertir acceso ilimitado en temporal sin acción explícita.
- Confirmar, auditar y acreditar en una transacción; reintentos no duplican meses. Cancelar/rechazar conserva historial.
- Borrador Android acotado por servidor y cuenta; sin contraseña; conserva datos al cambiar de app. La imagen debe seguir accesible o volver a seleccionarse.

## Etapas de trabajo

1. Migración y servidor: estado pendiente, configuración, registro, solicitudes, evidencia privada, permisos y aprobación.
2. Dashboard web: destinos de pago/períodos, revisión, evidencia e historial; alta administrativa pendiente o de cortesía.
3. Web cliente: registro, activación/renovación, imagen, seguimiento, cancelación y acceso restringido.
4. Android: mismo contrato, registro, estado y días restantes, selector del sistema, borrador y reintentos.
5. Pruebas de seguridad, concurrencia, validación, compilación y navegador mediante `playwright-cli`.

## Contrato API compartido

Todas las rutas están bajo `/api`; respuestas JSON envueltas por el interceptor existente (`{ data: ... }`). Fechas ISO UTC. Importes enteros en céntimos PEN. Roles de revisión: ADMIN solo usuarios USER; ROOT también ADMIN. Nunca acceso a evidencias ajenas fuera de ese alcance.

### Configuración

- `GET /billing/settings` público: `{ enabled, registrationEnabled, androidEnabled, destinations, methods, plans, instructions: "" }` (solo períodos habilitados).
- `GET /billing/admin/settings` y `PUT /billing/admin/settings`: misma estructura, todos los períodos.
- Configuración: `enabled:boolean`, `registrationEnabled:boolean`, `androidEnabled:boolean`, `destinations:PaymentDestination[]`, `methods:('YAPE'|'PLIN'|'TRANSFER')[]`, `plans:{id:string,name:string,months:number,amountCents:number,currency:'PEN',enabled:boolean}[]`.
- Destinos permitidos, como máximo uno por método:
  - Yape: `{method:'YAPE',holder:string,phone:string}`.
  - Plin: `{method:'PLIN',holder:string,phone:string}`.
  - Transferencia: `{method:'TRANSFER',holder:string,bank:string,account:string}`.
- `phone` es un celular peruano de 9 dígitos, empezando por 9. `account` admite 6–24 dígitos, preservando ceros iniciales, sin espacios ni guiones. El titular y banco tienen hasta 100 caracteres. No se admiten tarjetas, claves ni códigos de seguridad como campos.
- `methods` debe corresponder exactamente a los destinos, sin duplicados. El servidor no permite habilitar pagos sin destinos y al menos un período habilitado. `instructions` queda obsoleto: opcional al escribir, se almacena y publica vacío por compatibilidad. Ya no hay textarea de instrucciones ni se muestran instrucciones antiguas.
- La web añade/quita métodos mediante Select de shadcn y muestra campos específicos. Los selectores de período del registro y de período/método del reporte también usan shadcn. Web y Android muestran únicamente los datos del método elegido antes de enviar el reporte.
- Inicialmente todo deshabilitado, sin precios ni destinatarios ficticios.
- Requiere `apps/server/prisma/migrations/20261225000000_payment_destinations/migration.sql`. Añade JSONB `BillingSettings.destinations` con `[]` por defecto. Las configuraciones antiguas quedan efectivamente deshabilitadas para nuevos pagos/registros hasta que el administrador configure destinatarios y guarde; no se intenta interpretar texto libre como un número bancario. Las suscripciones y solicitudes anteriores no se modifican ni se impide revisar pagos pendientes. Desplegar servidor/web compatibles juntos; actualizar Android para visualizar los destinos.

### Registro y sesión

- `POST /auth/register`: `{ name,email,password,confirmation,device,planId? }`; devuelve sesión nativa normal. Solo si registro configurado. `POST /auth/web/register` equivalente con cookie web y control de origen, igual al login web.
- Registro no crea acceso al catálogo. Login/refresh permite volver a la gestión restringida de cuentas pendientes o vencidas.
- `GET /account/subscription` añade estado `pending` para cuentas pendientes, con `daysRemaining:0`; mantiene `active|expired|unlimited`, `expiresAt`, `serverNow`.
- Cuenta de sesión añade `activationPending:boolean`. Endpoints propios de gestión de pago admiten pendiente/vencido; contenido no.

### Solicitudes del usuario

- `GET /billing/requests`: últimas 100 solicitudes propias (array, orden descendente).
- `POST /billing/requests`: multipart con `payload` (JSON string) y `evidence` (imagen obligatoria para nuevas solicitudes).
- Payload: `{ operationId:UUID,planId:string,method:'YAPE'|'PLIN'|'TRANSFER',reference:string,notes?:string,channel:'WEB'|'ANDROID' }`.
- `POST /billing/requests/:id/cancel`: cancela solo pendiente propia.
- `GET /billing/requests/:id/evidence`: imagen binaria privada autenticada, no JSON; cabeceras `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`.
- Registro de solicitud: `{ id,userId,status:'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED',planName,months,amountCents,currency,method,reference,paidAt,notes,hasEvidence,createdAt,reviewedAt,reviewReason,previousExpiresAt,newExpiresAt,user?:{id,name,email,role} }`.
- `operationId` estable por envío/reintentos. Duplicado con distinto contenido: conflicto, nunca segunda acreditación. Por compatibilidad se acepta `paidAt?:ISODateTime` de clientes anteriores, pero no determina la fecha de una solicitud nueva. Los reintentos históricos con su huella anterior (incluyendo solicitudes antiguas sin imagen) siguen siendo idempotentes, incluso si el cliente actualizado omite `paidAt`. La respuesta conserva la propiedad `paidAt` por compatibilidad; para nuevas solicitudes equivale al instante de envío recibido por el servidor, no a una fecha de pago declarada por el usuario.

### Administración

- `GET /billing/admin/requests?status=PENDING` (estado opcional): últimas 100, con usuario.
- `POST /billing/admin/requests/:id/approve`: sin cuerpo; aprobación idempotente.
- `POST /billing/admin/requests/:id/reject`: `{ reason:string }` obligatorio.
- Evidencia usa la misma ruta protegida y permiso por propietario/alcance administrativo.
- Alta administrativa incorpora `activationPending` explícito. Asignación manual de meses sigue siendo cortesía/ajuste, no inventa un pago. Los pagos reales se registran mediante solicitud y revisión.

## Elección de meses al registrarse

- Web y Android permiten elegir un período habilitado antes de crear la cuenta, mostrando nombre, meses y precio. El administrador configura esas opciones en `/admin/payments/settings` (por ejemplo 1, 3 o 6 meses).
- Se envía `planId`, nunca una cantidad de meses o un precio arbitrarios. El servidor vuelve a validar el período habilitado dentro de la transacción de registro y guarda `User.requestedSubscriptionMonths` como intención histórica. Un período retirado/deshabilitado se rechaza con `BILLING_OPTION_UNAVAILABLE`.
- En **Usuarios → Editar → Suscripción** se muestran los meses solicitados. Si la cuenta está pendiente, ese número se propone para una activación manual; el administrador todavía debe desmarcar el estado pendiente y guardar. No cambia automáticamente el vencimiento.
- Elegir un período **no genera una solicitud de pago, no acredita dinero ni activa acceso**. Al informar el pago, el usuario puede elegir otro período; se aplicará el precio vigente y el snapshot de esa solicitud, no el del registro.
- `planId` es opcional únicamente por compatibilidad con clientes anteriores; en ese caso la intención queda `null`. Las nuevas pantallas de registro exigen una elección. Las cuentas existentes no reciben meses ni pierden acceso.
- Requiere aplicar `apps/server/prisma/migrations/20261224010000_registration_subscription_choice/migration.sql` antes de usar el servidor actualizado. Añade una columna nullable, con restricción 1–120. No se aplicó sobre la base de la aplicación; solo sobre PostgreSQL aislado de pruebas.
- Verificación de esta ampliación: 14 pruebas de pagos con PostgreSQL/HTTP real, 31 pruebas web, 22 pruebas móviles; compilación y lint server/web, typecheck/lint y exportación Android. Se probó elección de tres meses, persistencia y lectura administrativa, rechazo de período inexistente y de duración inyectada, compatibilidad con registro antiguo y que no se active acceso ni se cree un pago. Navegador: selector obligatorio y responsive es/en/pt, además de regresiones de pagos/suscripciones. La aceptación en APK sigue pendiente, como se indica abajo.

## Operación y validación

### Puesta en marcha

1. Respaldar PostgreSQL y revisar la migración `apps/server/prisma/migrations/20261224000000_manual_payments/migration.sql`. Añade las tablas de configuración/solicitudes y `User.activationPending = false` para preservar las cuentas existentes. Incluye índice parcial de una solicitud pendiente por cuenta. No modifica sus vencimientos.
2. En el entorno de despliegue, con `DATABASE_URL` apuntando explícitamente a la base correcta, ejecutar `pnpm --filter server exec prisma migrate deploy`, `pnpm --filter server db:generate` y `pnpm --filter server build`. Desplegar servidor y web compatibles juntos. Esta implementación no ejecutó la migración en una base de aplicación ni desplegó cambios.
3. Ingresar como administrador activo: **Pagos manuales → Configurar pagos** (`/admin/payments/settings`). Añadir Yape/Plin con celular y titular, o transferencia con banco, titular y cuenta/CCI; definir períodos con sus precios reales en soles. Los destinos son públicos: no introducir claves, credenciales bancarias ni números de tarjeta.
4. Habilitar pagos y registro público solo cuando esa información esté lista. Android tiene su propio interruptor, inicialmente apagado. Elegir el canal de distribución y revisar sus reglas antes de habilitarlo; un pago manual no elude las políticas de Google Play.
5. Reconstruir el development client/APK Android por las nuevas dependencias nativas. Una actualización OTA no incorpora el selector de imágenes. Véase `apps/mobile/DEPENDENCIES.md`.
6. Hacer una operación de aceptación controlada: registro pendiente → rechazo del envío sin imagen → envío con comprobante → comprobación externa del ingreso → aprobación → acceso y vencimiento correctos. Probar también rechazo y reintento. No aprobar solo porque exista una captura.

La cuenta pendiente puede iniciar sesión para gestionar su activación, pero no acceder a catálogo, perfiles ni reproducción. Una cuenta vencida conserva la gestión restringida. Una suspensión sigue bloqueando ambas. El administrador puede crear una cuenta pendiente o asignar una suscripción de cortesía; esto último no produce un registro ficticio de pago.

### Evidencias y retención

- Los nuevos comprobantes se suben a **Cloudinary**, carpeta **`payment-receipts`**, con tipo de entrega **`authenticated`**. Su `public_id` es `payment-receipts/<UUID>` sin datos personales. PostgreSQL conserva solo `evidencePublicId` y MIME; las imágenes antiguas `BYTEA` siguen siendo legibles, sin migración masiva ni subida automática. Historiales no exponen bytes, identificadores de Cloudinary ni URLs firmadas. El endpoint binario conserva autenticación/alcance administrativo y descarga en el servidor mediante una URL privada de 60 segundos; un administrador vencido no puede ver evidencias ajenas.
- Requiere las variables existentes `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`. Nunca llegan al navegador/Android. `CLOUDINARY_FOLDER_MODE=dynamic` es el valor por defecto y usa `asset_folder`; para un entorno antiguo de Cloudinary con carpetas fijas, usar `CLOUDINARY_FOLDER_MODE=fixed` (usa `folder`). Ambos guardan en `payment-receipts`. Si falta configuración o falla la subida, no se crea la solicitud ni se guarda una copia nueva en PostgreSQL.
- Aplicar `apps/server/prisma/migrations/20261225010000_cloudinary_payment_receipts/migration.sql`, regenerar Prisma y reconstruir el servidor para instalar `cloudinary`. La migración añade una columna/índice y adapta la restricción de integridad para permitir un único almacenamiento por comprobante, sin mover ni eliminar imágenes históricas. No se ejecuta automáticamente contra la base de aplicación. No cambiar de cuenta Cloudinary sin migrar primero sus activos privados.
- Límites: 5 MiB, JPEG/PNG/WebP no animado y 20 millones de píxeles. Se comprueba formato real y decodificación completa; MIME o extensión por sí solos no bastan. Configurar el proxy para admitir multipart de algo más de 5 MiB sin eliminar el límite de archivo del servidor.
- Retención implementada: solicitudes **cerradas** con revisión/cancelación hace más de 90 días son candidatas a purga. `POST /api/billing/admin/evidence/cleanup` acepta `{ "dryRun": true }` por defecto y devuelve el número de candidatas; `{ "dryRun": false }` elimina la imagen autenticada en Cloudinary con invalidación (o los bytes antiguos), limpia su referencia/MIME y conserva solicitud, importes, fechas, huella de idempotencia y auditoría. Procesa cada solicitud en una transacción independiente: si falla el proveedor, conserva la referencia para reintentar; elementos anteriores pueden estar ya purgados. `not found` al eliminar es idempotente. Aplica el alcance del administrador; ROOT cubre USER y ADMIN. No elimina solicitudes pendientes.
- Reconciliación de huérfanos: `POST /api/billing/admin/evidence/orphans/cleanup`, **solo ROOT activo**, acepta `{ "dryRun": true, "cursor": "...opcional..." }`. Consulta una página de hasta 100 activos autenticados del prefijo reservado, considera únicamente UUID de este servicio creados hace más de 90 días y verifica que ninguna solicitud los referencia antes de eliminarlos. Devuelve `{count,dryRun,before,nextCursor}`; continuar mientras haya `nextCursor`, incluso si la página devuelve `count: 0`. Requiere permiso de lectura en Admin API de Cloudinary. Usar primero simulación; este directorio/prefijo se reserva para el servicio. No elimina activos recientes, pendientes ni referencias existentes.
- Los reintentos exactos no vuelven a subir la imagen. Un rollback conocido intenta borrar la subida; un commit de resultado incierto nunca borra un activo que podría estar adjunto y deja una advertencia con su identificador. Una subida puede completarse después de un timeout o de caer el proceso: la reconciliación consulta el inventario durable de Cloudinary, no solo filas locales, y permite limpiar esas imágenes huérfanas después del plazo de retención.
- La purga requiere ejecución administrativa explícita: **no hay cron automático ni botón web de limpieza**. Programar un proceso operativo autorizado si se necesita periodicidad. Los backups antiguos de PostgreSQL aún pueden contener evidencias `BYTEA`; definir también la retención, cifrado y control de acceso de PostgreSQL y Cloudinary. Purgar activos/tabla no elimina copias de seguridad anteriores.
- Las imágenes pueden contener datos financieros personales. Pedir solo lo necesario, informar finalidad/retención y no compartirlas fuera de la revisión autorizada.

### Validación del almacenamiento en Cloudinary

23 pruebas de pagos (incluyen SDK simulado, PostgreSQL 18 desechable y HTTP real), 16 de suscripciones, 9 de autenticación, 35 web y 23 móviles: 106 aprobadas. Se comprueban carpeta dinámica/fija, entrega autenticada, configuración ausente, descarga privada acotada, claves fuera del cliente, reintentos sin segunda subida, compensación tras rollback y conservación ante commit incierto, lectura `BYTEA`, restricciones SQL, permisos, retención y reconciliación paginada de subidas tardías sin borrar referencias existentes. Builds/lints server y web, typecheck/lint móvil y lockfile congelado verificados. Las llamadas a Cloudinary se simulan: no se han enviado imágenes ni credenciales a una cuenta real ni aplicado migraciones sobre la base de aplicación. Hacer una carga de aceptación controlada al desplegar con las credenciales reales.

### Validación de la actualización de `/subscription`

15 pruebas de pagos con PostgreSQL 18 aislado y HTTP real, 35 pruebas web y 23 móviles aprobadas. Se verifican imagen obligatoria, fecha asignada por el servidor sin `paidAt` del cliente, reintentos con la fecha original, compatibilidad histórica y rechazo de solicitudes sin imagen sin crear registros. Build/lint server y web, typecheck/lint móvil correctos. `playwright-cli` verifica el nuevo rótulo, ausencia de calendario, observaciones al final, bloqueo sin imagen incluso ante envío programático, arrastrar/seleccionar/quitar archivos y reintento ambiguo estable, además de revisión/aprobación y responsive es/en/pt. No requiere migración nueva y no modifica fechas ni comprobantes de solicitudes existentes.

### Validación inicial y ampliaciones anteriores

- **Servidor:** 74 pruebas aprobadas, sin omitidas, entre pagos (14), suscripciones (16), autenticación (9), perfiles (4), reproducción (20), instalación (3), almacenamiento (2), metadatos (4) y catálogo (2). Base PostgreSQL 18 aislada y desechable, con las ocho migraciones; nunca se usaron las tablas de la aplicación. Incluye concurrencia, rollback de auditoría, idempotencia, roles, registro HTTP real, multipart, respuesta binaria privada y rechazo HTTP 413 de archivos excesivos.
- **Web:** 28 pruebas Node aprobadas; compilación y lint correctos. Mediante `playwright-cli`: configuración responsive es/en/pt a 375/1280 px, alta administrativa pendiente sin acreditación accidental, registro, pagos con imagen y bloqueo sin comprobante, archivo excesivo, reintento ambiguo con el mismo identificador, cancelación, rechazo con motivo, aprobación y desbloqueo. Vencimiento bloquea contenido incluso si falla el refresco de estado. Se repitieron las regresiones de suscripciones y límites de usuarios. Fixtures con componentes reales y HTTP simulado; no es una certificación de un servidor desplegado.
- **Android:** 22 pruebas Node aprobadas, typecheck y lint correctos; exportación de producción Android/Hermes correcta. Cubre utilidades de evidencia, flags, borradores aislados, payload, expiración y política de acceso. Esto verifica código y bundle, **no un APK ni ejecución en dispositivo**.
- **Pendiente de aceptación en dispositivo:** selector/cancelación de foto, accesibilidad/teclado, cambio a Yape/Plin y regreso, borrador al reiniciar, imagen temporal eliminada, pérdida de conexión, aprobación con la app abierta y vencimiento durante reproducción. No había emulador/ADB disponible. La nueva interfaz de pagos Android se entrega inicialmente en español; los errores de API disponen de es/en/pt.
- `git diff --check`, compilaciones server/web y lint de las tres aplicaciones correctos. La web conserva el aviso preexistente de tamaño de chunk. No hubo commit ni despliegue.

### Android: sesión pendiente que volvía al login

La carga global de preferencias se iniciaba solo por estar autenticado. Una cuenta pendiente/vencida recibía `401 UNAUTHORIZED` en `/account/preferences`; el interceptor refrescaba la sesión restringida, repetía la consulta no autorizada y finalmente cerraba la sesión. Ahora las preferencias esperan un estado de suscripción satisfactorio y vigente. La política HTTP trata preferencias/dispositivos/sesiones como rutas que requieren acceso activo: únicamente `/account/subscription` mantiene la excepción de cuenta dentro de `/account`. Las respuestas que llegan después del vencimiento también se descartan sin cerrar una sesión válida.

27 pruebas móviles aprobadas, typecheck y lint correctos. Las nuevas regresiones ejecutan el hook y los interceptores reales con transporte y almacenes aislados: cuenta pendiente sin solicitudes protegidas ni logout, activación posterior/ilimitada, estados de carga/error/vencimiento y respuestas tardías. Una sesión realmente inválida conserva el refresco y cierre ante un segundo `401`. No hay cambios de API, migraciones ni dependencias nativas. En desarrollo basta recargar el JavaScript; un APK autónomo necesita una actualización que incluya el cambio. Falta la comprobación en el dispositivo del usuario.

### Validación obligatoria de los cuatro datos del pago

Web y Android exigen un período habilitado seleccionado, un método habilitado con destinatario, un número de operación no vacío tras quitar espacios (hasta 200 caracteres) y una imagen válida JPEG/PNG/WebP de hasta 5 MiB. Los formularios nuevos empiezan sin período ni método seleccionado; los borradores Android existentes conservan sus datos. Solo las observaciones son opcionales. El botón y el manejador de envío usan la misma validación, por lo que una foto sola o un número compuesto únicamente por espacios no habilitan la solicitud. Los datos incompletos de un borrador pueden guardarse, pero no enviarse.

Verificado con 28 pruebas móviles, 37 web y 23 de pagos del servidor (88 en total), incluyendo PostgreSQL aislado y HTTP real. La API ya exigía estos datos: se ampliaron las regresiones para rechazar campos omitidos/vacíos sin crear solicitudes. `playwright-cli` prueba foto sola, selecciones faltantes, número en blanco, envío programático, formulario completo, reintentos y revisión, además de 18 combinaciones de idioma/tamaño. Compilación/lint web, typecheck/lint móvil y lint del servidor correctos. Sin migraciones ni dependencias nuevas; la verificación física de Android sigue pendiente.

La desactivación de un período/método durante un envío ambiguo continúa requiriendo consultar el historial o al administrador antes de modificar el borrador: la interfaz exige opciones vigentes para enviar, aunque la API conserva la resolución idempotente de operaciones históricas.

### Android: entrada automática tras la activación

La espera de activación/vencimiento usa `/activation`, una ruta restringida distinta de la gestión voluntaria `/subscription`. Cuando el servidor confirma acceso activo o sin vencimiento, el guard de navegación elimina la pantalla restringida de la pila y abre perfiles, incluso si el objeto de cuenta aún tiene `activationPending` antiguo o existe un borrador local de pago. El borrador no se borra ni se envía automáticamente. Una cuenta activa puede seguir abriendo suscripción e historial desde su perfil sin que se la expulse de esa pantalla.

La suscripción se consulta cada 30 segundos con la app en primer plano y se vuelve a comprobar al regresar a ella, aunque la caché todavía sea reciente. No es una notificación push instantánea. Carga/error de estado mantienen el catálogo cerrado; cambio obligatorio de contraseña y sesión cerrada conservan prioridad.

Verificación: 33 pruebas móviles aprobadas, typecheck/lint y exportación Android/Hermes correctos. Las cinco regresiones nuevas ejecutan los componentes reales de rutas/guards con JSX y dependencias aisladas: activación con borrador y metadatos antiguos, acceso ilimitado, gestión voluntaria, vencimiento/renovación, carga/error y prioridades de autenticación, además de la configuración de refresco. Esto no monta un navegador nativo: falta la aceptación en un dispositivo Android. No requiere migraciones ni dependencias nuevas; recargar Metro o actualizar el APK autónomo.

### Android: seleccionar un perfil una sola vez

La primera selección de perfil vaciaba toda la caché, incluida la consulta de suscripción. Eso hacía que la navegación volviera a comprobar acceso y regresara a perfiles; la segunda selección del mismo perfil ya no limpiaba la caché y sí abría Home. Ahora el cambio conserva las consultas de pagos/suscripción, que pertenecen a la cuenta, sin renovar su fecha de comprobación ni su vencimiento. Sigue cancelando peticiones, eliminando consultas ajenas a ese ámbito y limpiando mutaciones del perfil anterior. El cierre/cambio de sesión o servidor y el cambio obligatorio de contraseña mantienen la limpieza completa.

Verificado con 37 pruebas móviles, typecheck/lint y exportación Android/Hermes. Las cuatro regresiones nuevas usan Zustand, QueryClient y QueryObserver reales con almacenamiento nativo aislado: primera selección con suscripción verificada, cambio de perfil con petición tardía cancelada, refresco de suscripción en vuelo y prioridades de sesión/contraseña. No requiere migraciones ni dependencias; falta confirmar la navegación en un dispositivo Android.

### Repetir pruebas

Desde la raíz (variables `*_TEST_DATABASE_URL` siempre contra una base **desechable y migrada**, nunca producción):

```sh
pnpm --filter server test:billing
pnpm --filter server test:subscription
pnpm --filter server test:auth
node --test apps/web/tests/*.test.mjs
node --test apps/mobile/tests/*.test.mjs
pnpm --filter mobile typecheck
pnpm --filter mobile lint
pnpm --filter mobile exec expo export --platform android --output-dir /tmp/zynema-android-check
```

Para habilitar las integraciones de pagos, definir `BILLING_TEST_DATABASE_URL`; otras suites usan `SUBSCRIPTION_TEST_DATABASE_URL`, `PROFILE_TEST_DATABASE_URL`, `PLAYBACK_TEST_DATABASE_URL` y `CATALOG_TEST_DATABASE_URL`. Sin estas variables las pruebas de base de datos se omiten. Para navegador, iniciar Vite, leer la skill `playwright-cli` y ejecutar los fixtures `apps/web/tests/manual-payments.playwright.txt`, `apps/web/tests/subscription.playwright.txt` y `apps/web/tests/user-limits.playwright.txt` mediante `playwright-cli run-code --filename=...`. No usar runners de navegador alternativos.
