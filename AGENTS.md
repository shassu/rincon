<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Este proyecto

- El alcance y las reglas de negocio están en `PRD.md`. Las funciones se construyen en el orden de ahí.
- Todo en español rioplatense: pantallas, nombres en el código y commits.
- Cada tabla lleva `club_id` y RLS. Cambios de permisos o de precios: agregar el caso en `supabase/tests/permisos.test.ts`.
- Precio, seña y descuentos se calculan en la base, nunca en el navegador.
- El repositorio es público: nada de correos, teléfonos ni claves reales.
