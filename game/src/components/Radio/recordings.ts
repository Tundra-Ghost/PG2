import type { Key } from './frequencies';
import { heroes, districts } from '../Roost/lore';

// Every call should feel caught mid-sentence. The chess explanation sits
// alongside it on the paper log so the speaker never has to explain the UI.
type Call = [actor: number, copy: string];
export const recordings: Record<Key, Call> = {
  seconds: [
    5,
    'I asked the captain for a comment. All I got was a little circle of dust where his hat used to be.',
  ],
  sunday: [0, 'You said take him to the far side. He said he wanted a corner office. There, both happy.'],
  short: [3, 'Four across, four down, and somehow they still found room for a gift shop.'],
  storm: [15, 'I carry two umbrellas. One for what comes down, the other for what comes back up.'],
  molt: [1, 'Most crowns are hereditary. This one came up the long way, one wet paving stone at a time.'],
  smuggler: [3, 'No broken windows, nobody hurt. Apparently the bread just got up and walked home.'],
  last: [
    4,
    'To the one bird still listening. There is a light in the vestry. I left your plate on the stove.',
  ],
  time: [17, 'A whole second to spare. Shall I gift wrap it?'],
  echo: [2, 'Please take your seats. The late arrival is not quite as late as we thought.'],
  quads: [
    7,
    'I counted one move. Four little dents in the pavement say otherwise. I’m siding with the pavement.',
  ],
  crown: [13, 'You had a single heartbeat left. I could hear it through the table. I should have listened.'],
  watch: [4, 'Nobody missing at roll call. I read it again so everyone could hear their own name twice.'],
  tax: [10, 'Four loaves are a picnic. Five constitute a small business. I’ve sent the appropriate forms.'],
  fuse: [11, 'I can make a rabbit disappear. Six armed guards in broad daylight? I’d like a lesson.'],
  toll: [8, 'All that time on my best bench. Didn’t even leave a scratch. Same time tomorrow?'],
  flag: [
    6,
    'Every flag in the city is facing in. From up here it looks like a flower closing for the night.',
  ],
  vendetta: [12, 'Not one black ribbon on the gate. I’ve sent the choir home early.'],
  post: [16, 'I kept the last train here. After a fight like that, somebody always misses their stop.'],
  cover: [6, 'The forecast said scattered showers. It appears to be raining little brass roofs.'],
  stand: [0, 'They went home before the clock started. Does that mean I still owe a quarter?'],
};
export const announcer = (id: number) => (id < 8 ? heroes[id][0] : districts[id - 8][1]);
export const dialGags: Record<number, Call> = {
  888: [7, 'Eight files. Eight ranks. Eight minutes trying to work out which way up you put the board.'],
  911: [8, 'If your cat is in a tree, please stay on the line. If you ARE the cat, please go home.'],
  920: [9, 'The next train is delayed by a single breadcrumb on the line. I am dealing with it personally.'],
  960: [
    10,
    'The pieces have been rearranged for your convenience. The bishops have lodged a formal complaint.',
  ],
  999: [17, 'At the sound of the tone, it will be precisely yesterday. Again.'],
  1000: [
    3,
    'One thousand pigeons surveyed. Nine hundred and ninety-nine prefer crumbs. The other one ate the ballot.',
  ],
  1040: [
    1,
    'You are listening to eighty-four uninterrupted minutes of the municipal hold music. That was the last minute.',
  ],
  1080: [6, 'From this roof you can see every feather. You can also see the rent. Turn it down.'],
};
