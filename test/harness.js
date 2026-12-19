/* minimal fake DOM so the prototype's script can be driven headless */
function mkNode(sel){
  const n={
    _sel:sel,hidden:false,textContent:'',innerHTML:'',className:'',value:'',
    scrollTop:0,scrollHeight:0,firstChild:null,dataset:{},
    style:{setProperty(){},},
    classList:{toggle(){},add(){},remove(){},contains(){return false}},
    setAttribute(){},getAttribute(){return null},removeAttribute(){},
    addEventListener(){},removeEventListener(){},
    appendChild(){},remove(){},focus(){},click(){},
    closest(){return null},matches(){return false},
    querySelector(){return null},querySelectorAll(){return []},
    getBoundingClientRect(){return {left:0,top:0,right:0,bottom:0,width:0,height:0}}
  };
  return n;
}
const CACHE={};
global.document={
  documentElement:mkNode('html'),
  body:{appendChild(){},addEventListener(){}},
  createElement(){return mkNode('new')},
  querySelector(s){ return CACHE[s]||(CACHE[s]=mkNode(s)); },
  querySelectorAll(){ return []; },
  addEventListener(){}
};
global.window={claude:undefined,innerWidth:1400,innerHeight:900,addEventListener(){}};
global.innerWidth=1400; global.innerHeight=900;
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.console=console;
