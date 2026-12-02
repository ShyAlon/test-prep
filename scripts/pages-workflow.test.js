import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
test('Pages upload and maintained deployment action use the same artifact without the failing REST preflight',()=>{
  const upload=workflow.slice(workflow.indexOf('      - name: Upload Pages artifact'),workflow.indexOf('      - name: Deploy to GitHub Pages'));
  const deployment=workflow.slice(workflow.indexOf('      - name: Deploy to GitHub Pages'));
  assert.match(upload,/uses: actions\/upload-pages-artifact@v5/);
  assert.match(upload,/name: github-pages\s+path: dist/);
  assert.match(deployment,/uses: actions\/deploy-pages@v4/);
  assert.match(deployment,/artifact_name: github-pages/);
  assert.match(deployment,/timeout: 600000/);
  assert.doesNotMatch(workflow,/github-script|getArtifact|ARTIFACT_ID/);
  for(const permission of ['pages: write','id-token: write']) assert.ok(workflow.includes(permission));
  assert.ok(workflow.includes('steps.deployment.outputs.page_url'));
  assert.ok(workflow.indexOf('npm test')<workflow.indexOf('npm run build'));
  assert.ok(workflow.indexOf('npm run build')<workflow.indexOf('      - name: Upload Pages artifact'));
});
