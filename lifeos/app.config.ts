import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'LifeOS',
  slug: 'lifeos',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'lifeos',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    // Precisa ser único na Apple. Troque por LIFEOS_BUNDLE_ID se este já estiver em uso.
    bundleIdentifier: process.env.LIFEOS_BUNDLE_ID ?? 'app.lifeos.casal',
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false, CFBundleDevelopmentRegion: 'pt-BR' },
  },
  web: { output: 'single' },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-localization',
    'expo-web-browser',
    // Distribuição ad hoc e TestFlight usam o ambiente de produção do push.
    ['expo-notifications', { mode: 'production' }],
    ['expo-image-picker', { photosPermission: 'Para você escolher sua foto de perfil.', cameraPermission: false, microphonePermission: false }],
    ['expo-secure-store', { faceIDPermission: false }],
    ['expo-splash-screen', {
      image: './assets/images/splash.png', imageWidth: 120, backgroundColor: '#F6F2EB', dark: { backgroundColor: '#1B1918' },
    }],
  ],
  // A versão web publicada mora em uma subpasta; scripts/web.mjs informa qual.
  experiments: { typedRoutes: true, ...(process.env.LIFEOS_BASE ? { baseUrl: process.env.LIFEOS_BASE } : {}) },
  // `eas init` informa este número. Sem ele o push do par não funciona; os lembretes do aparelho, sim.
  ...(process.env.EAS_PROJECT_ID ? { extra: { eas: { projectId: process.env.EAS_PROJECT_ID } } } : {}),
};
export default config;
