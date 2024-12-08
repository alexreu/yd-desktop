/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        main: ["Montserrat", "ui-sans-serif", "system-ui"],
      },
    },
  },
  plugins: [],
  // This ensures Tailwind's classes don't conflict with Ant Design
  corePlugins: {
    preflight: false,
  },
};
