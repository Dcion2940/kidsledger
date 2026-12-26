/** Isolated adapter: no Calendar state, automatic retries, or audio storage. */
export interface LedgerSpeechEngine {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((event: any) => void) | null;
  onerror: ((event: {error: string}) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
export function beginLedgerSpeech(
  engine: LedgerSpeechEngine,
  callbacks: {onText: (text: string) => void; onError: (message: string) => void; onEnd: () => void},
) {
  let alive = true, received = false, failed = false, ended = false;
  engine.lang = "zh-TW";
  engine.continuous = false;
  engine.interimResults = true;
  engine.maxAlternatives = 1;
  engine.onresult = event => {
    if (!alive || ended) return;
    const transcripts: string[] = [];
    Array.from(event.results || []).forEach((result: any) => {
      const transcript = String(result?.[0]?.transcript || '').trim();
      if (transcript) transcripts.push(transcript);
    });
    const text = transcripts.join("");
    if (text) {
      received = true;
      callbacks.onText(text);
    }
  };
  engine.onerror = event => {
    if (!alive || ended) return;
    ended = true;
    failed = true;
    const errors: Record<string,string> = {
      "not-allowed": "麥克風權限未允許。可使用鍵盤麥克風聽寫或直接輸入文字，不必變更權限也能繼續。",
      "service-not-allowed": "Safari 或瀏覽器未開放語音辨識。可使用鍵盤麥克風聽寫、改用 Chrome／支援的 Safari 或直接輸入文字。",
      "audio-capture": "找不到可用麥克風，請確認裝置或改用文字。",
      "network": "語音辨識連線失敗，已輸入的文字會保留。",
      "no-speech": "沒有聽到語音，請再試一次或輸入文字。",
      "aborted": "語音輸入已中止，已輸入的文字會保留。",
    };
    callbacks.onError(errors[event.error] || "語音辨識失敗，請再試一次或輸入文字。");
    callbacks.onEnd();
  };
  engine.onend = () => {
    if (!alive || ended) return;
    ended = true;
    if (!received && !failed) callbacks.onError("這次沒有收到語音，請再說一次或輸入文字。");
    callbacks.onEnd();
  };
  // Install listeners before start; the caller can dispose even after a synchronous start failure.
  return {
    start: () => engine.start(),
    stop: () => { if (alive) engine.stop(); },
    dispose: () => { alive = false; engine.onresult = null; engine.onerror = null; engine.onend = null; try {engine.abort();} catch { /* Already ended. */ } },
  };
}
