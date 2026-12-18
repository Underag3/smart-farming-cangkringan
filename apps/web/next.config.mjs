/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.VERCEL ? {} : { output: "standalone" }),
  transpilePackages: ["gsap", "lenis"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
