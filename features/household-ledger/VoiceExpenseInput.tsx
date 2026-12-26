import React, {useEffect, useRef, useState} from "react";
import {Mic, Square} from "lucide-react";
import {beginLedgerSpeech} from "./speech";
export default function VoiceExpenseInput({text, onText, disabled, onActiveChange}: {
  text: string; onText: (text: string) => void; disabled: boolean; onActiveChange: (active: boolean) => void;
}) {
  const [active,setActive] = useState(false), [error,setError] = useState("");
  const session = useRef<ReturnType<typeof beginLedgerSpeech> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {clearTimeout(timer.current);session.current?.dispose();onActiveChange(false);}, [onActiveChange]);
  const ended = () => {
    clearTimeout(timer.current);
    setActive(false);
    onActiveChange(false);
  };
  const toggle = () => {
    if (active) {
      try {session.current?.stop();ended();} catch {ended();}
      return;
    }
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {setError("目前瀏覽器未開放語音辨識，可使用鍵盤麥克風聽寫、改用支援的 Chrome／Safari，或直接在下方輸入文字。");return;}
    if (!window.isSecureContext) {setError("語音輸入需要 HTTPS 安全連線；可使用鍵盤麥克風聽寫或直接輸入文字。");return;}
    session.current?.dispose();
    setError("");setActive(true);onActiveChange(true);
    const prefix = text.trim();
    try {
      session.current = beginLedgerSpeech(new Ctor(), {
        onText: value => {
          const next = [prefix,value].filter(Boolean).join("\n");
          onText(next);
          if (next.length > 2000) setError("文字超過2000字，請精簡或分次記帳。");
        },
        onError: setError, onEnd: ended,
      });
      session.current.start();
      timer.current = setTimeout(() => {try {session.current?.stop();} catch {ended();}},60000);
    } catch {session.current?.dispose();ended();setError("無法啟動語音辨識，請重試或輸入文字。");}
  };
  return <section className="hl-voice-input" aria-label="語音花費內容">
    <button className="hl-ghost" disabled={disabled} aria-pressed={active} onClick={toggle}>
      {active ? <Square size={18}/> : <Mic size={18}/>}{active ? "結束語音" : "開始語音輸入"}
    </button>
    {active && <p role="status">正在聆聽…說完可按「結束語音」，每次最多一分鐘。{text ? `目前文字：${text}` : "目前尚未收到文字。"}</p>}
    {error && <p className="hl-error" role="alert">{error}</p>}
    <label>花費內容（可修改或直接輸入）
      <textarea rows={5} maxLength={2000} value={text} disabled={disabled || active} onChange={e => onText(e.target.value)} placeholder="例如：今天午餐120元、咖啡60元。昨天的支出請分開記。"/>
    </label>
    <p className="hl-receipt-info">語音由瀏覽器辨識，可能使用瀏覽器提供者的服務；本站不保存錄音。先確認文字，按「交給 AI 整理」才送出文字產生草稿。AI 會自動建議每個品項的大類與小類，並沿用家人確認過的分類；仍可修改，核對後才入帳。</p>
  </section>;
}
