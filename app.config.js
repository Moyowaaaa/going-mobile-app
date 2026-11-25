/**
 * Dynamic Expo config. app.json remains the static source of truth; this layer
 * injects the Google Maps config plugin only when an API key is available.
 * The same key is exposed to client code as EXPO_PUBLIC_GOOGLE_MAPS_API_KEY so
 * venue search and the web map preview can use the Google APIs.
 */
module.exports = ({ config }) => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!googleMapsApiKey) {
    return config;
  }

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      [
        "react-native-maps",
        {
          androidGoogleMapsApiKey: googleMapsApiKey,
          iosGoogleMapsApiKey: googleMapsApiKey,
        },
      ],
    ],
  };
};
