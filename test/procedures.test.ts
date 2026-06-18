import assert from 'node:assert/strict';
import test from 'node:test';

import { XMLParser } from 'fast-xml-parser';

/**
 * Mirrors the document the GET /procedures/xml route builds and the format the
 * mobile procedure engine consumes. Guards the client/server XML contract.
 */
const FRAGMENT = `  <procedure id="puncture" icon="alert-circle-outline" title="Tyre Puncture" subtitle="Flat tyre">
    <step order="1" type="text" title="Move to safety">Move off the road.</step>
    <step order="2" type="image" required="true" title="Photograph the tyre">Take a photo.</step>
    <step order="3" type="confirmation" title="Await instructions">Confirm.</step>
  </procedure>`;

function buildDocument(fragments: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<procedures>\n${fragments.join('\n')}\n</procedures>`;
}

test('procedures document parses into typed procedures and steps', () => {
  const xml = buildDocument([FRAGMENT]);
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const parsed = parser.parse(xml);

  const procedures = parsed.procedures.procedure;
  const procedure = Array.isArray(procedures) ? procedures[0] : procedures;

  assert.equal(procedure['@_id'], 'puncture');
  assert.equal(procedure['@_title'], 'Tyre Puncture');

  const steps = procedure.step;
  assert.equal(steps.length, 3);
  assert.equal(steps[1]['@_type'], 'image');
  assert.equal(steps[1]['@_required'], 'true');
});

test('multiple procedures remain addressable by id', () => {
  const second = FRAGMENT.replace(/puncture/g, 'warning-light');
  const xml = buildDocument([FRAGMENT, second]);
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const parsed = parser.parse(xml);

  const ids = parsed.procedures.procedure.map((p: Record<string, string>) => p['@_id']);
  assert.deepEqual(ids, ['puncture', 'warning-light']);
});
