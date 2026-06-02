import path from 'node:path';

// ESLint resolves its config/plugins relative to the package it runs in, so we
// invoke it from each package's directory with paths made relative to that dir.
const eslintIn = (dir) => (files) => {
  const rel = files.map((f) => path.relative(path.resolve(dir), f)).join(' ');
  return `sh -c 'cd ${dir} && npx eslint --fix --no-error-on-unmatched-pattern ${rel}'`;
};

export default {
  'frontend/src/**/*.{ts,tsx,js,jsx}': [eslintIn('frontend'), 'prettier --write'],
  'backend/src/**/*.ts': [eslintIn('backend'), 'prettier --write'],
  'frontend/src/**/*.css': ['prettier --write'],
  '*.{json,md,yml,yaml}': ['prettier --write'],
};
