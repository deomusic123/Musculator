/** Achica la foto en el telefono: sube rapido con datos moviles y cuesta menos analizarla. */
export async function photoToBase64(file: File, maxSide = 1400): Promise<{ base64: string; preview: string }> {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const preview = canvas.toDataURL("image/jpeg", 0.85);

    return { base64: preview.slice(preview.indexOf(",") + 1), preview };
  } catch {
    throw new Error("No pude leer esa foto. Probá sacarla de nuevo.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Sin conexión. Probá de nuevo cuando tengas señal.");
  }
  const raw = (await response.json().catch(() => null)) as { error?: string } | null;
  if (response.status === 401 && url !== "/api/login" && url !== "/api/register") window.location.assign("/sign-in");
  if (!response.ok) throw new Error(raw?.error ?? "Algo falló. Probá de nuevo.");

  return raw as T;
}
