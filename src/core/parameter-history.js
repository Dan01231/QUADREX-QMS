/* История параметров не является историей физического состояния автомата. */
class QXParameterHistory {
 constructor(initial,limit=50){if(!Number.isInteger(limit)||limit<1)throw Error('Invalid history limit');this.limit=limit;this.clear(initial);}
 clone(v){return JSON.parse(JSON.stringify(v));}
 clear(value){this.value=this.clone(value);this.past=[];this.future=[];}
 commit(value){const v=this.clone(value);if(JSON.stringify(v)===JSON.stringify(this.value))return false;this.past.push(this.clone(this.value));if(this.past.length>this.limit)this.past.shift();this.value=v;this.future=[];return true;}
 undo(){if(!this.past.length)return null;this.future.push(this.clone(this.value));this.value=this.past.pop();return this.clone(this.value);}
 redo(){if(!this.future.length)return null;this.past.push(this.clone(this.value));this.value=this.future.pop();return this.clone(this.value);}
}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/parameter-history.js");
