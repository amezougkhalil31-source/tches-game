// =============================================================================
// Wizard Chess - Unified Chess Rules, Free-Move Engine & King Verification
// Applies identically across Online 1v1, Player vs AI, and Pass & Play modes:
//   1. Free Movement: Any piece or King can move to any reachable square by
//      its movement rules (even threatened squares or exposing the King).
//   2. Direct King Capture: Capturing an opponent's King ends the match at once.
//   3. Automatic King Trapped Verification: After every move, checks if the
//      defending King is trapped with no safe escape -> immediate Checkmate.
// =============================================================================

export const PIECE_VALUES = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000
};

/**
 * Returns true if the given side still has a King on the board.
 * @param {'w' | 'b'} color
 * @param {any[][]} board
 * @returns {boolean}
 */
export function hasKingOnBoard(color, board) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.color === color && p.type === 'king') {
        return true;
      }
    }
  }
  return false;
}

/**
 * Generates standard piece movement squares (without check filtering).
 * Includes direct capture of an opponent's King if reachable.
 * @param {number} r
 * @param {number} c
 * @param {any[][]} board
 */
export function getPseudoMovesForPiece(r, c, board) {
  const piece = board[r]?.[c];
  if (!piece) return [];
  const moves = [];
  const { type, color } = piece;
  const dir = color === 'w' ? -1 : 1;

  const inBounds = (nr, nc) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8;
  const addMove = (nr, nc) => {
    if (!inBounds(nr, nc)) return false;
    const target = board[nr][nc];
    if (!target) {
      moves.push({ r: nr, c: nc, capture: false });
      return true;
    } else if (target.color !== color) {
      moves.push({ r: nr, c: nc, capture: true });
      return false;
    }
    return false;
  };

  if (type === 'pawn') {
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ r: r + dir, c, capture: false });
      const startRow = color === 'w' ? 6 : 1;
      if (r === startRow && inBounds(r + dir * 2, c) && !board[r + dir * 2][c]) {
        moves.push({ r: r + dir * 2, c, capture: false });
      }
    }
    for (const dc of [-1, 1]) {
      if (inBounds(r + dir, c + dc)) {
        const target = board[r + dir][c + dc];
        if (target && target.color !== color) {
          moves.push({ r: r + dir, c: c + dc, capture: true });
        }
      }
    }
  } else if (type === 'knight') {
    const jumps = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1]
    ];
    for (const [dr, dc] of jumps) addMove(r + dr, c + dc);
  } else if (type === 'king') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr !== 0 || dc !== 0) addMove(r + dr, c + dc);
      }
    }
  } else {
    const dirs = [];
    if (type === 'rook' || type === 'queen') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    if (type === 'bishop' || type === 'queen') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    for (const [dr, dc] of dirs) {
      for (let step = 1; step < 8; step++) {
        if (!addMove(r + dr * step, c + dc * step)) break;
      }
    }
  }
  return moves;
}

/**
 * Returns true if the given side's King is under attack (or missing).
 * @param {'w' | 'b'} color
 * @param {any[][]} board
 * @returns {boolean}
 */
export function isKingInCheck(color, board) {
  let kingR = -1;
  let kingC = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.color === color && p.type === 'king') {
        kingR = r;
        kingC = c;
        break;
      }
    }
    if (kingR !== -1) break;
  }
  if (kingR === -1) return true;

  const oppColor = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.color === oppColor) {
        const oppMoves = getPseudoMovesForPiece(r, c, board);
        if (oppMoves.some((m) => m.r === kingR && m.c === kingC)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Free Movement Rule:
 * Players in ALL modes can move any piece (including the King) to any square
 * permitted by that piece's movement geometry + clear castling, even if that
 * square is threatened or exposes their own King.
 * @param {number} r
 * @param {number} c
 * @param {any[][]} board
 */
export function getFreeMovesForPiece(r, c, board) {
  const piece = board[r]?.[c];
  if (!piece) return [];

  const moves = getPseudoMovesForPiece(r, c, board);

  // Castling (Kingside O-O to c=6, Queenside O-O-O to c=2) when path is clear & unmoved
  const homeRow = piece.color === 'w' ? 7 : 0;
  if (piece.type === 'king' && !piece.hasMoved && r === homeRow && c === 4) {
    const kRook = board[homeRow][7];
    if (
      kRook &&
      kRook.type === 'rook' &&
      kRook.color === piece.color &&
      !kRook.hasMoved &&
      !board[homeRow][5] &&
      !board[homeRow][6]
    ) {
      moves.push({ r: homeRow, c: 6, capture: false, castle: 'k', rookFromC: 7, rookToC: 5 });
    }

    const qRook = board[homeRow][0];
    if (
      qRook &&
      qRook.type === 'rook' &&
      qRook.color === piece.color &&
      !qRook.hasMoved &&
      !board[homeRow][1] &&
      !board[homeRow][2] &&
      !board[homeRow][3]
    ) {
      moves.push({ r: homeRow, c: 2, capture: false, castle: 'q', rookFromC: 0, rookToC: 3 });
    }
  }

  return moves;
}

/**
 * Returns all Free Movement moves for a given color.
 * @param {'w' | 'b'} color
 * @param {any[][]} board
 */
export function getAllFreeMoves(color, board) {
  const all = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.color === color) {
        const moves = getFreeMovesForPiece(r, c, board);
        for (const m of moves) {
          all.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, capture: m.capture });
        }
      }
    }
  }
  return all;
}

