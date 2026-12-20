// One long-lived worker for each active lane.
const {execute}=require('../src/factory.js');
async function respond(work,send){
  try{send({value:await execute(work)});}
  catch(e){send({error:true,message:e.message});}
}
if(typeof Bun!=='undefined'){
  self.onmessage=e=>respond(e.data,data=>self.postMessage(data));
}else{
  const {parentPort}=require('node:worker_threads');
  parentPort.on('message',work=>respond(work,data=>parentPort.postMessage(data)));
}
