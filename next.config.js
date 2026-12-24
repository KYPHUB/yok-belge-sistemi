/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Yerel (native) SQLite modülü paketlenmez, doğrudan Node'dan yüklenir
  serverExternalPackages: ['better-sqlite3'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      {
        // OCR dil paketi ve motor dosyaları değişmez; tarayıcı önbelleğinde kalsın
        source: '/ocr/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        stream: false,
        crypto: false,
        buffer: false,
      }
    }
    return config
  },
}

module.exports = nextConfig
