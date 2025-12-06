module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src-peggy'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  collectCoverageFrom: [
    'src-peggy/**/*.ts',
    'src-peggy/**/*.js',
    '!src-peggy/generated/**',
    '!src-peggy/**/*.test.ts'
  ],
  coverageDirectory: 'coverage'
};
