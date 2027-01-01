/* Local MathJax 3.2.2 TeX/SVG for Excel cards, lazy-loaded as a compressed,
   verified bundle. No network service receives workbook content. */
(()=>{'use strict';
const base=new URL('./',document.currentScript.src),files=Array.from({length:8},(_,i)=>'mathjax/tex-svg-'+String(i).padStart(2,'0')+'.bin?v='+encodeURIComponent(new URL(document.currentScript.src).searchParams.get('v')||document.querySelector('meta[name=bernio-release]')?.content||'25'));
const digest='5f3b6082b8973b8fc2504efb383619edf955dc28257ba9a0a8d97960979b1c88';
let loading=null,ready=false;const cache=new Map();
const pattern=/\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|(?<!\$)\$([^$\n]+?)\$(?!\$)/g;
function parts(s){s=String(s??'');let result=[],pos=0;for(const m of s.matchAll(pattern)){if(m.index>pos)result.push({text:s.slice(pos,m.index)});result.push({math:m.slice(1).find(x=>x!==undefined),raw:m[0]});pos=m.index+m[0].length;}if(pos<s.length)result.push({text:s.slice(pos)});return result;}
const has=s=>parts(s).some(p=>p.math!==undefined);
async function ensure(){if(ready)return;if(!loading){loading=(async()=>{
 if(!window.DecompressionStream)throw Error('Pro matematické vzorce potřebuješ novější prohlížeč.');
 const chunks=await Promise.all(files.map(async x=>{const r=await fetch(new URL(x,base));if(!r.ok)throw Error('Chybí místní MathJax. Obnov stránku.');return new Uint8Array(await r.arrayBuffer())})),blob=new Blob(chunks),b=await blob.arrayBuffer(),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==digest)throw Error('MathJax se nenačetl celý. Obnov stránku.');
 const code=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob(),url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 window.MathJax={startup:{typeset:false},loader:{paths:{mathjax:new URL('mathjax/',base).href}},options:{enableMenu:false,enableAssistiveMml:false},tex:{packages:['base','ams'],maxBuffer:3000,maxMacros:1000},svg:{fontCache:'none'}};
 try{await new Promise((ok,no)=>{const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=()=>no(Error('MathJax není dostupný.'));document.head.append(s)});await window.MathJax.startup.promise;if(typeof window.MathJax.tex2svg!=='function')throw Error('MathJax není připravený.');ready=true;}finally{URL.revokeObjectURL(url)}
 })().catch(e=>{loading=null;throw e;});}return loading;}
function svg(tex){if(tex.length>500||/\\(?:href|url|html\w*|class|style|cssId|require|def|gdef|newcommand|renewcommand|includegraphics|unicode|write|input)\b/i.test(tex))throw Error('Nepodporovaný matematický příkaz nebo příliš dlouhý vzorec.');
 if(cache.has(tex))return cache.get(tex).cloneNode(true);const container=window.MathJax.tex2svg(tex,{display:false}),s=container.querySelector('svg');if(!s||s.querySelector('[data-mml-node="merror"]'))throw Error('Chyba v matematickém vzorci: '+tex.slice(0,80));
 // Restrict output to MathJax-generated vector graphics. No links, external
 // images, HTML or script from an imported spreadsheet enter the live DOM.
 for(const el of [s,...s.querySelectorAll('*')]){if(!['svg','g','path','rect','line','circle','ellipse','polygon','polyline','text','title','defs','use'].includes(el.localName)){el.remove();continue;}for(const a of [...el.attributes])if(/^on/i.test(a.name)||((a.localName==='href'||a.localName==='src')&&!a.value.startsWith('#'))||a.localName==='style'&&el!==s)el.removeAttributeNode(a);}
 s.removeAttribute('role');s.setAttribute('aria-hidden','true');s.classList.add('imported-math');if(cache.size>=400)cache.delete(cache.keys().next().value);cache.set(tex,s.cloneNode(true));return s;}
async function prepare(pack,validate=true){const expressions=new Set();for(const c of pack.cards){for(const p of parts(c.question))if(p.math!==undefined)expressions.add(p.math);for(const x of c.items)for(const value of [x.clue,x.answer])for(const p of parts(value))if(p.math!==undefined)expressions.add(p.math);}
 if(!expressions.size)return;await ensure();if(validate){let i=0;for(const math of expressions){svg(math);if(++i%25===0)await new Promise(r=>setTimeout(r,0));}}}
function fill(el,value){el.replaceChildren();if(!has(value)){el.textContent=value??'';return;}for(const p of parts(value)){if(p.math===undefined){el.append(document.createTextNode(p.text));continue;}if(ready){try{el.append(svg(p.math));continue;}catch{}}const span=document.createElement('span');span.textContent=p.raw;span.className='math-pending';el.append(span);ensure().then(()=>{if(span.isConnected)try{span.replaceWith(svg(p.math))}catch{}}).catch(()=>{});}}
window.QuizMath={has,fill,prepare};
})();
