module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/tests'],
    collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/generated/**'],
    coverageThreshold: {global: { lines: 70, statements: 70, functions: 70, branches: 70 }},
}