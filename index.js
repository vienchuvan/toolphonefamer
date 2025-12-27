const { exec } = require("child_process");

// ====== CONFIG ======
const APP_PACKAGE = "com.vzstudio.easydownload";
const ACTION_INTERVAL = 5000; // thao tác mỗi 5s

// ====================

// chạy adb
function adb(cmd) {
  return new Promise(resolve => {
    exec(`adb ${cmd}`, (err, stdout) => {
      resolve(stdout ? stdout.trim() : "");
    });
  });
}

// delay
const sleep = ms => new Promise(r => setTimeout(r, ms));

// random
const rand = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

// random restart 3–5 phút
function randomRestartTime() {
  return rand(3 * 60 * 1000, 5 * 60 * 1000);
}

// lấy device
async function getDevices() {
  const out = await adb("devices");
  return out
    .split("\n")
    .filter(l => l.includes("\tdevice"))
    .map(l => l.split("\t")[0]);
}

// tap
function tap(d, x, y) {
  exec(`adb -s ${d} shell input tap ${x} ${y}`);
}

// swipe
function swipe(d, x1, y1, x2, y2, t = 400) {
  exec(`adb -s ${d} shell input swipe ${x1} ${y1} ${x2} ${y2} ${t}`);
}

// mở app
function openApp(d) {
  exec(`adb -s ${d} shell monkey -p ${APP_PACKAGE} 1`);
}

// đóng app hoàn toàn
function forceStop(d) {
  exec(`adb -s ${d} shell am force-stop ${APP_PACKAGE}`);
}

// lấy resolution
async function getResolution(d) {
  const out = await adb(`-s ${d} shell wm size`);
  const m = out.match(/(\d+)x(\d+)/);
  return m ? { w: +m[1], h: +m[2] } : null;
}

// lướt xuống cuối
async function swipeDownToBottom(d, s) {
  const x = rand(s.w * 0.4, s.w * 0.6);
  for (let i = 0; i < rand(5, 8); i++) {
    swipe(d, x, s.h * 0.75, x, s.h * 0.25, rand(400, 700));
    await sleep(rand(800, 1500));
  }
}

// lướt ngược lên đầu
async function swipeUpToTop(d, s) {
  const x = rand(s.w * 0.4, s.w * 0.6);
  for (let i = 0; i < rand(4, 7); i++) {
    swipe(d, x, s.h * 0.25, x, s.h * 0.75, rand(400, 700));
    await sleep(rand(800, 1500));
  }
}

// auto hành vi
async function autoAction(d, s) {
  tap(d, rand(100, s.w - 100), rand(300, s.h - 300));
  await sleep(rand(1000, 2000));

  await swipeDownToBottom(d, s);
  await sleep(rand(1500, 3000));
  await swipeUpToTop(d, s);
}

// restart random
function scheduleRestart(devices) {
  const time = randomRestartTime();
  console.log(`♻ Restart sau ${(time / 60000).toFixed(2)} phút`);

  setTimeout(async () => {
    for (const d of devices) {
      console.log(`❌ Force stop ${d}`);
      forceStop(d);
      await sleep(rand(3000, 6000));
      console.log(`▶ Open app ${d}`);
      openApp(d);
    }
    scheduleRestart(devices);
  }, time);
}

// MAIN
async function start() {
  const devices = await getDevices();
  if (!devices.length) {
    console.log("❌ Không có thiết bị");
    return;
  }

  console.log("✅ Devices:", devices);

  const screens = {};
  for (const d of devices) {
    screens[d] = await getResolution(d);
  }

  scheduleRestart(devices);

  setInterval(() => {
    devices.forEach(d => {
      const s = screens[d];
      if (s) autoAction(d, s);
    });
  }, ACTION_INTERVAL);
}

start();
