/** @type {import('next').NextConfig} */
import withPWAInit from '@ducanh2912/next-pwa';

const withPWA = withPWAInit({
    dest: 'public',
    cacheOnFrontEndNav: true,
    aggressiveFrontEndNavCaching: true,
    reloadOnOnline: true,
    disable: process.env.NODE_ENV === 'development',
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
let supabaseHostname = 'placeholder.supabase.co';
try {
    supabaseHostname = new URL(supabaseUrl).hostname;
} catch (e) {
    console.warn('Invalid NEXT_PUBLIC_SUPABASE_URL, falling back to placeholder');
}

const nextConfig = {
    images: {
        // Set NEXT_IMAGE_UNOPTIMIZED=true on small hosts (Render free: 512 MB)
        // to serve images as-is instead of resizing them in the Node process.
        unoptimized: process.env.NEXT_IMAGE_UNOPTIMIZED === 'true',
        remotePatterns: [{
                protocol: 'https',
                hostname: supabaseHostname,
                port: '',
                pathname: '/storage/v1/object/**',
            },
            {
                protocol: 'https',
                hostname: 'example.com',
                port: '',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'via.placeholder.com',
                port: '',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'placehold.co',
                port: '',
                pathname: '/**',
            },
            {
                // Editorial stock photography on the storefront home (Unsplash licence).
                protocol: 'https',
                hostname: 'images.unsplash.com',
                port: '',
                pathname: '/photo-**',
            },
        ],
    },
    experimental: {
        // PGlite ships a WebAssembly Postgres build; load it from node_modules at
        // runtime instead of bundling it, so its .wasm/.data files resolve.
        serverComponentsExternalPackages: ['@electric-sql/pglite'],
        // Lab studio photos (≤ 2 MB) are sent to a Server Action as FormData.
        serverActions: { bodySizeLimit: '3mb' },
    },
};

export default withPWA(nextConfig);