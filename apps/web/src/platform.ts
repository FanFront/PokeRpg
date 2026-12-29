import { createMusic } from "./music";
import { get, set } from "idb-keyval";
import {
  BaseDirectory,
  writeTextFile,
  readTextFile,
  rename,
  mkdir,
  exists,
} from "@tauri-apps/plugin-fs";
import { impactFeedback } from "@tauri-apps/plugin-haptics";
const native = "__TAURI_INTERNALS__" in window;
const options = { baseDir: BaseDirectory.AppData };
let queue = Promise.resolve();
export function write(slot: number, s: string) {
  const name = "vale" + slot + ".sav";
  const job = queue.then(async () => {
    if (!native) return set(name, s);
    await mkdir("", { ...options, recursive: true });
    await writeTextFile(name + ".tmp", s, options);
    await rename(name + ".tmp", name, {
      oldPathBaseDir: options.baseDir,
      newPathBaseDir: options.baseDir,
    });
  });
  queue = job.catch(() => {});
  return job;
}
export async function read(slot: number): Promise<string | undefined> {
  await queue;
  const name = "vale" + slot + ".sav";
  if (!native) return get(name);
  if (await exists(name, options)) return readTextFile(name, options);
}
export function vibrate() {
  if (native) impactFeedback("medium").catch(() => {});
  else navigator.vibrate?.(30);
}
const music = createMusic();
let interacted = false;
export function play(on: boolean) {
  interacted = true;
  music(on && !document.hidden);
}
export function download(s: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s]));
  a.download = "LumenVale.sav";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function lifecycle(
  save: () => void,
  back: () => void,
  sound: () => boolean,
) {
  if (!native && import.meta.env.PROD && "serviceWorker" in navigator)
    navigator.serviceWorker.register("/sw.js");
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
    music(interacted && sound() && !document.hidden);
  });
  window.addEventListener("pagehide", () => {
    music(false);
    save();
  });
  window.addEventListener("pageshow", () => {
    music(interacted && sound() && !document.hidden);
  });
  // Touchscreen playback can require a pointerup; retry blocked unlocks
  // on later gestures without restarting a running track.
  for (const event of ["pointerup", "keydown"])
    window.addEventListener(event, () => play(sound()));
  history.pushState({}, "");
  window.addEventListener("popstate", () => {
    history.pushState({}, "");
    back();
  });
}
