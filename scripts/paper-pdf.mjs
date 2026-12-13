// Typeset the same static manuscript and numerical marks that readers see online.
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
const origin = process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8000';
const browser = await chromium.launch({channel: 'chrome'});
try {
  const p = await browser.newPage({reducedMotion:'reduce',colorScheme:'light',viewport:{width:1000,height:1200}});
  await p.route('**/site.js',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await p.goto(origin+'/paper/');
  await p.emulateMedia({media:'print'});
  await p.addStyleTag({path:root+'scripts/paper-print.css'});
  const result = await p.evaluate(async()=>{
    const book=document.querySelector('.book');
    book.querySelectorAll('.contents,.resources,.download6,.adjust6,.credit,.cover > a').forEach(n=>n.remove());
    document.body.replaceChildren(book);
    // The print edition sets the abstract as one continuous paragraph.
    const abstract=book.querySelector('.abstract');
    const paragraphs=[...abstract.querySelectorAll('p')];
    paragraphs[0].textContent=paragraphs.map(p=>p.textContent).join(' ');
    paragraphs.slice(1).forEach(p=>p.remove());
    const byline=book.querySelector('.byline');
    byline.textContent='mercuriusdream   ·   Independent research   ·   13 December 2026';
    byline.insertAdjacentHTML('afterend','<div class="links"><a href="/paper/">Interactive edition</a>  ·  <a href="/comparisons.json">Panel data</a>  ·  <a href="/precision.json">Precision data</a>  ·  <a href="/references.bib">BibTeX</a></div>');
    book.querySelectorAll('section h2').forEach((h,i)=>{ h.querySelector('span').textContent=(i+1)+'. '; });
    for(const a of book.querySelectorAll('a[href^="/"]'))a.href='https://extraction.mercuriusdream.com'+a.getAttribute('href');
    for(const a of book.querySelectorAll('a[href^="#"]'))a.href='https://extraction.mercuriusdream.com/paper/'+a.getAttribute('href');
    await document.fonts.ready;
    const overflow=[...book.querySelectorAll('p,table,th,td,h1,h2,h3,li,figure,.intervals>div,.partitions>div')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.textContent.slice(0,70));
    return {overflow,figures:book.querySelectorAll('figure').length,sections:book.querySelectorAll('section').length,words:book.innerText.split(/\s+/).length};
  });
  if(result.overflow.length || result.figures!==12 || result.sections!==20 || result.words<7000)throw Error(JSON.stringify(result));
  await p.pdf({path:root+'paper.pdf',preferCSSPageSize:true,printBackground:true,tagged:true,outline:true});
  console.log(result);
} finally { await browser.close(); }
