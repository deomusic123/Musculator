import { renderAppIcon } from "@/lib/ui/app-icon";

const SIZES = [192, 512] as const;

export const dynamic = "force-static";

export function generateStaticParams() {
  return SIZES.map((size) => ({ size: String(size) }));
}

export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const pixels = Number(size);

  if (!SIZES.includes(pixels as (typeof SIZES)[number])) {
    return new Response("Not found", { status: 404 });
  }

  return renderAppIcon(pixels);
}
