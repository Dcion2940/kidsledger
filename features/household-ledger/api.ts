import type { ReceiptAnalysis, ReceiptReview } from "./receipts";
import {
  EntryInput,
  FxQuote,
  LedgerEntry,
  CategoryCatalog,
  CategoryOperation,
} from "./types";

export class LedgerApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function createLedgerApi(
  getToken: () => Promise<string>,
  getSignal: () => AbortSignal,
) {
  const request = async (
    path: string,
    method = "GET",
    body?: unknown,
    extraSignal?: AbortSignal,
  ) => {
    const signal = extraSignal
      ? AbortSignal.any([getSignal(), extraSignal])
      : getSignal();
    const token = await getToken();
    signal.throwIfAborted();
    const response = await fetch("/api/household-ledger/" + path, {
      method,
      signal,
      headers: {
        ...(token ? {Authorization: "Bearer " + token} : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if(response.status===423 && typeof window!=="undefined")window.dispatchEvent(new Event("kidsledger-website-locked"));
    if (!response.ok || !data.ok)
      throw new LedgerApiError(
        response.status,
        data.error || "帳本請求失敗，請稍後重試",
      );
    return data;
  };
  return {
    async parseReceipt(
      image: string,
      signal: AbortSignal,
      context = "",
    ): Promise<ReceiptAnalysis> {
      const result = await request("receipts/parse", "POST", { image, context }, signal);
      return {
        draft: result.draft,
        warnings: result.warnings,
        simulated: result.simulated,
        currencyDefaulted: result.currencyDefaulted,
      };
    },
    async parseVoice(text: string, signal: AbortSignal): Promise<ReceiptAnalysis> {
      return request("receipts/parse", "POST", { text }, signal);
    },
    async saveReceipt(
      receipt: ReceiptReview,
      operationKey: string,
      quoteId?: string,
    ): Promise<LedgerEntry[]> {
      return (
        await request("entries", "POST", { receipt, operationKey, quoteId })
      ).entries;
    },
    async categories(): Promise<CategoryCatalog> {
      return (await request("categories")).catalog;
    },
    async changeCategory(
      version: number,
      operation: CategoryOperation,
    ): Promise<CategoryCatalog> {
      return (await request("categories", "PUT", { version, operation }))
        .catalog;
    },
    async load(): Promise<LedgerEntry[]> {
      for (let attempt = 0; attempt < 2; attempt++) {
        let offset: number | null = 0,
          revision: number | undefined,
          changed = false;
        const rows: LedgerEntry[] = [];
        while (offset !== null) {
          const page = await request("entries?offset=" + offset);
          if (revision !== undefined && revision !== page.revision) {
            changed = true;
            break;
          }
          revision = page.revision;
          rows.push(...page.entries);
          offset = page.nextOffset;
          if (offset !== null && offset > 1_000_000)
            throw new Error("帳目資料量超出本次讀取上限，請聯絡管理者");
        }
        if (!changed) return rows;
      }
      throw new Error("家人正在更新帳本，請重新讀取；目前未套用不完整資料");
    },
    async create(
      entries: EntryInput[],
      operationKey: string,
    ): Promise<LedgerEntry[]> {
      return (await request("entries", "POST", { entries, operationKey }))
        .entries;
    },
    async update(
      id: string,
      version: number,
      entry: EntryInput,
    ): Promise<LedgerEntry> {
      return (
        await request("entries/" + encodeURIComponent(id), "PUT", {
          entry,
          version,
        })
      ).entry;
    },
    async remove(entry: LedgerEntry) {
      await request(
        "entries/" + encodeURIComponent(entry.id) + "?version=" + entry.version,
        "DELETE",
      );
    },
    async quote(currency: string, date: string): Promise<FxQuote> {
      return (
        await request(
          "fx?currency=" +
            encodeURIComponent(currency) +
            "&date=" +
            encodeURIComponent(date),
        )
      ).quote;
    },
  };
}
