// One long-lived worker for each active lane.
const {parentPort}=require('node:worker_threads');
const {execute}=require('../src/factory.js');
parentPort.on('message',async work=>{
  try{parentPort.postMessage({value:await execute(work)});}
  catch(e){parentPort.postMessage({error:true,message:e.message});}
});
