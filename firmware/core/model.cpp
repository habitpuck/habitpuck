#include "model.h"

#include <algorithm>
#include <cstdio>
#include <nlohmann/json.hpp>

using nlohmann::json;

namespace {
const char* const MODES[] = {"check", "countdown", "stopwatch", "count", "interval", "motion"};
const char* const UNITS[] = {"seconds", "minutes", "counts"};
const char* const STEPS[] = {"work", "rest", "in", "hold", "out"};
const char* const CUES[] = {"none", "whenever", "after", "before"};

// A newer server may know more than this firmware, hence the fallback.
template <int N>
int indexOf(const char* const (&list)[N], const std::string& v, int fallback) {
  for (int i = 0; i < N; i++)
    if (v == list[i]) return i;
  return fallback;
}
// Missing and null mean the same everywhere.
json at(const json& j, const char* key) { return j.is_object() && j.contains(key) ? j[key] : json(); }
template <class V>
V get(const json& j, const char* key, V fallback) {
  const json v = at(j, key);
  return v.is_null() ? fallback : v.get<V>();
}

Signals readSignals(const json& j) {
  Signals s;
  if (j.is_array())
    for (auto& x : j) {
      s.sound |= x == "sound";
      s.vibration |= x == "vibration";
    }
  return s;
}
json writeSignals(const Signals& s) {
  json j = json::array();
  if (s.sound) j.push_back("sound");
  if (s.vibration) j.push_back("vibration");
  return j;
}

Goal readGoal(const json& j) {
  Goal g;
  if (!j.is_object()) return g;
  g.times = get(j, "times", 0);
  g.period = get(j, "period", std::string("day"))[0];
  g.every = get(j, "every", 0);
  g.atMost = get(j, "atMost", false);
  if (j.contains("days")) {
    g.days = 0;
    for (auto& d : j["days"]) g.days = uint8_t(g.days | 1 << (d.get<int>() - 1));
  }
  return g;
}
json writeGoal(const Goal& g) {
  if (!g.any()) return nullptr;
  json j{{"times", g.times}, {"period", g.period == 'd' ? "day" : g.period == 'w' ? "week" : "month"}};
  if (g.atMost) {
    j["atMost"] = true;
    return j;
  }
  if (g.every) j["every"] = g.every;
  if (g.period == 'd' && !g.every) {
    j["days"] = json::array();
    for (int i = 0; i < 7; i++)
      if (g.days >> i & 1) j["days"].push_back(i + 1);
  }
  return j;
}

Trigger readTrigger(const json& j) {
  Trigger t;
  if (!j.is_object()) return t;
  t.type = Cue(indexOf(CUES, get(j, "type", std::string()), 0));
  t.text = get(j, "text", std::string());
  t.habitId = get(j, "habitId", std::string());
  return t;
}
json writeTrigger(const Trigger& t) {
  if (t.type == Cue::None) return nullptr;
  json j{{"type", CUES[int(t.type)]}, {"text", t.text}};
  if (!t.habitId.empty()) j["habitId"] = t.habitId;
  return j;
}

Reminder readReminder(const json& j) {
  Reminder r;
  for (auto& x : at(j, "times")) {
    int h = 0, m = 0;
    if (sscanf(x.get<std::string>().c_str(), "%d:%d", &h, &m) == 2) r.times.push_back(h * 60 + m);
  }
  std::sort(r.times.begin(), r.times.end());
  r.text = get(j, "text", std::string());
  r.signals = readSignals(at(j, "signals"));
  return r;
}
json writeReminder(const Reminder& r) {
  if (r.times.empty()) return nullptr;
  json times = json::array();
  for (int m : r.times) times.push_back(writeTime(m));
  return {{"times", times}, {"text", r.text.empty() ? json(nullptr) : json(r.text)}, {"signals", writeSignals(r.signals)}};
}

Interval readInterval(const json& j) {
  Interval i;
  i.unit = Unit(indexOf(UNITS, get(j, "unit", std::string()), 0));
  i.rounds = std::max(1, get(j, "rounds", 1));
  for (auto& s : at(j, "steps"))
    i.steps.push_back(
        {StepType(indexOf(STEPS, get(s, "type", std::string()), 0)), get(s, "name", std::string()), std::max(1, get(s, "length", 1))});
  return i;
}
json writeInterval(const Interval& i) {
  json steps = json::array();
  for (auto& s : i.steps)
    steps.push_back({{"type", STEPS[int(s.type)]}, {"name", s.name.empty() ? json(nullptr) : json(s.name)}, {"length", s.length}});
  return {{"unit", UNITS[int(i.unit)]}, {"rounds", i.rounds}, {"steps", steps}};
}

Habit readHabit(const json& j) {
  Habit h;
  h.id = get(j, "id", std::string());
  h.name = get(j, "name", std::string());
  h.kind = indexOf(KIND_ID, get(j, "kind", std::string()), KIND_OTHER);
  h.goal = readGoal(at(j, "goal"));
  h.trigger = readTrigger(at(j, "trigger"));
  h.reminder = readReminder(at(j, "reminder"));
  h.mode = Mode(indexOf(MODES, get(j, "mode", std::string()), 0));
  h.target = get(j, "target", 0);
  h.unit = get(j, "unit", std::string());
  h.interval = readInterval(at(j, "interval"));
  if (h.mode == Mode::Interval && h.interval.steps.empty()) h.mode = Mode::Check;
  h.sets = h.target ? std::max(1, get(j, "sets", 1)) : 1;
  h.end = readSignals(at(j, "endSignals"));
  h.stopOnMotion = get(j, "stopOnMotion", false);
  return h;
}
json writeHabit(const Habit& h) {
  return {{"id", h.id},
          {"name", h.name},
          {"kind", KIND_ID[h.kind]},
          {"goal", writeGoal(h.goal)},
          {"trigger", writeTrigger(h.trigger)},
          {"reminder", writeReminder(h.reminder)},
          {"mode", MODES[int(h.mode)]},
          {"target", h.target ? json(h.target) : json(nullptr)},
          {"unit", h.unit.empty() ? json(nullptr) : json(h.unit)},
          {"interval", h.mode == Mode::Interval ? writeInterval(h.interval) : json(nullptr)},
          {"sets", h.sets},
          {"endSignals", writeSignals(h.end)},
          {"stopOnMotion", h.stopOnMotion}};
}
}  // namespace

