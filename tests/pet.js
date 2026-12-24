const {_electron}=require('./playwright-runtime'),fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict');
fs.mkdirSync('test-output',{recursive:true});
const root=fs.mkdtempSync(path.join(os.tmpdir(),'pet-test-'));
async function launch(){
 const app=await _electron.launch({executablePath:process.env.KASUKABE_TEST_EXE||require('electron'),args:[...(process.env.KASUKABE_TEST_EXE?[]:[path.resolve('.')]),'--pet'],env:{...process.env,KASUKABE_DATA_ROOT:root}});
 return app;
}
(async()=>{
 let app=await launch();
 try{
 const w=await app.firstWindow();w.setDefaultTimeout(5000);
 await w.waitForSelector('.resting .rest-frame');
 await w.waitForTimeout(500);
 await w.screenshot({path:'test-output/pet.png',omitBackground:true});
 await w.mouse.click(90,130);
 await w.waitForTimeout(450);
 assert.match(await w.locator('.rest-frame').getAttribute('viewBox'),/682/);
 await w.mouse.click(90,130);await w.waitForSelector('#cel');
 await w.waitForTimeout(400);await w.screenshot({path:'test-output/jump.png',omitBackground:true});
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.send('alien'));
 await w.waitForSelector('#sparks ellipse');
 await w.waitForSelector('.resting .rest-frame');
 await w.evaluate(()=>window.pet.grab('end'));
 await app.evaluate(({BrowserWindow})=>{const pet=BrowserWindow.getAllWindows()[0];pet.setPosition(32,42);});
 await w.evaluate(()=>window.pet.grab('end'));
 await w.waitForTimeout(160);
 const pos=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].getPosition());
 await app.close();app=await launch();
 const again=await app.firstWindow();await again.waitForSelector('.resting .rest-frame');
 assert.deepEqual(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].getPosition()),pos);
 console.log('pet OK',pos);
 }finally{await app.close();}
})().catch(err=>{console.error(err);process.exitCode=1})
