import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "mammoth", "exceljs", "tesseract.js"],
  outputFileTracingExcludes: {
    "*": [
      "./knowledge-base/internal/**/*",
      "./scripts/**/*",
      "./tests/**/*"
    ]
  },
  images: {
    unoptimized: true
  }
};

export default nextConfig;
