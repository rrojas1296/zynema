# Suscripciones de cuentas (server + web)

La fecha `User.expiresAt` sigue siendo la fuente de verdad. `null` significa **sin vencimiento**. No hay facturación, renovación automática, correos ni cambios en mobile/TV, y no se requiere una migración nueva.

## Reglas

- La web propone **1 mes** al crear una cuenta. Se pueden asignar de **1 a 120 meses enteros**, una fecha absoluta o acceso sin vencimiento.
- Los clientes existentes que crean cuentas sin meses ni fecha conservan el comportamiento anterior: sin vencimiento.
- Los meses son calendario, en UTC. Se conserva la hora y se ajusta al último día del mes cuando sea necesario: 31 de enero + 1 mes = 28/29 de febrero.
- Una ampliación parte de `max(ahora, vencimiento actual)`. Para cuentas sin vencimiento, asignar meses crea un vencimiento desde ahora.
- Editar una cuenta empieza en **Mantener suscripción actual**. Cambiar nombre, correo o límites no añade meses ni reescribe la fecha.
- Las fechas manuales de la web vencen a las `23:59:59.999Z` de ese día. Las fechas de suscripción se muestran identificadas como UTC.
- Suspender y renovar son operaciones independientes: renovar no reactiva una cuenta suspendida.

## Contrato administrativo

Los endpoints existentes `POST /api/users` y `PATCH /api/users/:id` aceptan `subscriptionMonths` opcional. No se puede enviar a la vez `expiresAt` (incluido `null`). `PATCH` sin ninguno de esos campos no cambia el vencimiento.

```json
{ "subscriptionMonths": 3 }
```

En edición, la web también envía `subscriptionOperationId`, un UUID que identifica una operación y se reutiliza al reintentar la misma solicitud tras perder la respuesta. Los consumidores de API que reintenten ampliaciones deben enviar esta clave; se mantiene opcional por compatibilidad.

```json
{
  "subscriptionMonths": 2,
  "subscriptionOperationId": "49f6b671-227b-4c12-bd5a-eddf297d427f"
}
```

El servidor bloquea la fila de la cuenta antes de leer y sumar, y registra la operación usando ese UUID como `ActivityLog.id`, en la misma transacción. Repetir la clave para el mismo administrador/cuenta no vuelve a aplicar la actualización y devuelve el estado actual. Una clave usada para otra cuenta/administrador produce `SUBSCRIPTION_OPERATION_CONFLICT`. Una operación distinta requiere otro UUID. El registro de auditoría se conserva para mantener la deduplicación.

Se mantienen los permisos existentes: `ADMIN` administra cuentas `USER`; `ROOT` puede administrar `ADMIN` y `USER`.

## Consulta y aviso al usuario

`GET /api/account/subscription` devuelve la cuenta autenticada, sin aceptar un identificador de otro usuario. Dentro del envoltorio HTTP habitual, `data` contiene:

```json
{
  "expiresAt": "2030-01-06T12:00:00.000Z",
  "serverNow": "2030-01-01T12:00:00.000Z",
  "daysRemaining": 5,
  "status": "active"
}
```

- `status`: `active`, `expired` o `unlimited`.
- `daysRemaining`: `max(0, ceil((expiresAt - serverNow) / 86400000))`; `null` si no hay vencimiento.
- La web usa la hora del servidor para el saldo, no el reloj local. Con menos de 24 horas se indica **menos de un día**.
- Mi cuenta muestra el saldo y la fecha. Hay aviso cuando quedan 7 días o menos; las cuentas sin vencimiento no reciben avisos.
- La consulta se actualiza al recuperar foco y como máximo cada minuto mientras está activa; cerca del vencimiento se adelanta la siguiente consulta.
- El listado y el formulario del admin muestran el estado y la fecha actuales.

## Seguridad al vencer

La excepción de vencimiento se limita a consultar la suscripción y cerrar la propia sesión. Sigue exigiendo credenciales válidas, sesión no vencida/revocada, dispositivo activo y cuenta no suspendida ni eliminada. La consulta de suscripción no admite cambios pendientes de contraseña.

El refresh permite restaurar esas credenciales para mostrar el estado, sin alargar la sesión y sin habilitar catálogo/reproducción: las rutas normales siguen comprobando `activeAccount`/`activeSession`. Una sesión revocada o vencida requiere iniciar sesión.

La web sustituye el contenido por una pantalla de vencimiento, con opciones para comprobar una renovación y cerrar sesión. Un inicio de sesión con suscripción vencida informa `SUBSCRIPTION_EXPIRED` solo después de verificar la contraseña; nunca crea una sesión nueva.

Se mantiene la política previa de reproducción: este cambio no corta una transferencia ya iniciada ni acorta enlaces remotos emitidos anteriormente.

## Verificación

```sh
pnpm --filter server test:subscription
node --test apps/web/tests/*.test.mjs
pnpm --filter server lint
pnpm --filter web lint
pnpm --filter server build
pnpm --filter web build
```

Las pruebas PostgreSQL necesitan `SUBSCRIPTION_TEST_DATABASE_URL` apuntando exclusivamente a una base **desechable y migrada**. Cubren ampliaciones simultáneas, reintentos duplicados, rollback por fallo de auditoría y restauración de sesiones vencidas sin acceso a contenido.

Con Vite iniciado, las pruebas de navegador usan componentes reales y HTTP simulado:

```sh
playwright-cli -s=subscriptions open http://127.0.0.1:5173/ --mobile
playwright-cli -s=subscriptions run-code --filename=apps/web/tests/subscription.playwright.txt
playwright-cli -s=subscriptions run-code --filename=apps/web/tests/user-limits.playwright.txt
playwright-cli -s=subscriptions close
```

Cubren alta, edición sin renovar, ampliación, respuesta perdida/reintento, fechas manuales, acceso ilimitado, cambio de modo tras meses inválidos, avisos, vencimiento y renovación, además de los tres idiomas y tamaños 375/1280 px. Las capturas se guardan en `.playwright-cli/`.
