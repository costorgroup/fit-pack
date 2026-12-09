export const PUSH_SENDER = Symbol('PUSH_SENDER');

export type TPushMessage = {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
};

export type TPushResult =
  | { ok: true; ticket: string | null }
  /** `deviceGone`: the provider says the token is no longer valid; the device is disabled. */
  | { ok: false; error: string; deviceGone: boolean };

/** Port for phone notifications (ADR 021). One result per message, in order. */
export interface IPushSender {
  readonly name: string;
  send(messages: TPushMessage[]): Promise<TPushResult[]>;
}

/** Labelled development tokens, accepted only with the development sender. */
export const DEV_TOKEN = /^DevPushToken\[[A-Za-z0-9_-]{8,64}\]$/;
export const EXPO_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,120}\]$/;
