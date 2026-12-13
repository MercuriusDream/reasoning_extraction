import { test, expect } from '@playwright/test';

const file = process.env.FOUNDATION_Q4;
const endpoint = 'https://huggingface.co/MercuriusDream/reasoning-extraction-gguf/resolve/6cf33488f2f4b93e2909f7c9fa016c9b679e0d16/foundation005-base-q4_0.gguf?download=true';
test.use({reducedMotion:'reduce'});

test('the interview has a useful fallback without WebGPU', async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
  await page.goto('/playground/');
  await expect(page.locator('.unavailable')).toContainText('WebGPU');
  await expect(page.locator('.ask-submit')).not.toBeVisible();
  await expect(page.locator('#weight-file')).toHaveAttribute('href',endpoint);
  await expect(page.locator('#weight-file')).toBeVisible();
});

test('the interview is private by default and accepts only verified weights', async ({page,baseURL})=>{
  const outside=[];
  page.on('request',r=>{if(new URL(r.url()).origin!==new URL(baseURL).origin) outside.push(r.url());});
  await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:{ requestAdapter:async()=>({}) }}));
  await page.goto('/');
  await page.locator('.ask-link').click();
  await page.getByRole('button',{name:/When has AI helped/}).click();
  const q=page.locator('#question');
  await expect(q).toBeFocused();
  await expect(q).toHaveValue('When has AI helped you learn something?');
  await q.fill('test <|q|>');
  await q.press('Enter');
  await expect(page.locator('.ask-status')).toContainText('reserved');
  await page.locator('input[type=file]').setInputFiles({name:'other.gguf',mimeType:'application/octet-stream',buffer:Buffer.alloc(128)});
  await expect(page.locator('.ask-status')).toContainText('foundation005-base-q4_0.gguf');
  for (const size of [56238432, 56238400]) {
    const failure=await page.evaluate(async bytes=>{
      const {verify}=await import('/interview-model.js');
      try {await verify(new ArrayBuffer(bytes));} catch(e){return e.message;}
    },size);
    expect(failure).toContain('verification failed');
  }
  expect(outside).toEqual([]);
  await q.fill('Example interview question?');
  await page.route(endpoint,route=>route.fulfill({body:'incomplete',headers:{'access-control-allow-origin':'*'}}));
  const sent=page.waitForRequest(endpoint);
  await page.locator('.ask-submit').click();
  const r=await sent;
  expect([r.method(),r.postData(),r.headers().referer]).toEqual(['GET',null,undefined]);
  await expect(page.locator('.ask-status')).toContainText('Incomplete download');
  await expect(q).toHaveValue('Example interview question?');
  expect(outside).toEqual([endpoint]);
  expect(page.url()).toBe(new URL('/playground/',baseURL).href);
});

test('stopping a download leaves the draft intact',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>({})}}));
  await page.goto('/playground/');
  await page.locator('.prompts button').first().click();
  await page.route(endpoint,async route=>{
    await page.locator('.ask-stop').click();
    await route.abort();
  });
  await page.locator('.ask-submit').click();
  await expect(page.locator('.ask-status')).toContainText('Stopped');
  await expect(page.locator('#question')).toHaveValue(/work/);
  await expect(page.locator('.turn')).toHaveCount(0);
  await expect(page.locator('progress')).toBeHidden();
});