std::string writeTime(int m) {
  char b[16];
  snprintf(b, sizeof b, "%02d:%02d", m / 60 % 24, m % 60);
  return b;
}

void to_json(json& j, const Config& c) {
  json habits = json::array();
  for (auto& h : c.habits) habits.push_back(writeHabit(h));
  j = {{"revision", c.revision}, {"language", c.language}, {"posixTimezone", c.tz}, {"habits", habits}};
}
void from_json(const json& j, Config& c) {
  c = Config();
  c.revision = get(j, "revision", 0);
  c.language = get(j, "language", c.language);
  c.tz = get(j, "posixTimezone", c.tz);
  for (auto& h : at(j, "habits")) c.habits.push_back(readHabit(h));
}

void to_json(json& j, const Progress& p) {
  j = {{"id", p.id},
       {"date", p.date.iso()},
       {"periodStart", p.start.iso()},
       {"completions", p.completions},
       {"lastCompleted", p.last ? json(civilFromDays(p.last).iso()) : json(nullptr)}};
}
void from_json(const json& j, Progress& p) {
  p.id = get(j, "id", std::string());
  p.date = parseDate(get(j, "date", std::string()));
  p.start = parseDate(get(j, "periodStart", std::string()));
  p.completions = get(j, "completions", 0);
  const std::string last = get(j, "lastCompleted", std::string());
  p.last = last.empty() ? 0 : dayNumber(parseDate(last));
}

// The form in which the puck keeps a habiton. The server gets it as the contract says, see sync.cpp.
void to_json(json& j, const Habiton& h) {
  j = {{"id", h.id},           {"habitId", h.habitId},   {"mode", MODES[int(h.mode)]}, {"unit", h.unit},     {"startedAt", h.startedAt},
       {"endedAt", h.endedAt}, {"loggedAt", h.loggedAt}, {"amount", h.amount},         {"rounds", h.rounds}, {"planned", h.planned},
       {"asked", h.asked},     {"missed", h.missed},     {"canceled", h.canceled}};
}
void from_json(const json& j, Habiton& h) {
  h.id = get(j, "id", std::string());
  h.habitId = get(j, "habitId", std::string());
  h.mode = Mode(indexOf(MODES, get(j, "mode", std::string()), 0));
  h.unit = get(j, "unit", std::string());
  h.startedAt = get(j, "startedAt", int64_t(0));
  h.endedAt = get(j, "endedAt", int64_t(0));
  h.loggedAt = get(j, "loggedAt", int64_t(0));
  h.amount = get(j, "amount", 0);
  h.rounds = get(j, "rounds", 1);
  h.planned = get(j, "planned", 1);
  h.asked = get(j, "asked", false);
  h.missed = get(j, "missed", false);
  h.canceled = get(j, "canceled", false);
}
Habiton fromSession(const json& j) {
  Habiton h;
  const int value = get(j, "value", 0), target = get(j, "target", 0);
  h.id = get(j, "id", std::string());
  h.habitId = get(j, "habitId", std::string());
  h.mode = Mode(indexOf(MODES, get(j, "mode", std::string()), 0));
  h.unit = get(j, "unit", std::string());
  h.endedAt = h.loggedAt = get(j, "at", int64_t(0));
  h.rounds = 1;
  if (h.mode == Mode::Check || h.mode == Mode::Motion) return h;
  h.amount = value;
  if (h.mode != Mode::Count) h.startedAt = h.endedAt - value;
  h.asked = target > 0;
  h.missed = !get(j, "finished", true) || value < target;
  return h;
}

const char* modeName(Mode m) { return MODES[int(m)]; }
