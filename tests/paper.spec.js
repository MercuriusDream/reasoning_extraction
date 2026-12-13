import {test,expect} from '@playwright/test';

for (const width of [320,390,768,1440]) {
  test(`the paper is readable and fully linked without scripts at ${width}px`,async({browser,baseURL})=>{
    const page=await browser.newPage({baseURL,javaScriptEnabled:false,viewport:{width,height:800},colorScheme:width===390?'dark':'light'});
    await page.goto('/paper/');
    await expect(page.locator('h1')).toHaveText('When copying is not answering');
    await expect(page.locator('.editions [aria-current]')).toHaveText('Paper');
    await expect(page.locator('.study-plot')).toHaveCount(12);
    await expect(page.locator('.book section')).toHaveCount(20);
    await expect(page.locator('.refs li')).toHaveCount(16);
    await expect(page.locator('.adjust6')).toBeHidden();
    await page.locator('.contents summary').click();
    await page.locator('.contents a[href="#compression"]').click();
    await expect(page.locator('#compression h2')).toBeInViewport();
    await page.locator('#downloads summary').click();
    await expect(page.locator('#downloads a[href$=".gguf"]')).toHaveCount(25);
    await expect(page.locator('#downloads a[href$=".safetensors"]')).toHaveCount(5);
    const report=await page.evaluate(async()=>{
      await document.fonts.ready;
      return [document.documentElement.scrollWidth,...[...document.querySelectorAll('header a, .book p, .book table, th, td, .study-plot, .key6 span, .book h2, #downloads a')].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+1).map(n=>n.textContent.slice(0,40))];
    });
    expect(report).toEqual([width]);
    await page.close();
  });
}

test('the paper keeps headings, captions and the slider aligned as charts widen', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/paper/');
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,390,768,1024,1536]) {
    await page.setViewportSize({width,height:800});
    const layout=await page.evaluate(()=>{
      const prose=document.querySelector('#problem p').getBoundingClientRect();
      const headings=[...document.querySelectorAll('.book section > :is(h2,h3), .plot-heading, .study-plot figcaption')];
      return {
        offset: headings.filter(n=>Math.abs(n.getBoundingClientRect().left-prose.left)>1).map(n=>n.textContent),
        title:getComputedStyle(document.querySelector('h1')).textAlign,
        overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth
      };
    });
    expect(layout).toEqual({offset:[],title:'center',overflow:0});
    const slider=page.getByRole('slider');
    for(const value of ['0','1000','2400','3000']) {
      await slider.fill(value);
      const distance=await slider.evaluate(input=>{
        const box=input.getBoundingClientRect();
        const radius=parseFloat(getComputedStyle(document.documentElement).fontSize)*.625;
        const x=box.left+radius+(box.width-2*radius)*input.valueAsNumber/Number(input.max);
        return Math.abs(document.querySelector('.marker6').getBoundingClientRect().x-x);
      });
      expect(distance).toBeLessThan(1);
    }
  }
});

test('the overview and paper partition the same pairs and expose keyboard inspection', async ({page,request})=>{
  const {models,controls}=await (await request.get('/comparisons.json')).json();
  for (const [path,plot] of [['/','#at-a-glance'],['/paper/','#glance']]) {
    await page.goto(path+plot);
    const chart=page.locator(plot);
    for (const {id,overall:{paired,exact}} of [...models,{id:'word_overlap',...controls.word_overlap}]) {
      const row=chart.locator(`[data-series="${id}"]`);
      await expect(row.locator(':scope > span:nth-child(n+3)')).toHaveText([paired,exact-2*paired,768-exact+paired].map(String));
    }
    await chart.getByRole('button',{name:'Base',exact:true}).press('ArrowDown');
    await expect(chart.getByRole('button',{name:'Plain',exact:true})).toBeFocused();
    await expect(chart.locator('output')).toContainText('37 both, 95 one, 636 neither');
  }
});

test('sensitivity slider crosses the derived ranking threshold and retains denominators',async({page})=>{
  await page.goto('/paper/#sensitivity');
  const slider=page.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuetext',/33.33% extra.*Unpinned 34.38%/);
  await slider.fill('2400');
  await expect(slider).toHaveAttribute('aria-valuetext',/80.00% extra.*Tight KL 10.35%.*Unpinned 10.31%/);
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext',/100.00% extra.*Tight KL 5.08%.*Unpinned 0.00%/);
});

test('every open-test cell and file link matches the measured artifact',async({page,request})=>{
  const {variants}=await (await request.get('/precision.json')).json();
  await page.goto('/paper/#sizes');
  for(const [id,key] of [['fig-10','changed'],['fig-11','exact_pairs'],['fig-12','ranked_pairs']]){
    for(const fmt of new Set(variants.map(v=>v.format))) {
      const records=variants.filter(v=>v.format===fmt);
      await expect(page.locator(`#${id} [data-series="${fmt}"] td`)).toHaveText(records.map(r=>String(r[key])));
    }
  }
  const names=await page.locator('#downloads div a').evaluateAll(a=>a.map(link=>link.pathname.split('/').at(-1)));
  expect(names).toEqual(variants.map(v=>v.file));
  await page.locator('#sizes [data-series="q4_0"] button').click();
  await expect(page.locator('#sizes output')).toContainText('16 of 1,342 decisions changed');
});
