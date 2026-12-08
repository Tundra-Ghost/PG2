import { describe, expect, it } from 'vitest';
import { getBotReaction, getSpeakerProfile } from './botChat';
import type { MoveRecord, Piece } from '@pigeon-chess/game-core';

function makePiece(
  type: Piece['type'],
  color: Piece['color'],
  square: Piece['square'],
): Piece {
  return {
    id: `${color}-${type}-${square}`,
    type,
    color,
    square,
    cooldowns: {},
  };
}

function makeMoveRecord(pieceMoved: Piece, pieceCaptured?: Piece): MoveRecord {
  return {
    move: {
      from: pieceMoved.square,
      to: pieceCaptured?.square ?? pieceMoved.square,
      playerColor: pieceMoved.color,
    },
    pieceMoved,
    pieceCaptured,
    notation: 'test',
  };
}

describe('botChat', () => {
  it('returns a chick reaction when the player captures a black queen', () => {
    const reaction = getBotReaction({
      speakerId: 'chick',
      moveRecord: makeMoveRecord(
        makePiece('rook', 'white', 'a1'),
        makePiece('queen', 'black', 'a8'),
      ),
      moveIndex: 0,
      gameStatus: 'active',
    });

    expect(reaction).toEqual({
      text: 'That was the important one.',
      expression: 'shocked',
    });
  });

  it('returns a measured reaction for future bot personas', () => {
    const reaction = getBotReaction({
      speakerId: 'pigeon',
      moveRecord: makeMoveRecord(
        makePiece('bishop', 'white', 'c4'),
        makePiece('rook', 'black', 'f7'),
      ),
      moveIndex: 0,
      gameStatus: 'active',
    });

    expect(reaction).toEqual({
      text: 'That exchange hurts.',
      expression: 'frustrated',
    });
  });

  it('returns a default npc profile for unknown speakers', () => {
    const speaker = getSpeakerProfile('npc:gerald');

    expect(speaker.kind).toBe('npc');
    expect(speaker.name).toBe('gerald');
    expect(speaker.reactionPersonaId).toBe('default');
    expect(speaker.dialogueTheme).toBe('npc');
  });

  it('returns no reaction for a quiet move', () => {
    const reaction = getBotReaction({
      speakerId: 'chick',
      moveRecord: makeMoveRecord(makePiece('pawn', 'white', 'e4')),
      moveIndex: 0,
      gameStatus: 'active',
    });

    expect(reaction).toBeNull();
  });

  it('reads the board from your side when you play Black', () => {
    const asBlack = getBotReaction({
      speakerId: 'chick',
      moveRecord: makeMoveRecord(makePiece('rook', 'black', 'a8'), makePiece('queen', 'white', 'a1')),
      moveIndex: 0,
      gameStatus: 'active',
      playerColor: 'black',
    });
    expect(asBlack).toEqual({ text: 'That was the important one.', expression: 'shocked' });
  });
});
