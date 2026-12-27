class File{constructor(...p){this.uri=p.map(x=>x&&x.uri||x).join("/");this.exists=true;this.size=4000}text(){return Promise.resolve(window.__csv||"")}base64(){return Promise.resolve("")}arrayBuffer(){return Promise.resolve(new ArrayBuffer(8))}create(){}write(){}delete(){}copy(){}move(){}}
module.exports={__esModule:true,File,Directory:File,Paths:{cache:"cache",document:"doc"},default:{}};
