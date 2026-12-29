import { parseIndiaTime, sunPosition } from '../src/solar.js';
const date = process.argv[2] || '2027-04-15';
const location = process.argv.length >= 5 ? [Number(process.argv[3]), Number(process.argv[4])] : [74.8434, 12.8721];
const hours = Array.from({length:12}, (_,i) => {
  const hour = i + 7;
  return { hour, ...sunPosition(location,parseIndiaTime(date,hour,0)) };
});
console.log(JSON.stringify({date, timezone:'Asia/Kolkata', location, hours},null,2));
