// Input cues for the alternate campus routes, never loaded by the game.
// The three kinds of wall transfer represented here are a broken bank,
// a kick across a void and a change of heading between angled faces.
import {napSections} from './nap-line.mjs';
import {gardenLine,gateLine} from './nap-garden.mjs';
import {sillLine,standLine} from './nap-stand.mjs';
import {flightLine,crossoverLine} from './nap-flight.mjs';

const lane=[
  [-2.97,9.2],[-2.97,15.6,'j'],[-2.97,18.1,'k'],[2.97,25.18],
  [2.97,31.6,'k'],[-2.97,40.1],[-2.97,45],[-2.8,51]
];
const gallery=[
  [-3.2,55.9],[-3.2,57.75,'j'],[-3.2,64.55,'k'],[3.2,72.4],[3.2,82.5,'k'],
  [-3.2,91.2],[-3.2,100.6,'k'],[.5,109],[5,113],[18.55,113,'j']
];
const music=[
  [36,10],[36,15],[38,21.45],[39.67,23.22,'j'],[47.15,30.8,'k'],
  [47.45,37.55],[51.65,41.65,'k'],[60,43.61],[64.25,47.9,'k'],
  [68.8,53.15],[71.9,53.16,'k'],[80,49.53],[86.8,49.5,'k'],[98,57],[104,61]
];
export const airSections=[lane,gallery,gardenLine.slice(0,9),gateLine,sillLine,standLine,flightLine,music];
// With speed from the terrace, kick before its end and steer back toward
// the jamb. At the last turn the high entry skips the third angled wall.
export const campusAir=[
  ...lane,...gallery,[35.5,115],...gardenLine.slice(0,-2),[138.1,121.77,'k'],
  [153.8,115.6],[153,109.2,'j'],...sillLine.slice(1),...standLine,...flightLine,
  ...music.slice(0,5),[48.4,38.7,'k'],...music.slice(7)
];
export const campusMixes=[
  ['从第二排断墙横切跑道接五跳',...napSections.slice(0,6),crossoverLine,napSections[7]],
  ['操场三跳转上层连廊',napSections[0],gallery,...napSections.slice(2)],
  ['从悬空小道接花坛外墙',...napSections.slice(0,2),[[35.5,115]],gardenLine,...napSections.slice(4)],
  ['跑道飞渡后抄琴房斜墙',...napSections.slice(0,7),music],
  ['从看台坡道切进十七墙',...napSections.slice(0,6),flightLine,music.slice(0,5),[[48.4,38.7,'k']],music.slice(7)]
];
