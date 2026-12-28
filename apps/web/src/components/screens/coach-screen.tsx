"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Screen } from "@/components/shell/screen";
import { IconButton } from "@/components/ui/button";
import { IconChevronLeft, IconSend, IconTrash } from "@/components/ui/icons";
import { ObjectImage } from "@/components/ui/object";
import { ActionSheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { cn } from "@/lib/ui/cn";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const questions = ["¿Cómo vengo este mes?", "¿Qué entreno hoy y por qué?", "¿Estoy comiendo lo que necesito?", "Me estanqué en un ejercicio, ¿qué hago?"];

export function CoachScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data, loaded, refresh } = useTraining();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/ai/coach")
      .then((response) => (response.ok ? response.json() : { messages: [] }))
      .then((body: { messages: Message[] }) => setMessages((current) => (current.length ? current : body.messages)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (messages.length > 0) bottom.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const send = async (question: string) => {
    const clean = question.trim();
    if (!clean || busy) return;
    const before = messages;
    setBusy(true);
    setText("");
    if (box.current) box.current.style.height = "auto";
    setMessages([...before, { role: "user", content: clean }, { role: "assistant", content: "" }]);

    try {
      const response = await fetch("/api/ai/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: clean }) });
      if (!response.ok || !response.body) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error);
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += value;
        setMessages([...before, { role: "user", content: clean }, { role: "assistant", content: answer }]);
      }
      void refresh();
    } catch (error) {
      // Una respuesta cortada no queda como si estuviera completa.
      setMessages(before);
      setText(clean);
      const message = error instanceof Error && !/fetch|network|load failed/i.test(error.message) ? error.message : "";
      toast(message || "Se cortó la respuesta. Probá de nuevo.", "error");
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    const response = await fetch("/api/ai/coach", { method: "DELETE" }).catch(() => null);
    if (response?.ok) setMessages([]);
    else toast("No se pudo borrar. Probá con señal.", "error");
  };

  return (
    <Screen
      title="Coach"
      profile={false}
      glow={messages.length === 0 ? "#1d6a4a" : undefined}
      leading={
        <IconButton label="Volver" onClick={() => router.push("/")}>
          <IconChevronLeft size={20} strokeWidth={2.4} />
        </IconButton>
      }
      actions={
        messages.length > 0 ? (
          <IconButton label="Borrar conversación" disabled={busy} onClick={() => setClearing(true)}>
            <IconTrash size={17} />
          </IconButton>
        ) : undefined
      }
    >
      {messages.length === 0 ? (
        <div className="grid gap-5">
          <div className="grid gap-2">
            <ObjectImage name="mancuernas" className="mx-auto h-[190px] w-full" />
            <p className="big-number mt-2 text-[38px] !leading-[1.05]">Preguntale a tu entrenador</p>
            <p className="text-body text-label-2">Responde con tus entrenos, comidas, sueño y lesiones cargados. No reemplaza a un médico ni a un kinesiólogo.</p>
            {loaded && !data.ai.enabled ? <p className="text-subhead font-semibold">Falta activar la IA con la clave en el servidor.</p> : null}
          </div>
          <div className="grid gap-2">
            {questions.map((question) => (
              <button key={question} type="button" onClick={() => void send(question)} className="pressable min-h-[52px] rounded-[22px] bg-grouped-2 px-4 py-3 text-left text-callout font-[560] tracking-[-0.015em] shadow-card">
                {question}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ol className="grid gap-3" aria-live="polite">
          {messages.map((message, index) => (
            <li key={index} className={cn("flex", message.role === "user" && "justify-end")}>
              <p
                className={cn(
                  "max-w-[86%] whitespace-pre-wrap break-words rounded-[24px] px-4 py-3 text-body",
                  message.role === "user" ? "white-tile rounded-br-[8px]" : "rounded-bl-[8px] bg-grouped-2 shadow-card",
                )}
              >
                {message.content.replace(/\*\*/g, "") || <span className="animate-pulse text-label-2">Mirando tus datos…</span>}
              </p>
            </li>
          ))}
        </ol>
      )}
      <div ref={bottom} className="h-2 scroll-mb-[110px]" />

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send(text);
        }}
        className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-b from-transparent to-bg to-45% pt-8 pb-[max(env(safe-area-inset-bottom),14px)]"
      >
        <div className="mx-auto flex max-w-[680px] items-end gap-2 px-5">
          <textarea
            ref={box}
            rows={1}
            value={text}
            maxLength={3000}
            aria-label="Tu pregunta"
            placeholder="Escribí tu pregunta"
            onChange={(event) => {
              setText(event.target.value);
              event.target.style.height = "auto";
              event.target.style.height = `${Math.min(event.target.scrollHeight, 130)}px`;
            }}
            className="material-thick min-h-[52px] min-w-0 flex-1 resize-none rounded-[26px] px-5 py-[15px] shadow-card text-body text-label outline-none placeholder:text-label-2"
          />
          <button type="submit" aria-label="Enviar" disabled={busy || !text.trim()} className="pressable flex white-button h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full disabled:opacity-40">
            <IconSend size={20} strokeWidth={2.4} />
          </button>
        </div>
      </form>

      <ActionSheet open={clearing} onOpenChange={setClearing} message="Se borra la conversación. Tus entrenos y comidas no se tocan." actions={[{ label: "Borrar conversación", destructive: true, onSelect: () => void clear() }]} />
    </Screen>
  );
}
