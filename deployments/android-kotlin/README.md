# Native Android App Executable (Kotlin)

A standalone Kotlin Android app (`com.notepad.app`) backed by native Android `SQLiteOpenHelper` with a Welcome screen, Markdown/code editor, Pricing Tiers (`Freemium`, `Basic`, `Pro`, `Max`), and Health Metrics dialog.

## Build APK / AAB
Open `deployments/android-kotlin/` in Android Studio or run Gradle (requires Android SDK 35 + JDK 17):
```bash
cd deployments/android-kotlin
gradle assembleDebug
# Or release AAB:
gradle bundleRelease
```

Outputs:
- Debug APK: `app/build/outputs/apk/debug/app-debug.apk`
- Release APK/AAB: `app/build/outputs/apk/release/` / `app/build/outputs/bundle/release/`
