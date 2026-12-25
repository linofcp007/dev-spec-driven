"use strict";

// A Jest reporter of the test review: the results of each file as it ends. Jest writes its own at the end of the run: one that is ended at
// its limit would have none.
module.exports = class {
  onTestResult(_test, r) {
    const line = { name: r.testFilePath, assertionResults: r.testResults.map((t) => ({ ancestorTitles: t.ancestorTitles, title: t.title, status: t.status })) };
    require("fs").appendFileSync(process.env.DEV_SPEC_PROBE_LINES, JSON.stringify(line) + "\n");
  }
};
