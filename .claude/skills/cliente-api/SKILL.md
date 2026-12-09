---
name: cliente-api
description: Patrón único de acceso a pelota-ya-api desde pelota-ya-frontend y pelota-ya-dashboard (api-client, services por dominio, tipos del contrato, manejo de errores con code/message). Usar cada vez que un componente necesita datos de la API o al agregar un endpoint nuevo en un cliente.
---

# Cliente de la API

## Capas
```
lib/api-client.ts            único lugar con fetch: baseURL, credentials, timeout, parseo de errores
lib/types/<dominio>.ts       tipos del contrato (espejo de docs/contrato-api.md de la API)
lib/services/<dominio>.service.ts   funciones tipadas por endpoint
components / hooks           solo llaman services
```
**Nunca** `fetch`/`axios` directo en un componente o página.

## api-client
```ts
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export async function api<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 10_000);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
      ...init, signal: ctrl.signal, credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new ApiError(res.status, body.code ?? 'UNKNOWN', body.message ?? 'Algo salió mal. Probá de nuevo.');
    }
    return res.status === 204 ? (undefined as T) : res.json();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'NETWORK', 'No hay conexión. Revisá tu internet y probá de nuevo.');
  } finally { clearTimeout(t); }
}
```

## Service
```ts
export const availabilityService = {
  getDay: (slug: string, date: string, sport?: string) =>
    api<DayAvailability>(`/public/clubs/${encodeURIComponent(slug)}/availability?${new URLSearchParams({ date, ...(sport && { sport }) })}`, { cache: 'no-store' }),
};
```

## Errores en la UI
- Mostrar `error.message` (ya viene en español y pensado para el usuario).
- Decidir por `error.code`, nunca por el texto: `SLOT_TAKEN` → refrescar grilla y avisar; `NETWORK` → botón reintentar; `401` en dashboard → ir a login.
- No mostrar stack traces ni "Error 500".

## Tipos
- Dinero `number` (pesos enteros). Fechas `string` ISO; convertir solo para mostrar.
- Si la API cambia, actualizar tipos en el mismo PR (skill raíz `contrato-api`).
