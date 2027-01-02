#include "interval.h"

#include <algorithm>

// The same rule as in web/server/interval.ts: there is nothing left to rest for at the very end.
int Interval::total() const {
  int round = 0, last = 0;
  for (auto& s : steps) {
    round += seconds(s);
    if (s.type != StepType::Rest) last = round;
  }
  return round * (rounds - 1) + last;
}

int Interval::worked(int passed) const {
  int work = 0;
  for (int round = 0; round < rounds; round++)
    for (auto& s : steps) {
      const int length = std::min(seconds(s), passed);
      if (s.type != StepType::Rest) work += length;
      passed -= length;
    }
  return work;
}

Phase Interval::at(uint32_t ms) const {
  Phase p;
  uint32_t round = 0;
  for (auto& s : steps) round += uint32_t(seconds(s)) * 1000;
  if (!round) return p;
  p.round = int(std::min(ms / round, uint32_t(rounds - 1)));
  uint32_t left = ms - uint32_t(p.round) * round;
  for (p.step = 0; p.step < int(steps.size()) - 1; p.step++) {
    const uint32_t length = uint32_t(seconds(steps[size_t(p.step)])) * 1000;
    if (left < length) break;
    left -= length;
  }
  p.number = p.round * int(steps.size()) + p.step;
  p.passedMs = left;
  p.lengthMs = uint32_t(seconds(steps[size_t(p.step)])) * 1000;
  return p;
}
