// What the puck knows about habits, and how that is read and written as JSON.
#pragma once
#include <nlohmann/json_fwd.hpp>
#include <string>
#include <vector>

#include "calendar.h"
#include "generated/kinds.h"
#include "interval.h"

enum class Mode { Check, Countdown, Stopwatch, Count, Interval, Motion };
enum class Cue { None, Whenever, After, Before };

struct Goal {
  int times = 0;        // 0 means no goal, or never if atMost
  bool atMost = false;  // a habit to avoid: how often it may happen
  char period = 'd';    // d, w, m
  uint8_t days = 0x7F;  // bit 0 is Monday
  int every = 0;        // due again this many days after the last time, 0 means by calendar
  bool any() const { return times > 0 || atMost; }
  bool on(const Date& day) const { return period != 'd' || (days >> (day.weekday() - 1) & 1); }
};
struct Signals {
  bool sound = false, vibration = false;
};
struct Trigger {
  Cue type = Cue::None;
  std::string text, habitId;
};
struct Reminder {
  std::vector<int> times;  // minutes of the day, earliest first. Empty for no reminder
  std::string text;        // in the words of the user, empty for the name of the habit
  Signals signals;         // on top of the display
};
// Track, target, remind. Only the first part is always there.
struct Habit {
  std::string id, name;
  int kind = KIND_OTHER;
  Mode mode = Mode::Check;
  std::string unit;  // of what is counted, empty for "times"
  Interval interval;
  Signals end;
  bool stopOnMotion = false;

  Goal goal;
  int target = 0, sets = 1;  // no target: 0, and then there are no rounds either
  Trigger trigger;

  Reminder reminder;
  bool once() const { return mode == Mode::Check || mode == Mode::Motion; }  // one tap or one movement is all it takes
  bool timed() const { return mode == Mode::Countdown || mode == Mode::Stopwatch || mode == Mode::Interval; }
  int goalOfRound() const { return mode == Mode::Interval ? interval.total() : target; }
};
struct Config {
  int revision = 0;
  std::string language = "en";
  std::string tz = "UTC0";
  std::vector<Habit> habits;
};
struct Progress {
  std::string id;
  Date date, start;
  int completions = 0;
  int64_t last = 0;  // day number of the last completion, 0 if none
};
// One round: what was reached, and what should have been. One or more of them make a habiton.
struct Round {
  std::string habitId;
  int value = 0, target = 0;  // no target: 0
  int64_t startedAt = 0, endedAt = 0;
  bool finished = true;  // the answer to "Did you finish?"
  bool counts() const { return finished && value >= target; }
};
// One execution of a habit, as it goes into the log. What the fields mean is in contract/data.md.
struct Habiton {
  std::string id, habitId;
  Mode mode = Mode::Check;  // and what the amount means, even if the habit changes before it is sent
  std::string unit;
  int64_t startedAt = 0, endedAt = 0, loggedAt = 0;  // UTC, 0 if there is none
  int amount = 0;                                    // of all rounds: seconds without breaks, or a number. 0 for a tap
  int rounds = 0, planned = 1;
  bool asked = false;   // there was something to reach
  bool missed = false;  // and at least one round did not
  bool canceled = false;
  bool whole() const { return rounds >= planned; }
  bool counts() const { return !canceled && !missed && whole(); }
};

std::string writeTime(int minutes);
const char* modeName(Mode m);
void to_json(nlohmann::json& j, const Config& c);
void from_json(const nlohmann::json& j, Config& c);
void to_json(nlohmann::json& j, const Progress& p);
void from_json(const nlohmann::json& j, Progress& p);
void to_json(nlohmann::json& j, const Habiton& h);
void from_json(const nlohmann::json& j, Habiton& h);
// Up to 0.1.1, every round was stored by itself and called a session.
Habiton fromSession(const nlohmann::json& j);
