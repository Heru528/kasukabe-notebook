const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {Store}=require('../src/store');
const source='D:/野原新之助/数据库/notebook.json';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'kasukabe-upgrade-check-'));
try{
 const before=JSON.parse(fs.readFileSync(source,'utf8'));
 fs.mkdirSync(path.join(root,'数据库'),{recursive:true});fs.copyFileSync(source,path.join(root,'数据库','notebook.json'));
 const after=new Store(root).read();
 for(const field of ['days','sessions','todos','active','goalHours'])assert.deepEqual(after[field],before[field],`Existing ${field} must survive the upgrade`);
 console.log(`Actual-data compatibility passed on an isolated copy: ${after.sessions.length} existing work sessions preserved.`);
}finally{fs.rmSync(root,{recursive:true,force:true});}
