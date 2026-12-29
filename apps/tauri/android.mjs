import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const dir = "apps/tauri/src-tauri/gen/android/app/src/main/";
const manifest = dir + "AndroidManifest.xml";
let xml = readFileSync(manifest, "utf8");
if (!xml.includes("android:screenOrientation"))
  xml = xml.replace(
    "<activity",
    '<activity android:screenOrientation="sensorLandscape"',
  );
writeFileSync(manifest, xml);
const main =
  dir +
  readdirSync(dir, { recursive: true }).find((f) =>
    f.endsWith("MainActivity.kt"),
  );
let source = readFileSync(main, "utf8");
if (!source.includes("hideBars"))
  source = source.replace(
    /class MainActivity\s*:\s*TauriActivity\(\)\s*\{/,
    (m) =>
      m +
      `
    private fun hideBars() {
        val controller = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars()
    }
`,
  );
if (!source.includes("hideBars")) throw Error("Unexpected Activity template");
writeFileSync(main, source);
