export type CheckHealthOutput = Readonly<{ healthy: true } | { healthy: false; reason: string }>;
