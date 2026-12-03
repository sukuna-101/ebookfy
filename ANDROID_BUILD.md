# Guia de Compilação Android (APK) — Ebookfy

O **Ebookfy** já inclui `capacitor.config.ts` configurado para gerar um aplicativo Android nativo a partir do build web (`dist/`).

## Pré-requisitos

- Node.js 20+
- Android Studio (Android SDK Platform 34+ e JDK 17+)
- Gradle (instalado automaticamente pelo wrapper `./gradlew` do Capacitor)

## Passo a passo para gerar o APK

```bash
# 1. Compilar a aplicação web Ebookfy
npm install
npm run build

# 2. Instalar Capacitor CLI e plataforma Android
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli

# 3. Adicionar o projeto Android e sincronizar o bundle dist/
npx cap add android
npx cap sync android
```

## Permissões Recomendadas (`android/app/src/main/AndroidManifest.xml`)

Para acesso amplo a arquivos locais, pastas e compartilhamento no Android:

```xml
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
```

## Gerar o APK de Debug ou Release

```bash
# Abrir no Android Studio para compilar via interface ou assinar APK/AAB
npx cap open android

# Ou compilar APK de debug diretamente via linha de comando:
cd android
./gradlew assembleDebug
# APK gerado em: android/app/build/outputs/apk/debug/app-debug.apk
```

> Nota: A geração do APK depende do Android SDK/Gradle instalado no computador local; neste ambiente web sandbox não há Android SDK instalado, portanto o APK não foi compilado aqui.
