import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server/account";
import { setSetting } from "@/lib/server/db";
import { failure } from "@/lib/server/http";
import { addDevice, publicKey, removeDevice, validEndpoint } from "@/lib/server/push";

export const dynamic = "force-dynamic";

const validZone = (zone: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat("es", { timeZone: zone }));
  } catch {
    return false;
  }
};

const deviceSchema = z.object({
  endpoint: z.string().max(1000).refine(validEndpoint),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}=?$/), auth: z.string().regex(/^[\w-]{22}(==)?$/) }),
  zone: z.string().max(60).refine(validZone),
});

export async function GET() {
  try {
    await requireUser();

    return NextResponse.json({ key: publicKey() });
  } catch (error) {
    return failure(error);
  }
}

/** Anota este telefono. Repetirlo actualiza la zona horaria y la cuenta. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    addDevice(user.id, deviceSchema.parse(await request.json()));
    // Apple pide una direccion de contacto real: se usa la de la propia app.
    const origin = request.headers.get("origin");
    if (origin?.startsWith("https://")) setSetting("origin", origin);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await request.json());
    removeDevice(user.id, endpoint);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
