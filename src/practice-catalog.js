import fixedTests from './fixed-tests.json' with { type: 'json' };
import stageBFixedTests from './stage-b-fixed-tests.json' with { type: 'json' };

export { fixedTests };
export const allFixedTests = [...fixedTests, ...stageBFixedTests];
export const fixedTestsForPhase = phase => phase === 'b' ? stageBFixedTests : fixedTests;
