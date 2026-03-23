/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      fontFamily: {
        orbitron: ['Orbitron', 'sans-serif'],
        rajdhani: ['Rajdhani', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
        inter: ['Inter', 'system-ui', 'sans-serif'],
        sora: ['Sora', 'Inter', 'system-ui', 'sans-serif'],
        dmm: ['DM Mono', 'JetBrains Mono', 'Consolas', 'monospace']
      },
      colors: {
        // Premium White-Gold palette
        primary: {
          DEFAULT: '#D4AF37',
          light: '#F3E5AB',
          dark: '#AA8C2C'
        },
        secondary: {
          DEFAULT: '#64748B', // slate-500
          light: '#94A3B8',   // slate-400
          dark: '#334155'     // slate-700
        },
        neutral: {
          DEFAULT: '#FFFFFF',
          dark: '#0F172A'
        },
        // Legacy gold palette retained for backward compatibility
        gold: {
          DEFAULT: '#D4AF37',
          bright: '#FFC107',
          dark: '#B8860B',
          amber: '#FFA500'
        }
      },
      screens: {
        // Custom breakpoint for tablets/iPads
        tablet: '768px'
      },
      animation: {
        'spin-slow': 'spin 8s linear infinite',
        'scan': 'scan 2s linear infinite',
        'pulse-fast': 'pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite'
      },
      keyframes: {
        scan: {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '50%': { opacity: '1' },
          '100%': { transform: 'translateY(400%)', opacity: '0' }
        }
      }
    }
  },
  plugins: []
};
