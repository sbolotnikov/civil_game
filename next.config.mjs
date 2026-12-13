export default {
  async headers() {
    return [
      {
        source: "/offline.js",
        headers: [{ key: "Cache-Control", value: "no-cache, must-revalidate" }],
      },
    ];
  },
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  webpack(config) {
    config.watchOptions = {
      ...config.watchOptions,
      ignored: /node_modules|\.npm/,
    };
    return config;
  },
};
