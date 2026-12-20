// Run with Bun from any directory. This example writes only to stdout.
import {Level} from './index.mjs';

const level=await Level.load(new URL('../../examples/cinder.plan.json',import.meta.url));
const checked=await level.validate();
const patch=await level.patch([['name','Cinder Trial']]);
const trial=await level.apply(patch);
const reply=await trial.request('simulate',{agents:24,seed:42});
if(!reply.ok)throw Error(reply.issues[0].message);
console.log(JSON.stringify({
  original:level.source.name,trial:trial.source.name,steps:checked.steps,
  wins:reply.result.wins,receipt:reply.receipt
}));
