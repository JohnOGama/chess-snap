import { Injectable, UnprocessableEntityException, type OnModuleInit } from '@nestjs/common';
import sharp from 'sharp';
import { detectBoard } from './board-detector.js';
import { distance, loadRgb, medianColor, type Raw, type Rgb } from './image.js';
import { placement, type Grid, type Turn } from './position.js';
import { CELL, extractShape, squareBackground, type Shape } from './square.js';
import { loadTemplates, similarity, type PieceCode, type Template } from './templates.js';

export interface RecognizeResult {
  placement: string;
  grid: Grid;
  turnGuess: Turn | null;
  /** Squares (e.g. "e4") the user should double-check. */
  uncertain: string[];
  board: { x: number; y: number; size: number; imageWidth: number; imageHeight: number };
}

@Injectable()
export class RecognizeService implements OnModuleInit {
  private templates: Template[] = [];

  async onModuleInit() {
    this.templates = await loadTemplates();
  }

  async recognize(input: Buffer): Promise<RecognizeResult> {
    let img: Raw;
    try {
      img = await loadRgb(input);
    } catch {
      throw new UnprocessableEntityException('That file is not a readable image.');
    }
    const board = detectBoard(img);
    if (!board) {
      throw new UnprocessableEntityException(
        'No chessboard found. Use a straight, 2D screenshot and crop close to the board.',
      );
    }

    const squares = await this.cutSquares(img, board);
    const grid: Grid = Array.from({ length: 8 }, () => Array<PieceCode | null>(8).fill(null));
    const uncertain: string[] = [];
    const backgrounds: Rgb[] = [];

    for (let i = 0; i < 64; i++) {
      const row = (i / 8) | 0;
      const col = i % 8;
      backgrounds.push(squareBackground(squares[i]));
      const shape = extractShape(squares[i]);
      if (!shape) continue;
      const { piece, sure } = this.classify(shape);
      grid[row][col] = piece;
      if (!sure) uncertain.push(`${'abcdefgh'[col]}${8 - row}`);
    }

    return {
      placement: placement(grid),
      grid,
      turnGuess: this.guessTurn(grid, backgrounds),
      uncertain,
      board: { x: board.x, y: board.y, size: board.size, imageWidth: img.width, imageHeight: img.height },
    };
  }

  private async cutSquares(img: Raw, board: { x: number; y: number; size: number }) {
    const side = Math.min(Math.round(board.size), img.width - board.x, img.height - board.y);
    const data = await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } })
      .extract({ left: board.x, top: board.y, width: side, height: side })
      .resize(CELL * 8, CELL * 8, { fit: 'fill' })
      .raw()
      .toBuffer();

    return Array.from({ length: 64 }, (_, i) => {
      const square = Buffer.alloc(CELL * CELL * 3);
      const left = (i % 8) * CELL;
      const top = ((i / 8) | 0) * CELL;
      for (let y = 0; y < CELL; y++) {
        const start = ((top + y) * CELL * 8 + left) * 3;
        data.copy(square, y * CELL * 3, start, start + CELL * 3);
      }
      return square;
    });
  }

  private classify(shape: Shape): { piece: PieceCode; sure: boolean } {
    const scores = new Map<PieceCode, number>();
    for (const template of this.templates) {
      const score = similarity(shape, template.shape);
      if (score > (scores.get(template.piece) ?? 0)) scores.set(template.piece, score);
    }
    const [first, second] = [...scores].sort((a, b) => b[1] - a[1]);
    const sure = first[1] > 0.72 && first[1] - second[1] > 0.025;
    return { piece: first[0], sure };
  }

  /**
   * Sites highlight the last move. If a highlighted square holds a piece,
   * the other colour is to move.
   */
  private guessTurn(grid: Grid, backgrounds: Rgb[]): Turn | null {
    const base = [0, 1].map((parity) =>
      medianColor(backgrounds.filter((_, i) => (((i / 8) | 0) + (i % 8)) % 2 === parity)),
    );
    const moved = new Set<string>();
    backgrounds.forEach((color, i) => {
      const row = (i / 8) | 0;
      const col = i % 8;
      const piece = grid[row][col];
      if (piece && distance(color, base[(row + col) % 2]) > 45) moved.add(piece[0]);
    });
    if (moved.size !== 1) return null;
    return moved.has('w') ? 'b' : 'w';
  }
}
