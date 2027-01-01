// What is open and what is done: the numbers of the server plus the sets that it does not know yet.
#include <algorithm>

#include "app.h"

Date App::today() const { return localDate(hal_.unixTime(), cfg_.tz); }
int App::clock() const {
  const int64_t utc = hal_.unixTime();
  return utc ? int((utc + utcOffset(utc, cfg_.tz)) % 86400 / 60) : -1;
}

// Completions from the local queue, day by day. Sets that the server has counted as a rest take part.
std::map<int64_t, int> App::queuedDays(const Habit& h, int& setsToday) const {
  std::map<int64_t, int> days;
  for (auto& s : queue_)
    if (s.habitId == h.id && s.counts()) days[dayNumber(localDate(s.finishedAt, cfg_.tz))]++;
  for (auto& p : progress_)
    if (p.id == h.id && p.setsToday) days[dayNumber(p.date)] += p.setsToday;
  for (auto& [day, sets] : days) {
    if (day == dayNumber(today())) setsToday = sets % h.sets;
    sets /= h.sets;
  }
  return days;
}

State App::state(const Habit& h) const {
  State st;
  const Goal& goal = h.goal;
  const Date date = today();
  const int64_t now = dayNumber(date), start = dayNumber(periodStart(date, goal.any() ? goal.period : 'd'));
  int64_t last = 0;
  for (auto& p : progress_) {
    if (p.id != h.id) continue;
    last = p.last;
    if (dayNumber(p.start) == start) st.completions = p.completions;
  }
  for (auto& [day, n] : queuedDays(h, st.setsToday)) {
    if (!n || day > now) continue;
    if (day >= start) st.completions += n;
    last = std::max(last, day);
  }
  st.since = last ? int(now - last) : -1;
  const bool perDay = !goal.any() || goal.period == 'd';
  st.doneToday = perDay ? st.completions : last == now ? 1 : 0;
  if (goal.atMost || !goal.times) {  // only noted or only counted, so never due and never done
    st.due = false;
    st.look = goal.atMost ? Look::Avoid : Look::Free;
    return st;
  }
  if (goal.every) {
    st.nextIn = last ? int(std::max(int64_t(0), last + goal.every - now)) : 0;
    st.done = st.nextIn > 0;
  } else {
    st.due = goal.on(date);
    st.done = st.completions >= goal.times;
  }
  // Three times a week is not over after the first time, but today is.
  if (st.doneToday && (st.done || goal.period != 'd'))
    st.look = Look::Done;
  else if (!st.open())
    st.look = goal.every || !st.done ? Look::Off : Look::Done;
  return st;
}

// What is of no concern today comes last. Everything else keeps its place, whether it is done or not.
std::vector<int> App::items() const {
  std::vector<int> all, rank;
  for (int i = 0; i < int(cfg_.habits.size()); i++) {
    const State s = stateAt(i);
    all.push_back(i);
    const bool here = s.look == Look::Open || s.look == Look::Free || s.doneToday;
    rank.push_back(s.look == Look::Avoid ? 1 : here ? 0 : 2);
  }
  std::stable_sort(all.begin(), all.end(), [&](int a, int b) { return rank[size_t(a)] < rank[size_t(b)]; });
  return all;
}
