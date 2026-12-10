import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const assets = {
  'opencv.js': 'e9aa95159522347410aba2321a72b19a71764de737b29030a341439ab60ea724',
  'pdfjs/pdf.min.mjs': '27fc2a057a00f92a4334ad06e17dbd7259912954e9fb7f76400bcca5fd190a9c',
  'pdfjs/pdf.worker.min.mjs': '1baa1844c89c80a5b2797c916e75ab29254be46d8e9cb53cb6364d7aad84be36',
  'pdfjs/LICENSE': '0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594',
  'OpenCV-LICENSE.txt': 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
};
for (const [name, expected] of Object.entries(assets)) {
  const bytes = await readFile(new URL('../vendor/' + name, import.meta.url));
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== expected) throw new Error(name + ' failed SHA-256 verification');
  console.log(name, digest);
}
