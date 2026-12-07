import fs from 'node:fs';
const dir=process.env.DATA_DIR||'/data';
if(process.getuid?.()===0){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  fs.chownSync(dir,1000,1000);fs.chmodSync(dir,0o700);
  process.setgroups([]);process.setgid(1000);process.setuid(1000);
}
await import('./server.mjs');
