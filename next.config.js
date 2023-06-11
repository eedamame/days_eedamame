/** @type {import('next').NextConfig} */
// ref: https://zenn.dev/duo3/articles/dbb8115309059e
const dns = require("dns");
dns.setDefaultResultOrder("ipv4first") 

const nextConfig = {
  output: 'export',
  experimental: {
    appDir: true,
  },
}

module.exports = nextConfig
