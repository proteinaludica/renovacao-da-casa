import type { NextConfig } from "next";

// A app é servida em proteinaludica.com/renovacao-da-casa/app (reencaminhada pelo site principal).
const basePath = "/renovacao-da-casa/app";

const nextConfig: NextConfig = {
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  async redirects() {
    return [
      // A raiz de plantas.proteinaludica.com leva à app.
      { source: "/", destination: basePath, permanent: false, basePath: false },
      // A entrada é feita no próprio ecrã da app: links para /entrar vão para o início.
      { source: "/entrar", destination: "/", permanent: false },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
