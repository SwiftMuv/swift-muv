import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Native code can't run here, so these check that each phone app still asks for it.
const code = (file: string) =>
  readFileSync(path.resolve(process.cwd(), file), "utf8").replace(/^\s*\/\/.*$/gm, "");

describe("The phone screen stays on while the app is open", () => {
  it("The Android app keeps the screen on from the moment it opens", () => {
    expect(code("android/app/src/main/java/com/swiftmuv/app/MainActivity.java"))
      .toMatch(/onCreate\([\s\S]*getWindow\(\)\.addFlags\(WindowManager\.LayoutParams\.FLAG_KEEP_SCREEN_ON\)/);
  });

  it("The iPhone app keeps the screen on each time it comes to the front", () => {
    expect(code("ios-legacy/ios/App/App/AppDelegate.swift"))
      .toMatch(/applicationDidBecomeActive[^{]*\{\s*application\.isIdleTimerDisabled = true/);
  });
});
