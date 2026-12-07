# Probar la app local desde el celular

Para ver las apps que corren en tu compu desde los celulares de tu casa, por Wi-Fi. Sirve para encontrar problemas de diseño y de flujo en celulares de verdad. **No reemplaza la prueba en la versión publicada**: el captcha real, los avisos y el preview del link en WhatsApp solo se ven ahí.

## Una sola vez: preparar Windows

1. **La red tiene que ser privada.** Configuración → Red e Internet → tu conexión (Wi-Fi o Ethernet) → Tipo de perfil de red → **Red privada**.
2. **Abrir los puertos 3000 a 3003 en el firewall.** En una PowerShell **como administrador** (clic derecho → "Ejecutar como administrador"):
   ```powershell
   New-NetFirewallRule -DisplayName "Cancha Ya dev (red local)" -Direction Inbound -Protocol TCP -LocalPort 3000-3003 -Action Allow -Profile Private
   ```
   Solo vale en redes privadas: en un bar o el aeropuerto siguen cerrados. Para sacarla: `Remove-NetFirewallRule -DisplayName "Cancha Ya dev (red local)"`.
3. **Revisar que Windows no esté bloqueando Node.** Si alguna vez apareció el cartel del firewall para Node.js y se tocó "Cancelar", Windows creó reglas que bloquean Node, y le ganan a la regla del paso 2. En la misma PowerShell de administrador:
   ```powershell
   # Lista las reglas que bloquean Node. Si no sale nada, no hay que hacer nada más.
   Get-NetFirewallApplicationFilter -Program "*node.exe" | Get-NetFirewallRule | Where-Object Action -eq Block | Format-Table DisplayName, Profile, Enabled
   # Si salió alguna, desactivarlas (no se borran; con Enable-NetFirewallRule vuelven):
   Get-NetFirewallApplicationFilter -Program "*node.exe" | Get-NetFirewallRule | Where-Object Action -eq Block | Disable-NetFirewallRule
   ```
   Que el comando no muestre nada quiere decir que anduvo.

## Cada vez: levantar todo para el celular

1. **Cortá lo que esté corriendo** (`Ctrl+C` en la terminal de `npm run dev`). Si un puerto queda ocupado, `npm run dev` saltea esa app y sigue la versión vieja, que no sirve para el celular.
2. **Arrancá todo con estas variables** (PowerShell, en la raíz del proyecto). La primera línea busca sola la IP de tu compu en la red de tu casa: no la escribas a mano, porque el router la cambia (un día es `192.168.0.103`, otro `.104`):
   ```powershell
   cd "E:\Fermin\Proyectos\Cancha Ya"
   $ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1).IPv4Address.IPAddress
   "IP: $ip"
   $env:NEXT_PUBLIC_API_URL = "http://${ip}:3001"
   $env:NEXT_PUBLIC_SITE_URL = "http://${ip}:3000"
   $env:CORS_ORIGINS = "http://${ip}:3000,http://${ip}:3002,http://${ip}:3003,http://localhost:3000,http://localhost:3002,http://localhost:3003"
   npm run dev
   ```
   Anotá la IP que muestra: es la que vas a abrir en el celular. Las variables valen solo para esa ventana y no tocan ningún `.env`. Al cerrarla, todo vuelve a como estaba. Tienen que arrancar las 4 apps (api, frontend, dashboard y admin).

   **Por qué hacen falta:** las apps llaman a la API en `localhost:3001`, y en el celular "localhost" es el propio celular. Con estas variables las apps llaman a la IP de la compu, y la API acepta pedidos que vienen de esa IP.
3. **En el celular**, conectado al **mismo Wi-Fi**, sin datos y fuera de la red de invitados:
   - Jugador: `http://<ip>:3000/los-aromos`
   - Panel del club: `http://<ip>:3002`
   - Admin: `http://<ip>:3003` (pide el código de la app del 2FA)

   La primera vez que se abre cada página tarda unos segundos porque se arma en ese momento. Si el celular se rinde, recargá.

## Qué no anda por Wi-Fi local

Por la red local las apps van por `http`, sin el candado, y el navegador del celular apaga algunas cosas que solo existen con `https`:

- **Botones "Copiar"** (admin: link del club, clave y códigos del 2FA): no hacen nada.
- **Formularios de cancha y de turno fijo del panel:** se rompen al abrirse, porque usan `crypto.randomUUID()`. Probalos en la compu.
- **Preview del link en WhatsApp:** no aparece la tarjetita, porque WhatsApp no llega a tu red. El link se abre igual al tocarlo.
- **Instalar como app (PWA):** no se puede.

En la versión publicada, que va con `https`, todo eso anda.

## Si no carga en el celular

1. Si `npm run dev` muestra `fetch failed` o `ConnectTimeoutError` con una IP, es que la IP cambió desde que la cargaste: cortá y volvé a correr el paso 2 entero.
2. Desde la compu, abrí `http://<ip>:3000/los-aromos`. Si no carga ni ahí, el problema es la app, no la red: mirá la salida de `npm run dev`.
3. En el celular abrí `http://192.168.0.1` (el router). Si no carga, el celular está en otra red: datos, red de invitados o un Wi-Fi con "aislamiento de clientes".
4. Si el router carga pero la app no, es el firewall: repetí el paso 3 de "Una sola vez".
5. Si tenés otro antivirus además de Windows Defender (Avast, ESET, Kaspersky…), puede tener su propio firewall: probá pausarlo un minuto.
