/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#3B82F6", // biru utama
        success: "#10B981", // hijau
        warning: "#FBBF24", // kuning
        danger: "#EF4444", // merah
      },
    },
  },
  plugins: [],
};