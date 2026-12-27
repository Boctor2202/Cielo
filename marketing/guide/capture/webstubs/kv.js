const k=(x)=>"kv:"+x;
const S={getItemSync:(x)=>localStorage.getItem(k(x)),setItemSync:(x,v)=>localStorage.setItem(k(x),v),removeItemSync:(x)=>localStorage.removeItem(k(x)),getItem:async(x)=>localStorage.getItem(k(x)),setItem:async(x,v)=>localStorage.setItem(k(x),v),removeItem:async(x)=>localStorage.removeItem(k(x)),getAllKeysSync:()=>Object.keys(localStorage).filter(x=>x.startsWith("kv:")).map(x=>x.slice(3))};
export default S; export const Storage=S; export const AsyncStorage=S;
