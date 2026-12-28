import { platesPerSide } from "@/lib/ui/objects";
import { cn } from "@/lib/ui/cn";

/* eslint-disable @next/next/no-img-element -- ya vienen en webp al tamaño justo */

/** Objeto grande de una cabecera. */
export function ObjectImage({ name, className }: { name: string; className?: string | undefined }) {
  return <img src={`/gear/${name}.webp`} alt="" draggable={false} className={cn("object-contain drop-shadow-[0_16px_14px_rgba(0,0,0,0.6)] select-none", className)} />;
}

/** Miniatura del objeto para filas de lista. */
export function Thumb({ name, size = 52 }: { name: string; size?: number | undefined }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[16px] bg-[linear-gradient(160deg,#ffffff38,#ffffff14)] shadow-[inset_0_1px_0_#ffffff24]" style={{ width: size, height: size }}>
      <img src={`/gear/${name}-t.webp`} alt="" loading="lazy" draggable={false} className="object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.5)]" style={{ maxWidth: size * 0.88, maxHeight: size * 0.84 }} />
    </span>
  );
}

/** Luz de color detras del objeto principal. */
export function Glow({ color, y = 300, opacity = 0.6 }: { color: string; y?: number | undefined; opacity?: number | undefined }) {
  return <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 transition-[background] duration-500" style={{ height: y + 330, opacity, background: `radial-gradient(330px 300px at 58% ${y}px, ${color} 0, transparent 100%)` }} />;
}

/** Radio no: espesor de cada disco, en la misma escala en que se dibujaron. */
const thickness: Record<number, number> = { 25: 0.62, 20: 0.56, 15: 0.48, 10: 0.36, 5: 0.3, 2.5: 0.21, 1.25: 0.16 };
const file = (plate: number) => `disco-${String(plate).replace(".", "_")}`;

/** La punta de la barra con los discos exactos, del mas grande al mas chico. */
export function PlateStack({ kg, className }: { kg: number; className?: string | undefined }) {
  const { plates } = platesPerSide(kg);
  const total = plates.reduce((sum, plate) => sum + thickness[plate]! + 0.02, 0);
  const place = (at: number) => {
    // Cada unidad sobre el eje se mueve lo mismo en pantalla: se dibujaron sin perspectiva.
    const shift = at - total / 2 - 0.35;
    return { left: `${4 + shift * 0.6157 * 16.4}%`, top: `${4 + shift * 0.1638 * 16.4}%` };
  };
  let at = 0;

  return (
    <div aria-hidden className={cn("relative aspect-square drop-shadow-[0_16px_14px_rgba(0,0,0,0.55)]", className)}>
      <img src="/gear/disco-eje.webp" alt="" className="absolute w-[92%] max-w-none" style={place(0)} />
      {plates.map((plate, index) => {
        const center = at + thickness[plate]! / 2;
        at += thickness[plate]! + 0.02;
        return <img key={`${plate}-${index}`} src={`/gear/${file(plate)}.webp`} alt="" className="absolute w-[92%] max-w-none" style={place(center)} />;
      })}
      <img src="/gear/disco-punta.webp" alt="" className="absolute w-[92%] max-w-none" style={place(total)} />
    </div>
  );
}

export const plateColor: Record<number, string> = { 25: "#d9352c", 20: "#2f6fd6", 15: "#eeb03c", 10: "#23995a", 5: "#f1f3f5", 2.5: "#d9352c", 1.25: "#8f98a2" };

/** Titulo enorme que se achica solo si el texto es largo. */
export function bigTitle(text: string) {
  return text.length <= 8 ? "text-[76px]" : text.length <= 13 ? "text-[50px]" : text.length <= 22 ? "text-[38px]" : "text-[31px]";
}
