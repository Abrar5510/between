/**
 * The stable public front door on Cloudflare Workers.
 *
 * The households still run on the host machine. A named Cloudflare Tunnel
 * (between-demo) connects that machine to Cloudflare, and a Workers VPC service
 * binding (DEMO) lets this Worker reach scripts/router.ts on 127.0.0.1:4100
 * through it, privately. Every request passes through unchanged, path and all,
 * so the router still decides which kitchen answers.
 *
 *   npm run host                                   households + router
 *   npx wrangler tunnel run between-demo           the connector, on the same machine
 *   npx wrangler deploy --config worker/wrangler.jsonc
 */
interface Env {
  DEMO: { fetch: (request: Request) => Promise<Response> }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    try {
      // Manual redirects: the router's 302 to /ahmad/sim/ must reach the browser.
      return await env.DEMO.fetch(new Request(`http://127.0.0.1:4100${url.pathname}${url.search}`, request))
    } catch {
      return new Response('The demo machine is not answering right now. Please try again in a minute.\n', {
        status: 502,
        headers: { 'content-type': 'text/plain' },
      })
    }
  },
}
