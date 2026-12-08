// Preview-only server guard: no legacy API, cron, Calendar or Telegram side effects.
export const onRequest: PagesFunction<{ HOUSEHOLD_STAGING_ONLY?: string }> = (
  context,
) => {
  if (context.env.HOUSEHOLD_STAGING_ONLY !== "1") return context.next();
  const path = new URL(context.request.url).pathname;
  if (
    /^\/api\/household-ledger\/(?:entries(?:\/[-\w]+)?|fx|categories|receipts\/parse)\/?$/.test(
      path,
    ) ||
    path === "/api/verify-app-lock-key"
  )
    return context.next();
  return new Response(
    JSON.stringify({
      ok: false,
      error: "這是家庭帳本隔離測試站，其他功能 API 已停用",
    }),
    {
      status: 403,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
};
