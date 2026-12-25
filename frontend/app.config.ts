import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isDev = process.env.APP_VARIANT === 'development';

  return {
    ...config,
    name: isDev ? 'Japan Words (Dev)' : 'Japan Words',
    slug: config.slug ?? 'japan-words-app',
    scheme: isDev ? 'japanwords-dev' : 'japanwords',
    icon: isDev ? './assets/icon-dev.png' : './assets/icon.png',
    ios: {
      ...config.ios,
      bundleIdentifier: isDev
        ? 'com.onehedgehog.japanwords.dev'
        : 'com.onehedgehog.japanwords',
    },
    android: {
      ...config.android,
      package: isDev ? 'com.onehedgehog.japanwords.dev' : 'com.onehedgehog.japanwords',
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        backgroundColor: isDev ? '#0F3D3E' : '#18223C',
        foregroundImage: isDev
          ? './assets/android-icon-foreground-dev.png'
          : './assets/android-icon-foreground.png',
        backgroundImage: isDev
          ? './assets/android-icon-background-dev.png'
          : './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
    },
  };
};
