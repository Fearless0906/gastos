/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#F6F4F0',
          100: '#EBE6DC',
          700: '#3F4A44',
          900: '#1C2420',
        },
        peso: {
          DEFAULT: '#1F6B4A',
          dark: '#7DCAA3',
        },
        gastos: {
          cream: '#F3E4B5',
          gold: '#C4A15A',
        },
      },
    },
  },
  plugins: [],
};
