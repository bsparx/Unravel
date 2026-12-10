import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Exercises moved into /body, next to fasting. Old links and
      // bookmarks still land on the same section.
      { source: "/exercises", destination: "/body?tab=exercises", permanent: false },
      // Subscriptions became one type of reminder. Old links still land on
      // the list they meant.
      { source: "/subscriptions", destination: "/reminders", permanent: false },
    ];
  },
};

export default nextConfig;
