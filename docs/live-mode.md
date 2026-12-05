# Live mode

Live mode connects Studio to a running [Auto Ontology](https://github.com/NVIDIA/auto-ontology) deployment.

## Requirements

1. **Reachability.** The Studio server must reach the Auto Ontology _web app_ (the Next.js service, port 3000 by default). The browser only talks to Studio.
2. **`APP_URL`.** Set the upstream web app's `APP_URL` (and any trusted-origins setting) to the URL people use to open Studio, for example `https://ontology.example.com`. Better Auth checks the `Origin` header and builds SSO callback URLs from it; Studio forwards `Origin` unchanged.
3. **One origin.** Serve Studio and nothing else on that origin. Studio proxies `/api/*`, `/.well-known/*`, `/oauth/*` and `/_next/*` to the upstream so sign-in, MCP OAuth consent pages and SSO callbacks keep working.

## Run it

```bash
# from source
bun run build
STUDIO_MODE=live UPSTREAM_URL=http://auto-ontology-web:3000 bun run start

# with Docker, on the upstream's network
docker run -d --name ontology-studio --network auto-ontology_default \
  -p 8080:8080 -e UPSTREAM_URL=http://web:3000 ontology-studio
```

`docker/docker-compose.yml` does the same with Compose. Adjust the service name and network to match your Auto Ontology deployment.

## Behind a reverse proxy or load balancer

- Terminate TLS in front of Studio and set `STUDIO_HSTS=true`.
- Pass `X-Forwarded-Proto` and `X-Forwarded-Host`; Studio forwards them upstream.
- **Disable response buffering** for `/api/chat/*` (Server-Sent Events). Studio already sends `X-Accel-Buffering: no` for nginx. Allow idle connections of at least two minutes.
- Allow request bodies large enough for model imports (YAML files can be several MB).

## Authentication

- **Email and password** and **invitation links** use the upstream's Better Auth.
- **SSO** providers registered in _Administer → Single sign-on_ appear on Studio's sign-in page. Register `https://<studio>/api/auth/sso/callback/<providerId>` as the redirect URI in your identity provider.
- **API tokens** created under _Account → API tokens_ authenticate scripts, agents and MCP clients with the `x-api-key` header. Requests can go to Studio or to the upstream directly.

## Health

`GET /healthz` reports Studio's own health. On start-up Studio checks the upstream's `/api/health` and logs a warning if it can't reach it.
