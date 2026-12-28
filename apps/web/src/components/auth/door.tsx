import Link from "next/link";
import type { ReactNode } from "react";
import { Glow, ObjectImage } from "@/components/ui/object";

/** Pantalla de entrada: un objeto, el titulo y el formulario al alcance del pulgar. */
export function Door({ object, title, text, other, children }: { object: string; title: string; text: string; other: { text: string; link: string; href: string }; children: ReactNode }) {
  return (
    <main className="relative isolate mx-auto flex min-h-dvh max-w-[440px] flex-col justify-end gap-6 px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+20px)]">
      <Glow color="#1b4a96" y={240} />
      <ObjectImage name={object} className="mx-auto min-h-0 w-full max-w-[320px] flex-1 basis-[120px]" />
      <div>
        <h1 className="big-number text-[clamp(38px,11.8vw,46px)]">{title}</h1>
        <p className="mt-3 text-body text-label-2">{text}</p>
      </div>
      {children}
      <p className="text-center text-callout text-label-2">
        {other.text}{" "}
        <Link href={other.href} className="inline-block py-2 font-semibold text-label underline decoration-label-3 underline-offset-4">
          {other.link}
        </Link>
      </p>
    </main>
  );
}
