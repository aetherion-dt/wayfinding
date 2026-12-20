import validator from "gltf-validator";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const bytes = readFileSync("output/wayfinding.glb");
const report = await validator.validateBytes(bytes);
const doc = JSON.parse(
  bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
);
const { numErrors, numWarnings, messages } = report.issues;
console.log({ numErrors, numWarnings, nodes: doc.nodes.length });
if (numErrors || numWarnings) console.log(messages.slice(0, 5));
assert.equal(numErrors, 0);
assert.equal(numWarnings, 0);
assert(doc.nodes.some((n) => n.name === "Wayfinding" && n.extras?.positionXZ));
assert(doc.scenes[0].extras.simulation && doc.scenes[0].extras.tour.length > 1);
assert(!doc.images.some((image) => image.uri));
