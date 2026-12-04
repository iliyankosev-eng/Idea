// Minimal Alpaca REST client for the bot. The trading endpoint is FIXED to paper trading.
// Keys come from the environment (GitHub secrets ALPACA_PAPER_KEY_ID / ALPACA_PAPER_SECRET_KEY); they are never printed.
export const PAPER = "https://paper-api.alpaca.markets";
const DATA = "https://data.alpaca.markets";

export class Alpaca {
  constructor(private readonly key: string, private readonly secret: string, private readonly dryRun: boolean, private readonly log: (s: string) => void) {}
  private async req(base: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<any> {
    const r = await fetch(base + path, {
      method: init.method ?? "GET",
      headers: { "APCA-API-KEY-ID": this.key, "APCA-API-SECRET-KEY": this.secret, "content-type": "application/json" },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path}: HTTP ${r.status} ${t.slice(0, 200)}`);
    return t ? JSON.parse(t) : null;
  }
  // ----- market data -----
  /** Bars with pagination. feed "iex" = real time (free plan); "sip" = all exchanges, the free plan only allows end >= 15 minutes ago. */
  async bars(sym: string, timeframe: string, start: string, end: string, feed: "iex" | "sip", adjustment = "raw"): Promise<unknown[]> {
    const out: unknown[] = [];
    let token = "";
    do {
      const j = await this.req(DATA, `/v2/stocks/${sym}/bars?timeframe=${timeframe}&start=${start}&end=${end}&feed=${feed}&adjustment=${adjustment}&limit=10000${token ? `&page_token=${token}` : ""}`);
      out.push(...(j.bars ?? []));
      token = j.next_page_token ?? "";
    } while (token);
    return out;
  }
  /** Latest trade on IEX (real time on the free plan). */
  latestTrade(sym: string) { return this.req(DATA, `/v2/stocks/${sym}/trades/latest?feed=iex`).then((j) => j.trade); }
  news(sym: string, startIso: string) { return this.req(DATA, `/v1beta1/news?symbols=${sym}&start=${startIso}&limit=20&sort=desc`).then((j) => j.news ?? []); }
  // ----- trading (paper) -----
  clock() { return this.req(PAPER, "/v2/clock"); }
  calendar(date: string) { return this.req(PAPER, `/v2/calendar?start=${date}&end=${date}`); }
  account() { return this.req(PAPER, "/v2/account"); }
  /** Asset flags (tradable, shortable, easy_to_borrow ...). Read-only. */
  asset(sym: string) { return this.req(PAPER, `/v2/assets/${sym}`); }
  positions() { return this.req(PAPER, "/v2/positions"); }
  /** Closed orders since `afterIso` (oldest first), legs nested. Read-only. */
  closedOrders(afterIso: string) { return this.req(PAPER, `/v2/orders?status=closed&after=${afterIso}&limit=500&direction=asc&nested=true`); }
  /** One order by our client_order_id (read-only). */
  orderByClientId(id: string) { return this.req(PAPER, `/v2/orders:by_client_order_id?client_order_id=${encodeURIComponent(id)}`); }
  /** Open orders (read-only). */
  openOrders() { return this.req(PAPER, "/v2/orders?status=open&limit=100"); }
  /** Non-trade account activities (dividends, fees, ...) since `afterIso`, newest first, up to 100. Read-only.
   *  Fills are excluded by the API filter: with them in the page, 100 entries ran out before recent dividends. */
  activities(afterIso: string) { return this.req(PAPER, `/v2/account/activities?activity_types=DIV,DIVNRA,DIVCGL,DIVCGS,FEE,INT,CSD,CSW,JNLC,JNLS,MA,SSO,SSP,REORG&after=${afterIso}&direction=desc&page_size=100`); }
  async position(sym: string): Promise<{ qty: string; side: string } | null> {
    try { return await this.req(PAPER, `/v2/positions/${sym}`); } catch (e) { if (String(e).includes("HTTP 404")) return null; throw e; }
  }
  async order(body: Record<string, unknown>) {
    this.log(`ORDER ${this.dryRun ? "(dry run, not sent) " : ""}${JSON.stringify(body)}`);
    return this.dryRun ? null : this.req(PAPER, "/v2/orders", { method: "POST", body });
  }
  async cancelOpenOrders(sym: string) {
    const open = await this.req(PAPER, `/v2/orders?status=open&symbols=${sym}&nested=true`);
    for (const o of open ?? []) {
      if (o.status === "pending_cancel") { this.log(`CANCEL already pending: ${o.id} ${o.side} ${o.type}`); continue; }
      this.log(`CANCEL ${this.dryRun ? "(dry run) " : ""}${o.id} ${o.side} ${o.type}`);
      if (this.dryRun) continue;
      try { await this.req(PAPER, `/v2/orders/${o.id}`, { method: "DELETE" }); }
      catch (e) { // 422 "order pending cancel" / not cancelable, 404 already gone: the cancel is under way or done (2026-11-05)
        if (!/HTTP (404|422)/.test(String(e))) throw e;
        this.log(`CANCEL skipped (${String(e).slice(0, 120)})`);
      }
    }
  }
  async closePosition(sym: string) {
    this.log(`CLOSE ${this.dryRun ? "(dry run) " : ""}${sym}`);
    if (!this.dryRun) await this.req(PAPER, `/v2/positions/${sym}`, { method: "DELETE" });
  }
}