/**
 * Strict Safe Move Checker (used by King Trapped Verification):
 * Returns only moves that leave `piece.color`'s King completely safe (not in check).
 * @param {number} r
 * @param {number} c
 * @param {any[][]} board
 */
export function getStrictLegalMovesForPiece(r, c, board) {
  const piece = board[r]?.[c];
  if (!piece) return [];

  const pseudo = getPseudoMovesForPiece(r, c, board);
  const safe = [];

  for (const m of pseudo) {
    const savedTarget = board[m.r][m.c];
    board[m.r][m.c] = piece;
    board[r][c] = null;
    const stillInCheck = isKingInCheck(piece.color, board);
    board[r][c] = piece;
    board[m.r][m.c] = savedTarget;
    if (!stillInCheck) {
      safe.push(m);
    }
  }

  // Strict Castling (cannot castle out of, through, or into check)
  const homeRow = piece.color === 'w' ? 7 : 0;
  if (
    piece.type === 'king' &&
    !piece.hasMoved &&
    r === homeRow &&
    c === 4 &&
    !isKingInCheck(piece.color, board)
  ) {
    const kRook = board[homeRow][7];
    if (
      kRook &&
      kRook.type === 'rook' &&
      kRook.color === piece.color &&
      !kRook.hasMoved &&
      !board[homeRow][5] &&
      !board[homeRow][6]
    ) {
      board[homeRow][5] = piece;
      board[homeRow][4] = null;
      const checkF = isKingInCheck(piece.color, board);
      board[homeRow][6] = piece;
      board[homeRow][5] = null;
      const checkG = isKingInCheck(piece.color, board);
      board[homeRow][4] = piece;
      board[homeRow][6] = null;
      if (!checkF && !checkG) {
        safe.push({ r: homeRow, c: 6, capture: false, castle: 'k', rookFromC: 7, rookToC: 5 });
      }
    }

    const qRook = board[homeRow][0];
    if (
      qRook &&
      qRook.type === 'rook' &&
      qRook.color === piece.color &&
      !qRook.hasMoved &&
      !board[homeRow][1] &&
      !board[homeRow][2] &&
      !board[homeRow][3]
    ) {
      board[homeRow][3] = piece;
      board[homeRow][4] = null;
      const checkD = isKingInCheck(piece.color, board);
      board[homeRow][2] = piece;
      board[homeRow][3] = null;
      const checkC = isKingInCheck(piece.color, board);
      board[homeRow][4] = piece;
      board[homeRow][2] = null;
      if (!checkD && !checkC) {
        safe.push({ r: homeRow, c: 2, capture: false, castle: 'q', rookFromC: 0, rookToC: 3 });
      }
    }
  }

  return safe;
}

/**
 * Returns all strict safe moves (non-check-exposing) for a given color.
 * @param {'w' | 'b'} color
 * @param {any[][]} board
 */
export function getAllStrictLegalMoves(color, board) {
  const all = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.color === color) {
        const moves = getStrictLegalMovesForPiece(r, c, board);
        for (const m of moves) {
          all.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, capture: m.capture });
        }
      }
    }
  }
  return all;
}

/**
 * Automatic Post-Move Verification System:
 * Checks:
 *  1) Was a King directly captured? -> immediate win ('king_captured')
 *  2) Is the defending King in check AND trapped with zero safe moves? -> immediate win ('checkmate')
 *  3) Does the defending side have zero safe/legal moves while not in check? -> draw ('stalemate')
 *  4) Otherwise, is the defending King in check with escape moves? -> ('check')
 * @param {'w' | 'b'} nextTurnColor
 * @param {any[][]} board
 */
