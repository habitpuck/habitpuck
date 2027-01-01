// Boards with a planned firmware, in the order they get one. Facts are in docs/user/hardware.md.
export const boards: { id: string; name: string }[] = [
  { id: 'waveshare-amoled-1.75', name: 'Waveshare AMOLED 1.75' },
  { id: 'waveshare-lcd-1.85b', name: 'Waveshare LCD 1.85B' },
  { id: 'crowpanel-1.46', name: 'Elecrow CrowPanel 1.46' },
];
/** The board id of the virtual puck, see firmware/boards/sim. */
export const VIRTUAL = 'sim';
export const isVirtual = (p: { board: string }) => p.board === VIRTUAL;
