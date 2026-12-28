import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

interface Msg {
  id: number;
  role: "user" | "assistant";
  content: string;
}

const WELCOME: Msg = {
  id: 0,
  role: "assistant",
  content:
    "Olá! Eu sou a Malu, sua assistente no Finanças Pessoais. Posso ajudar com dúvidas sobre o uso do sistema ou consultar seus dados (saldo, contas a pagar, faturas). Como posso ajudar?",
};

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    setError("");
    const userMsg: Msg = { id: Date.now(), role: "user", content: text };
    const history = messages.map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.post("/assistant/chat", {
        message: text,
        history,
      });
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: "assistant", content: res.data.response },
      ]);
    } catch (err: any) {
      const detail =
        err.response?.data?.detail ||
        "Não foi possível consultar a Malu agora. Tente novamente.";
      setError(detail);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            "Desculpe, ocorreu um erro ao processar sua pergunta. Tente novamente.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function clearHistory() {
    if (!window.confirm("Limpar a conversa?")) return;
    setMessages([WELCOME]);
    setError("");
  }

  return (
    <>
      {/* Botão flutuante: mostra a Malu */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir assistente Malu"
          className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-40 rounded-full w-16 h-16 shadow-lg border-2 border-green-600 bg-white overflow-hidden transition-transform hover:scale-105"
        >
          <img
            src="/malu.png"
            alt="Malu - assistente"
            className="w-full h-full object-cover object-top"
          />
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col md:inset-auto md:bottom-6 md:right-6 md:w-96 md:h-[600px] md:max-h-[80vh] md:rounded-xl md:shadow-2xl md:border md:border-gray-200">
          {/* Header: avatar + nome */}
          <div className="bg-green-600 text-white p-3 md:p-4 flex justify-between items-center md:rounded-t-xl flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white overflow-hidden flex-shrink-0 ring-2 ring-white/40">
                <img
                  src="/malu.png"
                  alt="Malu"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div>
                <h3 className="font-semibold text-sm md:text-base">Malu</h3>
                <p className="text-[11px] md:text-xs opacity-90">
                  Assistente de dúvidas
                </p>
              </div>
            </div>
            <div className="flex gap-1 md:gap-2">
              <button
                onClick={clearHistory}
                className="text-white hover:bg-green-700 rounded p-1.5"
                title="Limpar conversa"
                aria-label="Limpar conversa"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                  />
                </svg>
              </button>
              <button
                onClick={() => setOpen(false)}
                className="text-white hover:bg-green-700 rounded p-1 text-xl leading-none"
                aria-label="Fechar"
              >
                ×
              </button>
            </div>
          </div>

          {/* Mensagens (avatar da Malu ao lado das respostas) */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3 md:p-4 space-y-3 bg-gray-50"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-white overflow-hidden flex-shrink-0 ring-1 ring-gray-200 self-start mt-1">
                    <img
                      src="/malu.png"
                      alt="Malu"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap break-words ${
                    m.role === "user"
                      ? "bg-green-600 text-white"
                      : "bg-white border border-gray-200 text-gray-800"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-2 justify-start">
                <div className="w-8 h-8 rounded-full bg-white overflow-hidden flex-shrink-0 ring-1 ring-gray-200 self-start mt-1">
                  <img
                    src="/malu.png"
                    alt="Malu"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-500">
                  <span className="inline-flex gap-1">
                    <span
                      className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "300ms" }}
                    />
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Erro */}
          {error && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border-t border-red-100">
              {error}
            </div>
          )}

          {/* Input */}
          <div className="p-3 border-t border-gray-200 bg-white md:rounded-b-xl flex-shrink-0">
            <div className="flex gap-2 items-end">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Pergunte algo para a Malu..."
                rows={1}
                disabled={loading}
                maxLength={2000}
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-60 max-h-24"
              />
              <button
                onClick={send}
                disabled={loading || !input.trim()}
                className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg px-3 md:px-4 py-2 font-medium text-sm flex-shrink-0"
              >
                {loading ? "..." : "Enviar"}
              </button>
            </div>
            <p className="text-[10px] text-gray-400 mt-1 text-center">
              Malu · assistente com IA — pode cometer erros. Confira os números
              no sistema.
            </p>
          </div>
        </div>
      )}
    </>
  );
}