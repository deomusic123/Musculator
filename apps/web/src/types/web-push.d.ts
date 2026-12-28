/* La libreria no trae tipos. Solo lo que se usa. */
declare module "web-push" {
  export interface PushTarget {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function sendNotification(
    target: PushTarget,
    payload: string,
    options: { vapidDetails: { subject: string; publicKey: string; privateKey: string }; TTL: number; urgency: "normal" | "high"; topic?: string; timeout?: number },
  ): Promise<{ statusCode: number }>;
}
