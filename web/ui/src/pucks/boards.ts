// Boards with a planned firmware, the most important one first. Facts are in docs/user/hardware.md.
export const boards: { id: string; name: string }[] = [
  { id: 'm5stack-stopwatch', name: 'M5Stack StopWatch' },
  { id: 'waveshare-lcd-1.85b', name: 'Waveshare LCD 1.85B' },
  { id: 'crowpanel-1.46', name: 'Elecrow CrowPanel 1.46' },
  { id: 'waveshare-amoled-1.75', name: 'Waveshare AMOLED 1.75' },
];
/** The board id of the virtual puck, see firmware/boards/sim. */
export const VIRTUAL = 'sim';
export const isVirtual = (p: { board: string }) => p.board === VIRTUAL;
