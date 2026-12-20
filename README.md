# NEXUS / CS2 Match Analytics

MVP для анализа матчей CS2, прогнозов и отслеживания точности. Приложение использует Next.js App Router, TypeScript, Tailwind CSS и готовую схему Supabase/PostgreSQL.

## Локальный запуск

```bash
npm install
npm run dev
```

Приложение работает только с реальными данными Supabase и Cito API. Скопируйте `.env.example` в `.env.local`, задайте `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CS2_API_KEY`, `CS2_API_BASE_URL` и `SYNC_SECRET`, затем примените миграции Supabase.

`POST /api/sync` принимает только `Authorization: Bearer ${SYNC_SECRET}`. Команды и матчи синхронизируются строгим UPSERT по `external_id`; vendor-specific CS2 интеграция изолирована в `lib/cs2-adapter.ts`. GitHub Actions запускает endpoint в 08:15 и 20:15 UTC.








