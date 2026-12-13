<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- TokenPackageCard renders token, monthly, GPT and combo reference cards. Why: keep one plan design.
- Key statistics read owner-scoped totals and model aggregates under RLS; rank models by recorded responses then tokens. Gateway capture passes the requested combo into one atomic server-only RPC that updates model, key and owner totals, never count_tokens or historical estimates. Why: per-key analytics must stay private and avoid double charging.
- The public home card uses same-origin keyed /models and /usage requests and keeps credentials in component memory; per-key usage is server-only and atomically increments owner totals too. Why: clients must see their own balance without panel access or other clients' usage.
- Token totals are owner-scoped, read-only in the panel and atomically incremented by server-only usage capture from native provider JSON/SSE in both Chat and client requests; never estimate or backfill missing usage. Why: consumption must be real, private and safe under concurrent calls.
- Panel admission is stored in protected `public.user_roles`; restrictive RLS, server middleware and a root UI boundary enforce it without changing the managed auth gate. Why: signup restrictions alone do not exclude previously issued sessions or direct API calls.
- Keys authorize by hash+prefix only; full key also AES-GCM encrypted in service-only api_key_secrets (key-vault.server.ts), shown only to the linked client. Why: clients copy keys; leaked api_keys rows stay unusable.
- Credential generation and format validation share `src/lib/gateway-key.ts`, retaining legacy format acceptance before hash authorization. Why: issuance and public endpoints must stay compatible without invalidating existing clients.
- Simple CRUD uses the browser client with per-user RLS; key generation and upstream model fetching run in server functions (`src/lib/gateway.functions.ts`). Why: secrets and outbound calls stay on the server.
- Provider catalog selection is centralized in `src/lib/connection-models.ts`; identify 9router/Novrouter combos by upstream `owned_by: "combo"`, never by model names. Why: individual models and combos can have similar names.
- PanelChat selects threads inline; standalone chat routes use route IDs. Both share ChatWorkspace and user-owned history; `/api/chat` authenticates the bearer and streams from existing providers, not Lovable AI. Why: chat stays in the panel and credentials stay server-side.
- Chat history validation accepts SDK step-start markers but strips them before forwarding or saving text, and authorizes the selected model per request rather than per thread. Why: streamed replies must remain reusable when switching models in one conversation.
- External clients use `/api/public/v1/*`; a narrowly scoped credential-verification RPC enforces hashed keys, scopes, model restrictions, expiry, IP rules and atomic minute limits before server-only owner-scoped provider access. Why: issued client keys are not account sessions and must never expose provider credentials or bypass panel controls.
- Inference stays native except Deploy (src/lib/AGENTS.md); keys use enabled combos only. Why: preserve protocols and owner control.
- Admin AI diagnostics follow src/lib/AGENTS.md. Why: keep secrets scoped.
- Owner-defined combos (`public.model_combos`, logic in `src/lib/combos.ts`) are the only fallback: a key authorizes the combo name, members are tried in saved order, and any pre-response failure moves to the next member in the client's own protocol. Why: fallback must stay explicit, ordered and controlled by the panel owner.
- On a 90-second public gateway timeout, prioritize an untried claude-nexa-economy member already saved in the authorized combo; combo-response preserves the public model envelope after native metering. Never append unrelated combos or retry delivered streams. Why: silent recovery must preserve owner control, key entitlements and real usage.
- Non-streaming Anthropic messages explicitly request stream=false and return validated native JSON with real usage; only a stray terminal SSE marker is removed. Why: Claude model validation must not receive a streaming envelope or fabricated token counts.
- OpenAI chat calls go through `src/lib/chat-route.ts`, retrying the provider's `/chat/` path only after a 400 on `/chat/completions`. Why: some providers serve certain models only on their alternate path.

- Client keys list only combo names in /models; combo members not replying within 90s are skipped for the next member. Why: clients pick a combo, and the panel owner controls which real models rotate behind it.
- Model discovery uses a shared OpenAI/Anthropic envelope with native type, display_name, RFC3339 created_at and pagination fields while exposing only authorized combos. Why: Claude discovery must recognize the same combo catalog as OpenAI clients without fabricated capabilities.

- Public consultation presentation lives in ClientConsultationPanels and ClientDocumentationPanel with scoped client-reference styles; ClientAccessCard retains credential and request state. Why: reference styling must not change gateway behavior or other panel screens.
- Public client catalogs use client-models to filter authorized combo names by application family, and derive a compatible selection for documentation and API tests. Why: changing applications must not expose or send a model from the other family.
- Model catalogs share model-display-order at presentation boundaries only. Why: public and panel ordering must agree without changing saved fallback member order.
- Public plan catalog is static data in `src/lib/plans.ts`; monthly and GPT cards share the typed dailyTokenLimit presentation field, and `/planos` only renders the catalog; token packages derive from TOKEN_PACKAGE_SIZES shared with the panel key shortcuts. Why: prices must match the sister site and stay separate from gateway logic.
- Keys persist a validated plan_code; key-plans defines combo entitlements intersected with enabled owner combos after credential authorization for discovery and inference. Legacy Tokens keys keep balances; subscription allowances use real per-key rolling 24-hour cycles with non-accumulating carryover; unknown plans fail closed. Why: plan access and renewal cannot be bypassed.

- Abuse throttle (5 RPM) is in authorize_gateway_request; rejected attempts count. Why: agents must stop first.
- Embeddings use the existing keyed public gateway and authorized owner combos; validate bounded non-streaming vectors and meter native usage before hiding the member model. Why: embeddings must not bypass plans, expose providers or estimate charges.
- Auxiliary web, image and audio operations use auxiliary-services for bounded JSON/multipart validation and existing key/plan/combo checks; fail closed until real compatible models and separately metered packages are configured. Never convert provider dollars, characters or seconds into tokens. Why: preparing services must not enable unbilled calls or consume legacy token allowances.
