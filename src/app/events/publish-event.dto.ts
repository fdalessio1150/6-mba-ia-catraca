export type PublishEventInput = Readonly<{
  id: string;
  organizerId: string;
  /** The signal of the request: if its deadline ended, the transaction is undone instead of confirmed. */
  signal?: AbortSignal | undefined;
}>;
