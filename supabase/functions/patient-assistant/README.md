# Patient assistant deployment

1. Apply `Website/Backend/nexmeda-rbac-hardening-migration.sql` after the workflow migration, then apply `Website/Backend/nexmeda-patient-consultation-migration.sql` to the Supabase project. The latter creates the consultation RPCs and refreshes the PostgREST schema cache.
2. Deploy the Edge Function with `supabase functions deploy patient-assistant`.
3. In the Supabase Edge Function secrets, configure:
   - `PRIVATE_AI_ENDPOINT`: the clinic-managed HTTPS endpoint.
   - `PRIVATE_AI_API_KEY`: the endpoint credential; keep it in Supabase secrets only.
   - `PRIVATE_AI_ALLOWED_HOSTS`: the exact endpoint hostname, without scheme or path.
4. Configure `APP_ORIGINS` for the deployed web app if its origin differs from the existing defaults.

The configured endpoint must accept a `POST` request with a bearer credential and JSON shaped as:

```json
{
  "instructions": "General patient-education constraints",
  "messages": [
    { "role": "user", "content": "Patient text" },
    { "role": "assistant", "content": "Earlier assistant text" }
  ]
}
```

It must return `{"reply":"..."}`. Only text from the current consultation is sent; the function does not fetch or attach profile identity or stored medical records. Patient-entered text may itself contain sensitive health information, so configure only infrastructure owned and approved by the clinic. The function refuses non-HTTPS endpoints, redirects, and hosts outside the exact allowlist. Do not point this at Gemini or another external model provider.
