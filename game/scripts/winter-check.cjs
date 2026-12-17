// Isolated local browser fixtures exercise transitions otherwise hours apart.
// No test shortcut, debug route or injected board is shipped in the app.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const shots=process.env.SHOTS;
const base=process.env.BASE_URL??'http://localhost:5173/';
const key='pigeon-chess:roost:1';
(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 const press=(name)=>p.getByRole('button',{name,exact:typeof name==='string'}).first().tap();
 const phase=name=>p.locator('[data-phase="'+name+'"]').waitFor();
 const get=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 async function snap(label){
   if(!shots)return;
   fs.mkdirSync(shots,{recursive:true});
   await p.waitForTimeout(350);
   await p.screenshot({path:path.join(shots,label+'.jpg'),quality:94});
 }
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
   await p.goto(base+'story');
   await phase('hub');
   await press('Journal'); await press('Guide');
   await p.getByRole('searchbox').fill('citadel');
   await p.getByText('Citadel',{exact:true}).waitFor();
   await snap('Search');
   await press('Practice');
   await press('Chaos');
   await p.getByRole('button',{name:/c4 Rival pawn/}).tap();
   await p.getByText(/At 50% chaos a fallen/).waitFor();
   await snap('Practice');
   await press('Close journal');
   await press('Start run');
   await press('Next'); await press('Pause scene');
   await press('Exit scene');
   const paused=(await get()).slots.campaign.cinema.beat;
   assert.ok(paused>=1);
   await p.reload();await press('Continue run');await phase('intro');
   assert.equal((await get()).slots.campaign.cinema.beat,paused);
   await press('Skip scene');await press('Skip scene');await phase('map');
   const first=await get();
   await press('Run menu');await press('Journal');await press('Scenes');
   await snap('Scenes');
   await press(/Return to sender/i);await phase('replay');await press('Skip scene');
   await p.getByRole('dialog',{name:'Campaign journal'}).waitFor();
   assert.deepEqual((await get()).slots.campaign.phase,'map');
   async function load(run){
     await p.evaluate(({k,run})=>{const state=JSON.parse(localStorage.getItem(k));state.slots.campaign=run;localStorage.setItem(k,JSON.stringify(state))},{k:key,run});
     await p.reload(); await press('Continue run');
   }
   const r=first.slots.campaign;
   await load({...r,step:12,phase:'decision'});
   await phase('decision');await snap('Fork');
   await press(/Main route.*Glasshouse/i); await press(/Enter ·.*Glasshouse/);
   await phase('intro');
   assert.equal((await get()).slots.campaign.winter.route[1],6);
   await load({...r,step:12,chapter:5,phase:'decision',wins:66,blessings:2,winter:{...r.winter,council:true,route:[0,6,2,7,4,5],secrets:[8,9],allies:[0,1],foes:[2]}});
   await press('Skip scene');
   await p.getByText('The last timeline',{exact:false}).or(p.getByText('Last Timeline',{exact:true})).first().waitFor();
   assert.equal((await get()).slots.campaign.verdict,undefined);
   await p.setViewportSize({width:1320,height:820}); await snap('Verdict');
   await press(/Ending 05/);await press(/Seal · Last Timeline/);
   await phase('ending');await press('Skip scene');await phase('victory');
   await p.getByText('The Park Gazette').waitFor();
   assert.equal((await get()).meta.clears,1); await snap('Paper');
   assert.deepEqual(errors,[]);
   console.log('Passed journal, real practice move, resume at a shot, replay isolation, exclusive route, council, ending and epilogue.');
 }catch(e){
   await snap('Blocked');
   console.error((await p.locator('body').innerText()).slice(0,800),errors);throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
