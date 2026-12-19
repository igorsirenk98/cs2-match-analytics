# NEXUS / CS2 Match Analytics

MVP для анализа матчей CS2, прогнозов и отслеживания точности. Приложение использует Next.js App Router, TypeScript, Tailwind CSS и готовую схему Supabase/PostgreSQL.

## Локальный запуск

```bash
npm install
npm run dev
```

Без переменных Supabase приложение автоматически работает на встроенном мок-сиде. Для PostgreSQL скопируйте `.env.example` в `.env.local`, задайте `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` и `SYNC_SECRET`, примените `supabase/migrations/20260101000000_init.sql`, затем запустите `npm run seed`.

`POST /api/sync` принимает только `Authorization: Bearer ${SYNC_SECRET}`. Команды и матчи синхронизируются строгим UPSERT по `external_id`; vendor-specific CS2 интеграция изолирована в `lib/cs2-adapter.ts`. GitHub Actions запускает endpoint в 08:15 и 20:15 UTC.




