let locale='es',dictionaries={es:{},en:{}},replacements=[];
const cache=new Map();
const originals=new WeakMap(),attributes=new WeakMap();let observer;
export async function initI18n(){
  [dictionaries.es,dictionaries.en]=await Promise.all(['es','en'].map(async lang=>{const r=await fetch(`./data/i18n/${lang}.json`);if(!r.ok)throw Error(`i18n ${lang}`);return r.json();}));
  replacements=Object.entries(dictionaries.en).filter(([s])=>!s.includes('.')&&s.length>3).sort((a,b)=>b[0].length-a[0].length);
  try{locale=localStorage.getItem('cohete-language')==='en'?'en':'es';}catch{}
  observer=new MutationObserver(()=>translateDOM());
  translateDOM();
}
export const language=()=>locale;
export function t(key){return dictionaries[locale][key]||dictionaries.es[key]||key;}
export function translatedText(text){
  const key=`${locale}:${text}`;if(cache.has(key))return cache.get(key);
  let result=dictionaries[locale][text]||text;
  if(locale==='en'&&result===text){
    for(const [source,target] of replacements)if(result.includes(source))result=result.split(source).join(target);
  }
  if(cache.size>2000)cache.clear();cache.set(key,result);
  return result;
}
export function translateDOM(){
  observer?.disconnect();
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let node;while((node=walker.nextNode())){
    if(node.parentElement?.closest('script,style,[data-no-translate]'))continue;
    const previous=originals.get(node);
    const source=previous&&node.nodeValue===previous.output?previous.source:node.nodeValue;
    const value=translatedText(source.trim());
    const output=source.replace(source.trim(),value);
    originals.set(node,{source,output});if(node.nodeValue!==output)node.nodeValue=output;
  }
  document.documentElement.lang=locale;
  document.querySelectorAll('[aria-label],[title],[alt],[placeholder]').forEach(element=>{
    const saved=attributes.get(element)||{};
    for(const name of ['aria-label','title','alt','placeholder']){
      if(!element.hasAttribute(name))continue;
      const current=element.getAttribute(name),old=saved[name],source=old&&current===old.output?old.source:current;
      const output=translatedText(source);saved[name]={source,output};if(current!==output)element.setAttribute(name,output);
    }
    attributes.set(element,saved);
  });
  observer?.observe(document.body,{subtree:true,childList:true,characterData:true});
}
export function setLanguage(lang){locale=lang==='en'?'en':'es';try{localStorage.setItem('cohete-language',locale);}catch{}document.dispatchEvent(new CustomEvent('languagechange'));translateDOM();}
