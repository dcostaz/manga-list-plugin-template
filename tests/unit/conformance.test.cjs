'use strict';

/**
 * The contract suite (@manga-list/plugin-sdk/testing) against the
 * example tracker, with the fixture source. A clone keeps this file as is: it reads the plugin from the
 * manifest's own entrypoint.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { runConformance } = require('@manga-list/plugin-sdk/testing');
const { locateTracker } = require('../../scripts/build-runtime-plugin-package.cjs');
const { sourceHandler } = require('../fixtures/example-source.cjs');

const tracker = locateTracker();
const descriptor = require(path.join(tracker.dir, `plugin-${tracker.id}.cjs`));
const values = JSON.parse(fs.readFileSync(path.join(tracker.dir, `${tracker.id}-api-settings.values.json`), 'utf8'));

test('the tracker passes the contract suite with 0 failures', async () => {
    const report = await runConformance({
        WrapperClass: descriptor.WrapperClass,
        descriptor,
        manifest: tracker.manifest,
        settings: { ...values.settings, 'retry.backoff.initialDelay': 1, 'retry.backoff.maxDelay': 2, 'retry.maxAttempts': 2, 'api.endpoints.search.throttle': 0, 'api.endpoints.library.throttle': 0, 'rateLimit.perEndpoint.defaultDelay': 0 },
        source: sourceHandler,
        credentials: [{ username: 'alpha-reader', password: 'right' }, { username: 'beta-reader', password: 'right' }],
        expect: { readingListLength: 3 },
    });
    assert.deepEqual(report.failed, []);
    assert.ok(report.passed.includes('sync.list.returns-the-whole-library'));
    assert.ok(report.passed.includes('F11.no-identity-leaks-across-calls'));
    assert.ok(report.passed.includes('A35.allHits-answers-at-least-the-filtered-hits-and-at-most-the-cap'), 'allHits asks the source for more');
    assert.ok(report.passed.includes('A38.every-candidate-resolves-by-lookup'));
    assert.deepEqual(report.skipped, []);
});
