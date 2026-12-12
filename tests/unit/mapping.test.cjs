'use strict';

/**
 * An example mapping test: pure functions, source shape in, contract DTO out. A clone replaces these cases with
 * its source's field names, scales and tokens.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { validateResult } = require('@manga-list/plugin-sdk');
const { locateTracker } = require('../../scripts/build-runtime-plugin-package.cjs');

const tracker = locateTracker();
const mapping = require(path.join(tracker.dir, `mapping-${tracker.id}.cjs`));

test('search: the source\'s 0–100 score becomes a 0–1 confidence, and every candidate has its URL', () => {
    const out = mapping.search([{ id: 5, name: 'Five', score: 80 }]);
    assert.deepEqual(validateResult('search', out), []);
    assert.equal(out[0].confidence, 0.8);
    assert.equal(out[0].pluginEntryId, '5');
});

test('getReadingList: the status is the source\'s own token, never a host status', () => {
    const out = mapping.getReadingList([{ seriesId: 2, name: 'Two', state: 'considering' }]);
    assert.deepEqual(validateResult('getReadingList', out, { manifest: tracker.manifest }), []);
    assert.equal(out[0].status, 'considering');
});

test('getReadingList: every entry carries altTitles, null where the list answer has none', () => {
    const out = mapping.getReadingList([{ seriesId: 1, name: 'One', altNames: ['Uno'], state: 'reading' }, { seriesId: 2, name: 'Two', state: 'reading' }]);
    assert.deepEqual(validateResult('getReadingList', out, { manifest: tracker.manifest }), []);
    assert.deepEqual(out.map((/** @type {any} */ e) => e.altTitles), [['Uno'], null]);
});

test('pullProgress: an entry not on the list is all-null, never omitted keys', () => {
    assert.deepEqual(mapping.pullProgress(null, '9'), { pluginEntryId: '9', status: null, chapter: null, rating: null, lastUpdated: null });
});

test('summarizeEntries: the source\'s volatile state, never a link state', () => {
    const out = mapping.summarizeEntries({ status: 'hiatus', latestChapter: 4 });
    assert.deepEqual(out.summary, { label: 'hiatus', status: 'hiatus', latestChapter: 4, lastUpdated: null });
});

test("search: each candidate carries its record without its identity, and the source's display part", () => {
    const { SERIES, THIN } = require('../fixtures/example-source.cjs');
    const out = mapping.search([SERIES, THIN]);
    assert.deepEqual(validateResult('search', out), []);
    assert.equal(out[0].detail.pluginEntryId, undefined, 'the candidate holds the id');
    assert.deepEqual(out[0].detail.display.ratings, [{ source: 'Example', value: 8.1, scale: 10 }]);
    assert.deepEqual(Object.keys(out[1].detail), ['displayTitle', 'display'], 'a thin result holds what it holds, nothing empty');
});

test("the fixture results a host renders as a never-seen plugin's stay what the mapping makes (Decision 25)", () => {
    const { SERIES, THIN } = require('../fixtures/example-source.cjs');
    const saved = require('../fixtures/example-results.json');
    const [full, thin] = mapping.search([SERIES, THIN]);
    const lookup = mapping.lookup(SERIES);
    delete lookup.syncedAt;
    assert.deepEqual({ full, thin, lookup }, { full: saved.full, thin: saved.thin, lookup: saved.lookup });
});

test('lookup: the entry in full with its display part; a cancelled series is cancelled', () => {
    const { CANCELLED } = require('../fixtures/example-source.cjs');
    const out = mapping.lookup(CANCELLED);
    assert.deepEqual(validateResult('lookup', out), []);
    assert.equal(out.seriesStatus, 'cancelled');
});

test('listChapters: a chapter\'s number and pages where the source states them, else left out', () => {
    const out = mapping.listChapters({
        chapters: [{ id: 1, title: 'Chapter 10.5', number: 10.5, lang: 'en', pages: 18 }, { id: 2, title: 'Extra', number: null, lang: 'en' }],
        languages: ['en'],
    });
    assert.deepEqual(validateResult('listChapters', out), []);
    assert.deepEqual([out.chapters[0].chapterNumber, out.chapters[0].pageCount], [10.5, 18]);
    assert.ok(!('chapterNumber' in out.chapters[1]) && !('pageCount' in out.chapters[1]), 'left out, never 0 or null');
});
