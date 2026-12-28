/**
 * DNS self-heal shared by lib/auth.js (module load).
 *
 * Node's c-ares default may be a local proxy (127.0.0.1) that is not
 * running — `mongodb+srv://` lookups then fail with `querySrv ECONNREFUSED`
 * while browsers (OS resolver) work fine. On such infrastructure failures we
 * switch to a list of public resolvers and verify with a bounded retry loop
 * (local DNS can flap when a VPN/proxy tool toggles, so a single re-probe is
 * not enough). Healthy machines pass the first probe and pay nothing; hosts
 * where every resolver is down proceed anyway (the driver succeeds once the
 * network recovers, servers stay public). Plain `mongodb://` URIs use the
 * OS resolver and are skipped.
 */
import { setServers } from "node:dns"
import { resolveSrv } from "node:dns/promises"

// 1.1.1.1 leads: some networks drop SRV queries to 8.8.8.8, and c-ares
// aborts a lookup on ECONNREFUSED instead of falling through to the next
// server — so the first entry decides whether the whole list works.
const PUBLIC_DNS = ["1.1.1.1", "8.8.8.8", "8.8.4.4", "9.9.9.9"]
const RETRYABLE = ["ECONNREFUSED", "ETIME", "ETIMEDOUT", "EAI_AGAIN"]
const SWITCHABLE = ["ECONNREFUSED", "ETIME", "ETIMEDOUT"]

export async function ensureSrvResolvable(uri) {
  if (!uri.startsWith("mongodb+srv://")) return
  const host = uri.match(/^\+?mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/)?.[1]
  if (!host) return
  const srvHost = `_mongodb._tcp.${host}`
  let switches = 0

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await resolveSrv(srvHost)
      if (switches > 0) {
        console.warn("DNS: using public resolvers (local resolver was unreachable).")
      }
      return
    } catch (err) {
      if (!err || !RETRYABLE.includes(err.code)) return // real config error
      if (SWITCHABLE.includes(err.code)) {
        // Rotate the list per retry so one blocked resolver (e.g. a network
        // dropping 8.8.8.8 SRV queries) cannot poison every attempt.
        const shift = switches++ % PUBLIC_DNS.length
        setServers([...PUBLIC_DNS.slice(shift), ...PUBLIC_DNS.slice(0, shift)])
      }
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 400 * attempt))
      }
    }
  }
  console.warn("DNS: no resolver reachable yet — will retry implicitly on next lookup.")
}
