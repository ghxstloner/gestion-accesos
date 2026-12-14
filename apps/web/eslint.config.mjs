import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';

/** @type {import('eslint').Linter.Config[]} */
const eslintConfig = [
  {
    ignores: [
      '**/.next/**',
      '**/node_modules/**',
      '**/next-env.d.ts',
      '**/.agents/**',
      '**/docs/**',
      '**/skills-lock.json',
      '**/postcss.config.js',
      '**/next.config.ts',
      '**/tailwind.config.ts',
      // Playwright tests are Node programs, not React components; mute the
      // react-hooks plugin for them entirely.
      '**/e2e/**',
      '**/playwright.config.ts',
      // BoardUI: código fuente vendorizado tal cual del sistema de diseño
      // (mismo que el administrativo ARA); no se modifica localmente.
      'components/base/**',
      'components/foundations/**',
      'components/application/**',
      'components/workspace/**',
      'utils/**',
      'styles/**',
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      // The shadcn primitives ship a handful of empty-component interfaces
      // (`React.ComponentProps<...>` aliases) that are intentional; mute the
      // rule rather than rewrite the primitives.
      '@typescript-eslint/no-empty-object-type': 'off',
      // `react-compiler` lint surfaces "set-state-in-effect" inside shadcn
      // primitives (carousel select订阅). Disable for primitives only via per-file.
      'react-hooks/incompatible-library': 'off',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
];

export default eslintConfig;
