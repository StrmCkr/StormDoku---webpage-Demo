const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync('index.html','utf8');
const nodes=new Map();
class El {
 constructor(id=''){this.id=id;this.value='';this.checked=false;this.dataset={};this.style={removeProperty(){},setProperty(){}};this.children=[];this.classList={add(){},remove(){},toggle(){return false},contains(){return false}};}
 remove(){} removeChild(){} insertBefore(x){return x} replaceWith(){} addEventListener(){} removeEventListener(){} setAttribute(){} removeAttribute(){} appendChild(x){this.children.push(x);return x} append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} querySelector(){return new El()} querySelectorAll(){return []} closest(){return null} matches(){return false} getBoundingClientRect(){return {x:0,y:0,width:0,height:0}} showPopover(){} hidePopover(){} focus(){} scrollIntoView(){}
}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,new El(id));return nodes.get(id)},querySelector(){return new El()},querySelectorAll(){return []},createDocumentFragment(){return new El()},createTextNode(t){return new El(t)},createElement(t){return new El(t)},createElementNS(n,t){return new El(t)},head:new El(),body:new El(),documentElement:new El(),addEventListener(){},baseURI:'file:///C:/Users/hells/source/repos/StormDoku/index.html',currentScript:{src:'file:///C:/Users/hells/source/repos/StormDoku/src/app-worker-runtime.js?v=20261221-41'}};
for(const m of html.matchAll(/<input[^>]*\bid="([^"]+)"[^>]*>/g)){let el=document.getElementById(m[1]);el.checked=/\bchecked\b/.test(m[0]);el.value=m[0].match(/\bvalue="([^"]*)"/)?.[1]||''}
document.getElementById('generationDifficulty').value='Any';document.getElementById('givens').value='30';
let timers=[];
const context={document,location:new URL(document.baseURI),URL,URLSearchParams,console,performance,localStorage:{getItem(){return null},setItem(){}},setTimeout(fn){timers.push(fn);return timers.length},clearTimeout(){},setInterval(){return 1},clearInterval(){},navigator:{},Image:El,HTMLElement:El,Element:El,requestAnimationFrame(){},alert(){},Blob,structuredClone,crypto:require('crypto').webcrypto};
context.window=context;context.self=context;vm.createContext(context);
for(const m of html.matchAll(/<script\s+src="([^"]+)"[^>]*><\/script>/g)){
 const path=m[1].split('?')[0];if(!path.startsWith('./src/'))continue;
 try{vm.runInContext(fs.readFileSync(path,'utf8'),context,{filename:path})}catch(e){console.error('FAIL',path,e.stack);process.exit(1)}
}
async function checkStartup() {
  let generated = 0;
  context.StormDokuApp.generatorRuntime.run = async givens => {
    generated++;
    return context.StormDoku.generate(givens);
  };
  for (let i = 0; i < timers.length && i < 20; i++) {
    await timers[i]();
    await new Promise(resolve => setImmediate(resolve));
  }
  require('node:assert/strict').equal(generated, 1, 'Startup must invoke the generator');
  const input = document.getElementById('input').value;
  require('node:assert/strict').match(input, /^[0-9.]{81}$/, 'Generated puzzle must be installed');
  require('node:assert/strict').ok(/[1-9]/.test(input), 'Puzzle must contain givens');
  console.log('Local-file startup generated and installed a puzzle.');
}
checkStartup().catch(error => { console.error(error); process.exitCode = 1; });

