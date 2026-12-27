const React=require("react");
const Nul=(p)=>null;
const h={get:(t,k)=>k==="__esModule"?true:k==="default"?Nul:k==="then"?undefined:k==="createWidget"||k==="createLiveActivity"?()=>({updateSnapshot(){},updateTimeline(){},getInstances:()=>[],start(){}}):k==="isAvailable"?()=>false:Nul};
module.exports=new Proxy({},h);