export function verifyBoardOutcome(nextTurnColor, board) {
  const whiteKingAlive = hasKingOnBoard('w', board);
  const blackKingAlive = hasKingOnBoard('b', board);

  if (!blackKingAlive) {
    return { status: 'king_captured', winner: 'w', defeated: 'b' };
  }
  if (!whiteKingAlive) {
    return { status: 'king_captured', winner: 'b', defeated: 'w' };
  }

  const oppColor = nextTurnColor === 'w' ? 'b' : 'w';
  const inCheck = isKingInCheck(nextTurnColor, board);
  const strictMoves = getAllStrictLegalMoves(nextTurnColor, board);
  const freeMoves = getAllFreeMoves(nextTurnColor, board);

  if (inCheck && strictMoves.length === 0) {
    return { status: 'checkmate', winner: oppColor, defeated: nextTurnColor };
  }

  if (freeMoves.length === 0 || (!inCheck && strictMoves.length === 0)) {
    return { status: 'stalemate', winner: 'draw', defeated: 'both' };
  }

  if (inCheck) {
    return { status: 'check', inCheck: true, strictEscapeCount: strictMoves.length };
  }

  return { status: 'playing', inCheck: false };
}

/**
 * Tactical AI Move Selection adapted for Free Movement & Direct King Capture:
 * - Captures an exposed enemy King immediately (+1,000,000)
 * - Delivers immediate Checkmate/Trapped King (+500,000)
 * - Avoids exposing AI's own King unless no safe move exists
 * @param {'w' | 'b'} color
 * @param {any[][]} board
 */
export function chooseTacticalAIMove(color, board) {
  const allMoves = getAllFreeMoves(color, board);
  if (allMoves.length === 0) return null;

  const oppColor = color === 'w' ? 'b' : 'w';

  // Filter moves that keep AI's own King safe (or directly capture opponent's King)
  const safeMoves = allMoves.filter((m) => {
    const piece = board[m.fromR][m.fromC];
    const target = board[m.toR][m.toC];
    if (target && target.type === 'king') return true;
    board[m.toR][m.toC] = piece;
    board[m.fromR][m.fromC] = null;
    const ownInCheck = isKingInCheck(color, board);
    board[m.fromR][m.fromC] = piece;
    board[m.toR][m.toC] = target;
    return !ownInCheck;
  });

  const candidatePool = safeMoves.length > 0 ? safeMoves : allMoves;

  let bestScore = -Infinity;
  let bestCandidates = [];

  for (const m of candidatePool) {
    const piece = board[m.fromR][m.fromC];
    const target = board[m.toR][m.toC];
    let score = 0;

    // 1. Direct King Capture wins instantaneously
    if (target && target.type === 'king') {
      return m;
    }

    // 2. Material gain on capture
    if (target) {
      score += PIECE_VALUES[target.type] * 1.15 - PIECE_VALUES[piece.type] * 0.08;
    }

    // 3. Center control bonus
    const centerDist = Math.abs(3.5 - m.toR) + Math.abs(3.5 - m.toC);
    score += (7 - centerDist) * 8;

    // 4. Pawn advancement bonus
    if (piece.type === 'pawn') {
      const advance = color === 'w' ? 6 - m.toR : m.toR - 1;
      score += advance * 12;
    }

    // 5. Simulate move
    board[m.toR][m.toC] = piece;
    board[m.fromR][m.fromC] = null;

    if (isKingInCheck(color, board)) {
      score -= 50000;
    }

    if (isKingInCheck(oppColor, board)) {
      score += 55;
      if (getAllStrictLegalMoves(oppColor, board).length === 0) {
        score += 500000; // Delivers immediate Checkmate!
      }
    }

    // Check if destination is attacked by opponent
    for (let rr = 0; rr < 8; rr++) {
      for (let cc = 0; cc < 8; cc++) {
        const opp = board[rr]?.[cc];
        if (opp && opp.color === oppColor) {
          const oppMoves = getPseudoMovesForPiece(rr, cc, board);
          if (oppMoves.some((om) => om.r === m.toR && om.c === m.toC)) {
            score -= PIECE_VALUES[piece.type] * 0.75;
            break;
          }
        }
      }
    }

    board[m.fromR][m.fromC] = piece;
    board[m.toR][m.toC] = target;

    // Small jitter so AI varies openings
    score += (Math.random() - 0.5) * 14;

    if (score > bestScore + 1) {
      bestScore = score;
      bestCandidates = [m];
    } else if (Math.abs(score - bestScore) <= 1) {
      bestCandidates.push(m);
    }
  }

  return bestCandidates[Math.floor(Math.random() * bestCandidates.length)] || candidatePool[0];
}
