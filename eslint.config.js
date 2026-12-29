export default [{
  files: ['src/**/*.js', 'scripts/**/*.mjs', 'tests/**/*.js'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  rules: {
    'no-constant-condition': ['error', { checkLoops: false }],
    'no-dupe-args': 'error',
    'no-dupe-keys': 'error',
    'no-unreachable': 'error',
    'valid-typeof': 'error'
  }
}];
