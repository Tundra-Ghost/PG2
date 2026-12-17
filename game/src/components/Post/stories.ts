import type { Story } from './reporter';

interface Article {
  title: string;
  body: string;
  line: string;
}

export const articles: Record<Story, Article> = {
  bird: {
    title: 'Local bird opens',
    body: 'Mr Bird threw open the doors at dawn. A queue of pigeons asked what time the bread arrived.',
    line: 'Bird’s Opening · White begins with f4.',
  },
  orange: {
    title: 'The zoo calls back',
    body: 'The orangutan denies recommending b4. “I merely pointed at a banana.”',
    line: 'The Polish Opening · Also known as the Orangutan, it starts with b4.',
  },
  spike: {
    title: 'Spike on the loose',
    body: 'After 1. g4 the parks department removed the spikes from the ledges and installed them on the g-file.',
    line: 'Grob’s Attack · White begins with g4.',
  },
  cloud: {
    title: 'King misses castle',
    body: '“Lovely walk,” said His Majesty. “I do wish somebody had mentioned the stairs.”',
    line: 'The Bongcloud · 1. e4 e5 2. Ke2 gives up White’s castling rights.',
  },
  quartet: {
    title: 'Four knights. No seats.',
    body: 'The stable at the opera was fully booked. All four horses have been offered standing room in the centre.',
    line: 'Four Knights Game · After e4 and e5 all four knights developed toward the centre.',
  },
  violin: {
    title: 'Vienna in three beats',
    body: 'Three notes from the park violinist and a knight joined the waltz. His partner is still counting the steps.',
    line: 'Vienna Game · 1. e4 e5 2. Nc3',
  },
  passing: {
    title: 'Missing in passing',
    body: 'A pawn crossed two squares and reached the far pavement. Witnesses insist it disappeared halfway across.',
    line: 'En passant · A pawn captured as if its neighbour had moved only one square.',
  },
  long: {
    title: 'The long way home',
    body: 'Royal removals charged the rook for three squares. The king maintains they travelled only two.',
    line: 'Long castling · The king moves to the c-file and the rook to the d-file.',
  },
  opposite: {
    title: 'Divided kingdom',
    body: 'The two courts have taken separate addresses. Their post arrives daily in the middle of the board.',
    line: 'Opposite castles · One king castled long, the other short.',
  },
  apprentice: {
    title: 'A vacancy at court',
    body: 'The smallest member of staff has taken the queen’s place. Payroll is still working out the difference.',
    line: 'A pawn captured a queen.',
  },
  scrum: {
    title: 'One square to let',
    body: 'Three successive tenants. Three immediate evictions. Excellent transport links.',
    line: 'Three captures in a row all ended on the same square.',
  },
  choice: {
    title: 'Crown politely declined',
    body: 'A pawn reached the last rank, tried on the crown and asked what else was in stock.',
    line: 'Underpromotion · A pawn became a rook, bishop or knight.',
  },
  fool: {
    title: 'Edition cut short',
    body: 'We sent a reporter to cover the opening. By the time he arrived the chairs had been stacked.',
    line: 'Fool’s Mate · Black delivered checkmate on h4 in just two moves.',
  },
  scholar: {
    title: 'Early dismissal',
    body: 'The bell rang on f7 before the register was called. The bishop has been asked to see the headmaster.',
    line: 'Scholar’s Mate · White’s queen took f7 on the fourth move with a bishop on c4.',
  },
  strike: {
    title: 'Pawn has the last word',
    body: 'It spent the match carefully advancing a line at a time. The final sentence was one word long.',
    line: 'Checkmate followed a pawn move without promotion.',
  },
  echo: {
    title: 'Have we met before?',
    body: 'Readers have complained that this is the third time we have printed exactly the same position.',
    line: 'Threefold repetition · The same position occurred three times with the same side to move.',
  },
  impasse: {
    title: 'Roads closed. King safe.',
    body: 'The city has finally delivered on its promise of pedestrian safety by making it impossible to leave.',
    line: 'Stalemate · The side to move had no legal move and was not in check.',
  },
  promotionMate: {
    title: 'First day. Last move.',
    body: 'Our new recruit has finished the job before induction. Personnel would like the uniform back.',
    line: 'Checkmate on the very move a pawn promoted.',
  },
};
