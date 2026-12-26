# SMS de cumpleaños para Pricila

Esta preparación envía **un SMS el 4 de enero de 2027, alrededor de las 9:17 a. m. de Ciudad de México**, mediante el SMS gratuito diario de Textbelt. El mensaje no contiene URL porque Textbelt exige permiso especial para enlaces. Dice:

> Feliz cumpleanos, Pricila! Sebastian preparo una sorpresa para ti. Abre de nuevo el enlace que te compartio. Que tengas un dia hermoso!

El número de destino nunca debe añadirse a un archivo público. El flujo lo obtiene del secreto `PRICILA_SMS_TO` del repositorio.

## Antes de activar

1. Autorizar que GitHub guarde el número como secreto y que Textbelt reciba el número y el mensaje cuando llegue la fecha.
2. Configurar `PRICILA_SMS_TO` en **Settings > Secrets and variables > Actions** con el número en formato `+52` y diez dígitos.
3. Integrar `.github/workflows/cumpleanos-sms.yml` en la rama predeterminada `main`. Mientras esté en otra rama, el cron no se ejecuta.
4. Probar el botón **Run workflow**. Una ejecución manual solo valida fecha y longitud; nunca envía un SMS.

GitHub puede retrasar o descartar ejecuciones programadas. Textbelt puede agotar su cuota gratuita o rechazar el envío. El estado `success` de Textbelt confirma aceptación, no entrega al teléfono. Revisa la ejecución en la pestaña **Actions** el día del cumpleaños.
