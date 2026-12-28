import { blockAutoAdvances } from '../../../core/utils/sessionBlocks';
import { generateTrainerSession, TEMPO_TRAINER_PRESETS } from '../tempoTrainerPresets';

describe('generateTrainerSession', () => {
  it.each(TEMPO_TRAINER_PRESETS)('$name ramps to its end tempo by itself', preset => {
    const { blocks } = generateTrainerSession(preset);
    expect(blocks[0].tempo).toBe(preset.startBpm);
    expect(blocks[blocks.length - 1].tempo).toBe(preset.endBpm);
    expect(blocks.every(blockAutoAdvances)).toBe(true);
  });
});
