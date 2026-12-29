// Served from /src, or concatenated after the engine inside the offline HTML.
if(!self.LevelFactory)importScripts('engine.js','architect.js','translator.js','geometry.js','exporter.js','playtester.js',
  'director.js','combat.js','debrief.js','pathfinder.js','proving.js','evolution.js','world.js','campaign-rules.js','campaign-view.js','rainline-data.js','terrain.js','campaign.js','contracts.js',
  'api.js','generator.js','design.js','workbench.js','factory.js');
self.onmessage=async e=>{
  try{self.postMessage({value:await self.LevelFactory.execute(e.data)});}
  catch(error){self.postMessage({error:true,message:error.message});}
};
