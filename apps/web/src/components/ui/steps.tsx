/** Lista corta de pasos o de puntos. */
export function Steps({ title, items, numbered = false }: { title: string; items: string[]; numbered?: boolean | undefined }) {
  if (items.length === 0) return null;

  return (
    <section className="grid gap-2.5">
      <h2 className="px-1 section-title">{title}</h2>
      <ol className="grid gap-3.5 px-1 text-callout">
        {items.map((item, index) => (
          <li key={item} className="flex gap-3">
            {numbered ? (
              <span className="-mt-0.5 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-fill-2 text-[14px] font-semibold">{index + 1}</span>
            ) : (
              <span className="mx-[9px] mt-[7px] h-2 w-2 shrink-0 rounded-full bg-fill" />
            )}
            {item}
          </li>
        ))}
      </ol>
    </section>
  );
}
