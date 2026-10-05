import type { DataSource } from "./types";
import { demo } from "./demo";

// One switch: VITE_DATA_MODE=trpc uses the real server; anything else uses the demo library.
// The tRPC adapter is loaded lazily so the demo build never ships it.
const mode = (import.meta.env.VITE_DATA_MODE ?? "demo") as "demo" | "trpc";
let real: DataSource | null = null;
const realReady = mode === "trpc" ? import("./trpc").then((m) => { real = m.trpc; }) : Promise.resolve();

export const db: DataSource = new Proxy({} as DataSource, {
  get(_t, prop: keyof DataSource) {
    if (prop === "mode") return mode;
    if (mode !== "trpc") return demo[prop];
    return async (...args: unknown[]) => { await realReady; return (real![prop] as (...a: unknown[]) => unknown)(...args); };
  },
});
export const isDemo = mode !== "trpc";
export * from "./types";
