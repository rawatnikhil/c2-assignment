import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "mongodb",
    "@langchain/core",
    "@langchain/langgraph",
    "@langchain/openai",
    "@modelcontextprotocol/sdk",
  ],
};

export default nextConfig;
