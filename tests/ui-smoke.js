const { _electron: electron } = require('./playwright-runtime');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert/strict');
(async()=>{
  const data=fs.mkdtempSync(path.join(os.tmpdir(),'kasukabe-ui-'));
  const output=path.resolve('test-output'); fs.mkdirSync(output,{recursive:true});
  let app;
  try {
    app=await electron.launch({executablePath:process.env.KASUKABE_TEST_EXE||require('electron'),args:process.env.KASUKABE_TEST_EXE?[]:[path.resolve('.')],env:{...process.env,KASUKABE_DATA_ROOT:data}});
    const win=await app.firstWindow(); await win.waitForSelector('.home-cards');
    const errors=[]; win.on('pageerror',e=>errors.push(e.message));
    await win.screenshot({path:path.join(output,'01-home.png')});
    await win.locator('nav [data-nav="timer"]').click();
    await win.locator('#timer-label').fill('专注测试'); await win.locator('#timer-start').click();
    await win.waitForSelector('#timer-stop'); await win.waitForTimeout(1200);
    await win.screenshot({path:path.join(output,'02-timer.png')});
    await win.locator('#timer-stop').click(); await win.waitForSelector('#timer-start');
    await win.locator('nav [data-nav="todos"]').click();
    await win.locator('#todo-form [name=title]').fill('完成方案初稿');
    await win.locator('#todo-form [name=notes]').fill('记录想法，整理重点');
    await win.locator('#todo-form button[type=submit]').click(); await win.waitForSelector('.todo-item');
    await win.locator('.subtask-form input').fill('梳理三个要点'); await win.locator('.subtask-form button').click();
    await win.locator('.subtask-line input').check(); await win.screenshot({path:path.join(output,'05-todos.png')});
    await win.locator('.todo-check').click(); await win.waitForSelector('.todo-list .empty');
    await win.locator('nav [data-nav="diary"]').click();
    await win.locator('#diary-title').fill('把努力存起来'); await win.locator('#diary-body').fill('今天完成了方案初稿，也整理了新的灵感。\n明天继续优化细节，慢慢来就好。');
    await win.locator('[data-completion]').fill('梳理了三个核心要点，下一步制作展示稿。');
    await win.locator('#diary-mood').selectOption('充实');
    await win.evaluate(()=>window.scrollTo(0,0));
    await win.screenshot({path:path.join(output,'03-diary.png')});
    // Navigate immediately to exercise pending autosave flushing.
    await win.locator('nav [data-nav="history"]').click();
    await win.waitForSelector('.read-body'); assert.match(await win.locator('.read-body').innerText(),/方案初稿/);
    assert.match(await win.locator('#history-detail').innerText(),/下一步制作展示稿/);
    assert.equal(await win.evaluate(()=>document.querySelector('#calendar').getBoundingClientRect().right <= document.querySelector('#history-detail').getBoundingClientRect().left),true,'Calendar must not overlap diary detail');
    await win.screenshot({path:path.join(output,'04-history.png')});
    await win.locator('#history-search').fill('不存在的关键词'); assert.match(await win.locator('#archive-list').innerText(),/没找到/);
    await win.locator('#history-search').fill('核心要点'); assert.equal(await win.locator('.archive-item').count(),1);
    assert.deepEqual(errors,[]);
    const state=await win.evaluate(()=>window.notebook.read());
    assert.equal(state.sessions.length,1); assert.equal(state.todos[0].done,true);
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1000,720));
    for(const target of ['home','timer','diary','history','todos']) {
      await win.locator(`nav [data-nav="${target}"]`).click();
      assert.equal(await win.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false,`Horizontal overflow on ${target}`);
    }
    await win.screenshot({path:path.join(output,'06-small-window.png')});
    await win.locator('nav [data-nav="diary"]').click(); await win.locator('#diary-body').fill('退出前最后一笔');
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close());
    await new Promise(resolve=>app.process().once('exit',resolve)); app=null;
    assert.equal(JSON.parse(fs.readFileSync(path.join(data,'数据库','notebook.json'),'utf8')).days[Object.keys(state.days)[0]].body,'退出前最后一笔');
    console.log('UI smoke passed: navigation, timer, todos/subtasks, sync, autosave, search, close flush, all 5 pages at 1000x720.');
  } finally { if(app) await app.close(); fs.rmSync(data,{recursive:true,force:true}); }
})().catch(e=>{console.error(e);process.exitCode=1;});
