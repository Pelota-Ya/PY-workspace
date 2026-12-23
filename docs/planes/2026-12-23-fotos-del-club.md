# Logo, banner y fotos del club

Tarjeta de Trello #235. Alcance de esta etapa: **API y panel del club**. La galería que se abre al tocar el banner en la web del jugador es otra tarjeta.

## Objetivo

Que el dueño del club cargue desde el celular el logo, un banner y hasta 8 fotos del complejo, para que su link se vea como un club de verdad y no como una planilla.

## Criterios de aceptación

1. En "Tu club" del panel, el dueño ve la sección **Fotos del club** con el logo, el banner y las fotos extra, y puede subir, cambiar y borrar cada una desde el celular (375 px).
2. Una foto de celular de 5 MB queda guardada en WebP de unos cientos de KB, sin datos EXIF (sin GPS) y con la orientación corregida.
3. Se aceptan JPEG, PNG y WebP de hasta 10 MB. Otra cosa (un PDF renombrado a .jpg, un archivo de 15 MB) da un error en voseo y no guarda nada.
4. No se pueden cargar más de 8 fotos extra: la novena da `PHOTO_LIMIT` y el panel esconde el botón al llegar a 8.
5. Las fotos extra se pueden reordenar (subir / bajar) y el orden se mantiene al recargar.
6. Un encargado (staff) ve las fotos pero no tiene botones para cambiarlas, y la API le responde 403 si lo intenta.
7. Un dueño de otro club no puede tocar las fotos de este (404, como el resto del panel).
8. Al cambiar o borrar una imagen, el archivo viejo se borra del almacenamiento.
9. `GET /public/clubs/:slug` devuelve `logoUrl`, `bannerUrl` y `photos` (campos nuevos, null o vacío si no hay), para que la tarjeta del front los use.
10. Pasar de Supabase a S3 de AWS es cambiar variables de entorno, sin tocar código.

## Fuera de alcance

- Galería y visualización en la web del jugador (otra tarjeta). Acá solo se agregan los campos a la respuesta pública.
- Recortar la imagen en el panel. Se guarda entera (achicada) y el front decide cómo la recorta (`object-cover`).
- Fotos por cancha, textos o epígrafes por foto.
- Imagen Open Graph del link de WhatsApp (pendiente aparte en `pendientes/frontend.md`).
- Cargar fotos desde pelota-ya-admin.

## Supuestos tomados

- **Almacenamiento:** Supabase Storage mientras dure el desarrollo, usado por su **API compatible con S3** (`@aws-sdk/client-s3`). Al pasar a AWS se cambian `STORAGE_ENDPOINT`, `STORAGE_REGION`, las claves y `STORAGE_PUBLIC_URL`. Decisión del usuario (2026-12-23).
- **Local:** SeaweedFS en el `docker-compose.yml` de la API (habla S3; MinIO dejó de publicar su imagen en Docker Hub), con lectura pública del bucket `club-images`, que se crea solo con la primera subida. Así nadie necesita claves de Supabase para desarrollar y no se mezclan archivos de prueba con los de verdad.
- **Subida a través de la API**, que procesa con `sharp`: logo hasta 512×512, banner hasta 1920 de ancho, fotos hasta 1600 de lado mayor; WebP calidad ~80, `rotate()` según EXIF y sin metadatos. Decisión del usuario.
- **Solo el dueño** modifica (`@ClubRoles('owner')`); cualquier miembro las ve. Decisión del usuario.
- **Tope: 8 fotos extra.** Decisión del usuario.
- En la base se guarda la **clave** del archivo (`clubs/<clubId>/<uuid>.webp`), no la URL. La URL se arma con `STORAGE_PUBLIC_URL`, así un cambio de proveedor o un CDN no requiere migrar datos. Cada subida usa un nombre nuevo, así que se puede cachear para siempre (`Cache-Control: public, max-age=31536000, immutable`).
- El bucket es **público de lectura** (son fotos para mostrar); solo la API escribe.

## Cambios por repo

### pelota-ya-api

**Dependencias:** `sharp`, `@aws-sdk/client-s3`. Multer ya viene con `@nestjs/platform-express` (`FileInterceptor`, solo `memoryStorage` con `limits.fileSize` de 10 MB y `files: 1`). Verificar que `sharp` ande en `node:24-alpine` (trae binarios para musl).

