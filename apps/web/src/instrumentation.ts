/** Next lo llama una vez al arrancar el servidor. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startReminders } = await import("./lib/server/reminders");
    startReminders();
  }
}
