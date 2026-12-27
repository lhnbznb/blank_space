const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const cache = path.resolve(__dirname, '..', '.cache');

function cleanup(folder) {
  // Only the unique run directory created by this process is eligible.
  const root = fs.realpathSync(cache);
  const src = fs.realpathSync(folder);
  const name = path.basename(src);
  assert.equal(path.dirname(src), root);
  assert.match(name, /^edge-run-[A-Za-z0-9]{6}$/);
  assert.equal(src, folder);
  const dest = path.join(root, 'retire-' + name);
  assert(!fs.existsSync(dest));
  const inventory = dir => fs.readdirSync(dir, {recursive:true}).sort();
  const expected = inventory(src);
  console.log('Cleanup preview (isolated run only)', src, expected.length, 'entries');
  fs.writeFileSync(path.join(root,'edge-cleanup-preview.txt'),
    [src, ...expected.map(f=>path.join(src,f))].join('\n'));
  fs.renameSync(src, dest);
  assert.equal(fs.realpathSync(dest), dest);
  assert.deepEqual(inventory(dest), expected);
  fs.rmSync(dest,{recursive:true, maxRetries:4, retryDelay:300});
}

module.exports = async function browserSession(test) {
  fs.mkdirSync(cache,{recursive:true});
  const run = fs.mkdtempSync(path.join(fs.realpathSync(cache),'edge-run-'));
  // Playwright uses os.tmpdir() for artifacts. Keep them inside this run without
  // modifying the user's environment or system temp folder.
  const tmpdir = os.tmpdir;
  os.tmpdir=()=>run;
  let context;
  try {
    const {chromium}=require('playwright-core');
    console.log('Launching isolated Edge');
    context=await chromium.launchPersistentContext(path.join(run,'profile'),{
      headless:true,channel:'msedge',timeout:25000,viewport:{width:1280,height:800},
      args:['--enable-gpu','--use-angle=d3d11','--no-first-run','--disable-background-networking'],
      downloadsPath:path.join(run,'downloads'),tracesDir:path.join(run,'traces')
    });
    console.log('Edge ready');
    await test(context.pages()[0] || await context.newPage());
  } finally {
    try {await context?.close();}
    finally {os.tmpdir=tmpdir; cleanup(run);}
  }
};