**Config** (validación de env existente): `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, `STORAGE_PUBLIC_URL`. Obligatorias en producción; en local apuntan a MinIO. Documentarlas en `.env.example` y `docs/deploy.md`.

**Módulo `storage/`:**
- `storage.service.ts`: `put(key, buffer, contentType)`, `remove(key)`, `publicUrl(key)`. Única pieza que conoce S3.
- `image-processor.ts`: `process(buffer, kind: 'logo' | 'banner' | 'photo')` → `{ buffer, width, height }`. Falla con `INVALID_IMAGE` si `sharp` no la reconoce o no es JPEG/PNG/WebP (se mira el contenido, no el nombre ni el `mimetype`).

**Entidades y migración** (cambiado al implementar: una sola tabla para los tres tipos):
- `club_images`: `id`, `club_id` (FK con `ON DELETE CASCADE`), `kind` (`logo` | `banner` | `photo`), `storage_key` (única), `width`, `height`, `position`. Índices únicos parciales: un solo logo y un solo banner por club.

**Endpoints** (en un controlador nuevo `panel-club-images.controller.ts`, bajo `ClubAccessGuard`):

| Método y ruta | Quién | Entra | Sale |
|---|---|---|---|
| `GET /clubs/:clubId/images` | miembro | — | `ClubImagesView` |
| `PUT /clubs/:clubId/images/logo` | dueño | multipart `file` | `ClubImagesView` |
| `DELETE /clubs/:clubId/images/logo` | dueño | — | `ClubImagesView` |
| `PUT /clubs/:clubId/images/banner` | dueño | multipart `file` | `ClubImagesView` |
| `DELETE /clubs/:clubId/images/banner` | dueño | — | `ClubImagesView` |
| `POST /clubs/:clubId/images/photos` | dueño | multipart `file` | `ClubImagesView` |
| `DELETE /clubs/:clubId/images/photos/:photoId` | dueño | — | `ClubImagesView` |
| `PUT /clubs/:clubId/images/photos/order` | dueño | `{ ids: uuid[] }` (todas, sin repetir) | `ClubImagesView` |

`ClubImagesView = { logo: Img | null, banner: Img | null, photos: (Img & { id })[] }`, con `Img = { url, width, height }`. Errores: `INVALID_IMAGE`, `IMAGE_TOO_LARGE` (413 de multer traducido), `PHOTO_LIMIT`, `PHOTO_ORDER_MISMATCH`.

Orden de las operaciones: procesar → subir el archivo nuevo → guardar en la base → borrar el viejo. Si falla la base, se borra el nuevo; si falla el borrado del viejo, se loguea y se sigue (queda un huérfano, no se rompe nada). El tope de 8 se chequea con `pessimistic_write` sobre el club para que dos subidas simultáneas no lleguen a 9.

`GET /public/clubs/:slug`: suma `logoUrl`, `bannerUrl`, `photos: { url, width, height }[]` (cambio aditivo).

**Tests:** `image-processor.spec.ts` (achica, saca EXIF, rechaza un archivo que no es imagen), `club-images.service.spec.ts` con el storage simulado (reemplazar borra el viejo, tope de 8, reordenar con ids faltantes o de otro club da error, falla de la base no deja archivo nuevo), y test HTTP de permisos (staff 403, otro club 404).

### pelota-ya-dashboard

- `lib/services/club-images.service.ts` sobre el `api-client` (ver si hoy soporta `FormData`; si no, agregarlo ahí y no con un `fetch` suelto).
- `components/club/club-images-section.tsx`: banner arriba con el logo encima (como se va a ver), y la grilla de fotos extra con "Agregar foto", "Subir / bajar" y "Borrar". Con `role !== 'owner'` solo muestra.
- `components/club/image-picker.tsx`: `<input type="file" accept="image/jpeg,image/png,image/webp">` escondido detrás de un botón de 44 px, con estado "Subiendo…", y chequeo de tamaño en el navegador antes de mandar (mismo mensaje que la API).
- Borrar pide confirmación con la `Sheet` existente.
- En `app/[clubId]/club/page.tsx`, la sección va después de la tarjeta del link.
- `next.config`: permitir el dominio de `STORAGE_PUBLIC_URL` si se usa `next/image` (o usar `<img>` con `loading="lazy"`; las imágenes ya vienen achicadas).

### pelota-ya-frontend

Nada en esta etapa. Si sus tipos del perfil público son estrictos, sumar los campos opcionales para que siga compilando.

## Orden de ejecución

1. **Storage local y config.** MinIO en `docker-compose.yml` con el bucket público, variables en `.env.example` y en la validación de config, `StorageService` con test de `publicUrl`. Verifica: `npm run typecheck` y `npm test`.
2. **Procesado de imágenes.** `image-processor.ts` + `image-processor.spec.ts` con fixtures chicas (un JPEG con EXIF, un PNG, un texto con extensión .jpg).
3. **Migración y entidades.** `logo_key`, `banner_key` y `club_photos` (skill `/migracion-typeorm`). Verifica: migración sube y baja limpia.
4. **Servicio de imágenes del club.** `club-images.service.ts` con su spec (reemplazo, borrado, tope, orden, rollback).
5. **Controlador y permisos.** `panel-club-images.controller.ts`, multer con límite, traducción del 413, test HTTP de staff/otro club. Probar a mano contra MinIO con `curl`.
6. **Perfil público.** Campos nuevos en `GET /public/clubs/:slug` + test; tipos opcionales en el frontend si hace falta (skill `/contrato-api`).
7. **Dashboard: service y sección de solo lectura** (logo, banner, grilla).
8. **Dashboard: subir, cambiar, borrar y reordenar**, con los estados de carga y error.
9. **Docker y deploy.** Build de la imagen con `sharp`, variables en `docs/deploy.md` (bucket de Supabase y claves S3 de *Project Settings → Storage*).
10. **Revisión:** `code-reviewer`, `security-reviewer` (subida de archivos) y `ui-tester` en "Tu club" a 375 px.

## Riesgos y preguntas abiertas

- **Memoria en Render gratis (512 MB):** `sharp` con una foto de 10 MB usa bastante. Se limita la concurrencia de `sharp` a 1 y `limitInputPixels` para que una imagen gigante no tumbe la API.
- **Plan gratis de Supabase:** 1 GB de storage. Con 8 fotos de ~250 KB más logo y banner, son ~2,5 MB por club: sobra.
- **HEIC del iPhone:** Safari lo convierte a JPEG al elegir desde un `<input>`, así que no se acepta HEIC en la API. Si un club lo reporta, se revisa.
- **Archivos huérfanos** si falla un borrado: quedan pocos y no molestan. Si crecen, un job de limpieza más adelante.