for (const [width,height] of [[320,640],[390,844],[667,375],[768,900],[1024,720],[1440,900]]) {
  test(`playground keeps its composer and settings usable at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:{}}));
    await page.goto('/playground/');
    await expect(page.locator('#page-links [aria-current]')).toHaveText('Playground');
    await expect(page.locator('.ask-submit')).toBeInViewport({ratio:1});
    await expect(page.locator('#question')).toBeInViewport({ratio:1});
    expect(await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight])).toEqual([width,height]);
    const settings=page.locator('#settings');
    if(width<=960) {
      await expect(settings).toBeHidden();
      await page.locator('.show-settings').click();
      await expect(page.locator('#settings:modal')).toBeVisible();
    }
    await expect(settings).toBeVisible();
    await expect(page.locator('.welcome p').first()).toContainText('Interview reasoning_extraction');
    await expect(settings.locator('.model-spec strong')).toHaveText('reasoning_extraction');
    await expect(settings.locator('.model-spec')).toContainText('Checkpoint: Foundation-005 · base');
    await expect(page.locator('.model-name')).toContainText('reasoning_extraction');
    await expect(page.locator('.save-weights')).toHaveAttribute('href',endpoint);
    for(const [id,value] of [['temperature','0.2'],['top-k','1'],['limit','16']]) {
      await page.locator('#'+id).fill(value);
      await expect(page.locator(`output[for="${id}"]`)).toHaveText(value);
    }
    await page.locator('.defaults').click();
    await expect(page.locator('#settings output')).toHaveText(['0.7','24','64']);
    if(width<=960) await page.keyboard.press('Escape');
    else await page.locator('.close-settings').click();
    await expect(settings).toBeHidden();
    await expect(page.locator('.show-settings')).toHaveAttribute('aria-expanded','false');
    await page.locator('.prompts button').first().click();
    await expect(page.locator('#question')).toHaveValue(/work/);
    await page.locator('.ask-reset').click();
    await expect(page.locator('#question')).toHaveValue('');
  });
}

test('navigation keeps family chip sizes and collapses into a keyboard menu',async({page})=>{
  await page.setViewportSize({width:1280,height:820});
  await page.goto('/');
  const links=page.locator('#page-links a');
  await expect(links).toHaveText(['Overview','Playground','Paper','Deep dive','System card']);
  for(const link of await links.all()) {
    await expect(link).toHaveCSS('font-size','17px');
    await expect(link).toHaveCSS('font-weight','400');
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await page.setViewportSize({width:390,height:844});
  const toggle=page.locator('.pages-toggle');
  await expect(toggle).toBeVisible();
  await expect(links.first()).toBeHidden();
  await toggle.press('Enter');
  await expect(links.last()).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(links.first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(links.first()).toBeHidden();
  await toggle.click();
  await links.nth(1).click();
  await expect(page).toHaveURL(/\/playground\/$/);
});

// Opt in with a local file. No test in this suite needs to download model weights.
if(file) {
  test('the Q4_0 shader agrees with the Python decoder, including Unicode BPE and KV reuse',async({page})=>{
    test.setTimeout(90000);
    await page.route('**/fixture.gguf',route=>route.fulfill({path:file}));
    await page.goto('/playground/');
    const records=await page.evaluate(async()=>{
      const {verify,unpack,sample}=await import('/interview-model.js');
      const {decoder}=await import('/interview-gpu.js');
      const data=await (await fetch('/fixture.gguf')).arrayBuffer();
      await verify(data);
      const model=unpack(data), device=await (await navigator.gpu.requestAdapter()).requestDevice();
      const step=await decoder(device,model), results=[];
      for(const q of ['When has AI helped you learn something?',"What wouldn't you use AI for?",'What do you hope AI will change about your work?','How does AI feel to you?  Café… 一緒に 🫧']) {
        const input=[1,...model.codec.encode(q),2], output=[];
        let logits;
        for(const [i,id] of input.entries()) logits=await step(id,i,i===input.length-1);
        const first=Math.max(...logits.slice(3));
        for(let i=0;i<8;i++){
          const id=sample(logits,0);
          output.push(id);
          logits=await step(id,input.length+i);
        }
        results.push({input,output,first});
      }
      device.destroy();
      return results;
    });
    expect(records.map(r=>r.input)).toEqual([
      [1,1579,567,309,913,278,1018,398,35,2], [1,781,722,381,278,402,309,305,35,2],
      [1,781,355,278,1605,309,708,494,333,367,375,35,2],
      [1,1517,795,309,723,284,278,35,225,441,7387,5816,3244,225,10245,168,120,245,5162,109,3243,109,105,2]
    ]);
    expect(records.map(r=>r.output)).toEqual([
      [792,913,330,1018,333,275,2216,293],[45,491,381,402,309,305,394,293],
      [45,1605,294,708,428,387,284,1407],[3634,711,309,315,377,765,512,1204]
    ]);
    records.forEach((r,i)=>expect(r.first).toBeCloseTo([11.478327,11.495893,11.27698,12.47774][i],3));
  });

  test('local weights support follow-ups, retry and clearing without outbound requests',async({page,baseURL})=>{
    test.setTimeout(100000);
    const outbound=[];
    page.on('request',r=>{if(new URL(r.url()).origin!==new URL(baseURL).origin) outbound.push(r.url());});
    await page.addInitScript(()=>{Math.random=()=>0;});
    await page.setViewportSize({width:1280,height:860});
    await page.goto('/playground/');
    await page.locator('.prompts').waitFor();
    await page.locator('input[type=file]').setInputFiles(file);
    const ready=page.locator('.ask-again:visible');
    await expect(page.locator('.ask-unload')).toBeVisible({timeout:30000});
    await page.context().setOffline(true);
    await page.locator('#question').fill('🫧'.repeat(100));
    await page.locator('.ask-submit').click();
    await expect(page.locator('.ask-status')).toContainText('shorter');
    await page.locator('[data-question*="work"]').click();
    await page.locator('.ask-submit').click();
    await expect(ready).toBeVisible({timeout:25000});
    await expect(page.locator('.speaker')).toHaveText('Generated by reasoning_extraction');
    await page.locator('#temperature').fill('0');
    await page.locator('#limit').fill('5');
    await ready.click();
    await expect(ready).toBeVisible({timeout:25000});
    await expect(page.locator('.turn')).toHaveCount(1);
    await expect(page.locator('.turn-actions span')).toContainText('5 out · Greedy');
    await page.locator('.defaults').click();
    await page.locator('#question').fill('How has that changed?');
    await page.locator('#question').press('Enter');
    await expect(ready).toBeVisible({timeout:25000});
    await expect(page.locator('.turn')).toHaveCount(2);
    await page.locator('.ask-reset').click();
    await expect(page.locator('.turn')).toHaveCount(0);
    await page.locator('.ask-unload').click();
    await expect(page.locator('.ask-submit')).toHaveText(/Download/);
    expect(outbound).toEqual([]);
    expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
  });
}
