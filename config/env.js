import Constants from "expo-constants";

const getEnvVars = () => {
  if (__DEV__) {
    // Development environment - you can set these in .env file
    return {
      SENTRY_AUTH_TOKEN:
        process.env.SENTRY_AUTH_TOKEN ||
        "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",
      SENTRY_ORG: process.env.SENTRY_ORG || "wave-buzz-inc",
      SENTRY_PROJECT: process.env.SENTRY_PROJECT || "wave-mobile",
      SENTRY_URL: process.env.SENTRY_URL || "https://sentry.io/",
    };
  } else {
    // Production environment - from EAS build
    return {
      SENTRY_AUTH_TOKEN: Constants.expoConfig?.extra?.SENTRY_AUTH_TOKEN,
      SENTRY_ORG: Constants.expoConfig?.extra?.SENTRY_ORG || "wave-buzz-inc",
      SENTRY_PROJECT:
        Constants.expoConfig?.extra?.SENTRY_PROJECT || "wave-mobile",
      SENTRY_URL:
        Constants.expoConfig?.extra?.SENTRY_URL || "https://sentry.io/",
    };
  }
};

export default getEnvVars;
