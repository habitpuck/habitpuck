// Interval timers: steps that follow each other, repeated a number of times.
#pragma once
#include <cstdint>
#include <string>
#include <vector>

enum class StepType { Work, Rest, In, Hold, Out };
enum class Unit { Seconds, Minutes, Counts };

struct Step {
  StepType type = StepType::Work;
  std::string name;  // empty: the type says enough
  int length = 0;    // in the unit of the plan
};
// Where a running plan is.
struct Phase {
  int round = 0, step = 0;
  int number = 0;  // of all steps, grows with every change
  uint32_t passedMs = 0, lengthMs = 1;
};
struct Interval {
  Unit unit = Unit::Seconds;
  int rounds = 1;
  std::vector<Step> steps;

  int seconds(const Step& s) const { return s.length * (unit == Unit::Minutes ? 60 : 1); }
  int total() const;             // seconds
  int worked(int passed) const;  // the same without breaks, as far as it has come
  Phase at(uint32_t ms) const;
};
