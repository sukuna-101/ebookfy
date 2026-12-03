// Capacitor configuration for building the Android APK from the compiled Vite `dist/` bundle.
// See ANDROID_BUILD.md for full compilation instructions.
const capacitorConfig = {
  appId: 'com.ebookfy.reader',
  appName: 'Ebookfy',
  webDir: 'dist',
  backgroundColor: '#080607',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default capacitorConfig;
