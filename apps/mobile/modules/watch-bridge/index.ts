import { requireOptionalNativeModule, type EventSubscription } from "expo";

type WatchEvent = { type: "pending" } | { type: "message"; id: string; payload: string };
interface WatchBridgeNative {
  isSupported(): boolean;
  isPaired(): boolean;
  isWatchAppInstalled(): boolean;
  updateContext(json: string): void;
  takePending(): string[];
  reply(id: string, json: string): void;
  addListener(name: "onWatch", cb: (e: WatchEvent) => void): EventSubscription;
}

/** The iPhone side of the Apple Watch link; null on builds without it (older iOS builds, Android, web). */
export const WatchBridge = requireOptionalNativeModule<WatchBridgeNative>("WatchBridge");
export type { WatchEvent };
